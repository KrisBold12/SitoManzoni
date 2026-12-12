import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'fs';
import {
  ICAL_FILE_PATH,
  getOccupiedNights,
  invalidateRemoteCache,
  pushToExternalSystem,
  recordLocalBooking,
  renderCalendar,
} from './services/ical.service.js';
import {
  createPaymentIntent,
  describeStripeError,
  markBookingConfirmed,
  retrievePaymentIntent,
} from './services/stripe.service.js';
import { isIsoDate, nightsBetween, nightsOf, todayIso } from './lib/dates.js';

dotenv.config();

const config = {
  port: Number(process.env.PORT) || 3000,
  pricePerNight: Number(process.env.PRICE_PER_NIGHT_EUR) || 100,
  maxGuests: Number(process.env.MAX_GUESTS) || 4,
  maxNights: Number(process.env.MAX_NIGHTS) || 60,
  bookingIcalUrl: process.env.BOOKING_ICAL_URL || '',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:4200')
    .split(',').map(s => s.trim()).filter(Boolean),
};

if (!process.env.PRICE_PER_NIGHT_EUR) {
  console.warn(`PRICE_PER_NIGHT_EUR is not set: using €${config.pricePerNight} per night.`);
}
if (!config.bookingIcalUrl) {
  console.warn('BOOKING_ICAL_URL is not set: Booking.com reservations will not block dates.');
}

const app = express();
app.use(cors({ origin: config.allowedOrigins }));
app.use(express.json({ limit: '20kb' }));

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/**
 * The single place that decides whether a stay can be booked and what it costs.
 * The browser shows the same rules, but only this check is trusted.
 */
async function checkStay({ checkIn, checkOut, guests }) {
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) {
    throw new HttpError(400, 'INVALID_DATES', 'Dates must be in YYYY-MM-DD format.');
  }
  if (checkIn <= todayIso()) {
    throw new HttpError(400, 'CHECKIN_TOO_SOON', 'Check-in must be from tomorrow onwards.');
  }
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1) {
    throw new HttpError(400, 'INVALID_RANGE', 'Check-out must be after check-in.');
  }
  if (nights > config.maxNights) {
    throw new HttpError(400, 'STAY_TOO_LONG', `Stays can be up to ${config.maxNights} nights.`);
  }
  const guestCount = Number(guests);
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > config.maxGuests) {
    throw new HttpError(400, 'INVALID_GUESTS', `Guests must be between 1 and ${config.maxGuests}.`);
  }

  const { nights: occupied, remoteOk } = await getOccupiedNights(config.bookingIcalUrl);
  if (!remoteOk) {
    throw new HttpError(503, 'AVAILABILITY_UNKNOWN',
      'We cannot confirm availability right now. Try again later, or write to us to book.');
  }
  if (nightsOf(checkIn, checkOut).some(n => occupied.has(n))) {
    throw new HttpError(409, 'DATES_TAKEN', 'Some of these nights are already booked. Choose other dates.');
  }

  return { checkIn, checkOut, guests: guestCount, nights, amount: nights * config.pricePerNight * 100 };
}

// --- Availability ----------------------------------------------------------

app.get('/api/availability', asyncRoute(async (req, res) => {
  const { nights: occupied, remoteOk } = await getOccupiedNights(config.bookingIcalUrl);
  res.json({
    occupied: [...occupied].sort(),
    complete: remoteOk,
    pricePerNight: config.pricePerNight,
    maxGuests: config.maxGuests,
    maxNights: config.maxNights,
    today: todayIso(),
  });
}));

app.get('/api/quote', asyncRoute(async (req, res) => {
  res.json(await checkStay(req.query));
}));

// --- Payment and confirmation ----------------------------------------------

app.post('/api/bookings/payment-intent', asyncRoute(async (req, res) => {
  const stay = await checkStay(req.body ?? {});
  try {
    const intent = await createPaymentIntent(stay);
    res.json({ ...stay, paymentIntentId: intent.id, clientSecret: intent.clientSecret });
  } catch (error) {
    console.error('Stripe error:', error);
    throw new HttpError(502, 'PAYMENT_START_FAILED', describeStripeError(error));
  }
}));

app.post('/api/bookings/confirm', asyncRoute(async (req, res) => {
  const { paymentIntentId, guestName, guestEmail } = req.body ?? {};
  if (typeof paymentIntentId !== 'string' || !paymentIntentId.startsWith('pi_')) {
    throw new HttpError(400, 'INVALID_PAYMENT', 'Missing payment reference.');
  }

  const intent = await retrievePaymentIntent(paymentIntentId);
  if (intent.status !== 'succeeded') {
    throw new HttpError(402, 'PAYMENT_NOT_COMPLETED', 'The payment has not gone through yet.');
  }

  const { checkIn, checkOut, guests, nights } = intent.metadata;
  const booking = {
    bookingId: intent.id,
    checkIn,
    checkOut,
    nights: Number(nights),
    guests: Number(guests),
    amount: intent.amount,
  };

  // Confirming twice (a retry, a double click) returns the same booking.
  if (intent.metadata.bookingConfirmed === 'true') {
    return res.json({ ...booking, alreadyConfirmed: true });
  }

  // Someone else may have taken the dates between payment start and now.
  invalidateRemoteCache();
  // If Booking.com can't be read here, the payment already went through:
  // record the booking from what we know and let the host check by hand.
  const { nights: occupied } = await getOccupiedNights(config.bookingIcalUrl);
  if (nightsOf(checkIn, checkOut).some(n => occupied.has(n))) {
    await markBookingConfirmed(intent.id, { bookingConflict: 'true' }).catch(() => {});
    console.error(`Booking conflict after payment ${intent.id}: needs a refund or manual handling.`);
    throw new HttpError(409, 'DATES_TAKEN_AFTER_PAYMENT',
      'These nights were booked by someone else while you were paying. We will contact you to refund or rebook.');
  }

  recordLocalBooking({
    uid: intent.id,
    checkIn,
    checkOut,
    guestName: String(guestName || '').slice(0, 120),
    numberOfGuests: Number(guests),
  });
  await markBookingConfirmed(intent.id);

  pushToExternalSystem({ checkIn, checkOut, guestName, guestEmail, numberOfGuests: Number(guests) })
    .catch(error => console.error('External calendar push failed (booking is stored locally):', error.message));

  res.json(booking);
}));

// --- iCal feed for Booking.com -----------------------------------------------

app.get('/calendar/bookings.ics', (req, res) => {
  const body = fs.existsSync(ICAL_FILE_PATH)
    ? fs.readFileSync(ICAL_FILE_PATH, 'utf8')
    : renderCalendar([]);
  res.set({
    'Content-Type': 'text/calendar; charset=utf-8',
    'Content-Disposition': 'inline; filename="bookings.ics"',
    'Cache-Control': 'no-cache, must-revalidate',
  });
  res.send(body);
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', uptime: process.uptime() });
});

app.use((req, res) => {
  res.status(404).json({ code: 'NOT_FOUND', message: `No endpoint at ${req.originalUrl}` });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ code: err.code, message: err.message });
  }
  console.error('Server error:', err);
  res.status(500).json({ code: 'SERVER_ERROR', message: 'Something went wrong on our side. Try again in a moment.' });
});

app.listen(config.port, () => {
  console.log(`Server running at http://localhost:${config.port}`);
  console.log(`Booking.com should import: http://localhost:${config.port}/calendar/bookings.ics`);
});
