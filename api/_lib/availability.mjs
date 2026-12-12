import ical from 'node-ical';
import { config } from './config.mjs';
import { HttpError } from './http.mjs';
import { listBookings } from './store.mjs';
import { getPricing, stayTotal } from './prices.mjs';
import { icalDateToIso, isIsoDate, nightsBetween, nightsOf, todayIso } from './dates.mjs';

const CACHE_TTL_MS = 5 * 60 * 1000;
let remoteCache = { at: 0, ranges: [] };

/** Booked ranges from the Booking.com iCal export, cached per instance for a few minutes. */
async function remoteRanges({ fresh = false } = {}) {
  if (!config.bookingIcalUrl) return [];
  if (!fresh && Date.now() - remoteCache.at < CACHE_TTL_MS) return remoteCache.ranges;

  const res = await fetch(config.bookingIcalUrl, {
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'Calendar-Integration/1.0', Accept: 'text/calendar' },
  });
  if (!res.ok) throw new Error(`Booking.com calendar: HTTP ${res.status}`);
  const ranges = Object.values(ical.parseICS(await res.text()))
    .filter(e => e && e.type === 'VEVENT' && e.start && e.end)
    .map(e => ({ start: icalDateToIso(e.start), end: icalDateToIso(e.end) }))
    .filter(r => r.start && r.end && r.start < r.end);
  remoteCache = { at: Date.now(), ranges };
  return ranges;
}

/**
 * Every occupied night, from Booking.com and from direct bookings.
 * `complete` is false when Booking.com could not be read: the nights are then
 * missing some bookings, and nothing should be sold on them.
 */
export async function occupiedNights({ fresh = false } = {}) {
  let remote = [];
  let complete = true;
  try {
    remote = await remoteRanges({ fresh });
  } catch (error) {
    complete = false;
    console.error('Booking.com calendar unavailable:', error.message);
  }
  const direct = (await listBookings()).map(b => ({ start: b.checkIn, end: b.checkOut }));
  const nights = new Set();
  for (const r of [...remote, ...direct]) nightsOf(r.start, r.end).forEach(n => nights.add(n));
  return { nights, complete };
}

/**
 * The single place that decides whether a stay can be booked and what it
 * costs. The browser shows the same rules, but only this check is trusted.
 */
export async function checkStay({ checkIn, checkOut, guests }) {
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut)) {
    throw new HttpError(400, 'INVALID_DATES', 'Dates must be in YYYY-MM-DD format.');
  }
  if (checkIn <= todayIso()) {
    throw new HttpError(400, 'CHECKIN_TOO_SOON', 'Check-in must be from tomorrow onwards.');
  }
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1) throw new HttpError(400, 'INVALID_RANGE', 'Check-out must be after check-in.');
  if (nights > config.maxNights) {
    throw new HttpError(400, 'STAY_TOO_LONG', `Stays can be up to ${config.maxNights} nights.`);
  }
  const guestCount = Number(guests);
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > config.maxGuests) {
    throw new HttpError(400, 'INVALID_GUESTS', `Guests must be between 1 and ${config.maxGuests}.`);
  }

  const { nights: occupied, complete } = await occupiedNights();
  if (!complete) {
    throw new HttpError(503, 'AVAILABILITY_UNKNOWN',
      'We cannot confirm availability right now. Try again later, or write to us to book.');
  }
  if (nightsOf(checkIn, checkOut).some(n => occupied.has(n))) {
    throw new HttpError(409, 'DATES_TAKEN', 'Some of these nights are already booked. Choose other dates.');
  }

  const { basePrice, overrides } = await getPricing();
  const { amount } = stayTotal(checkIn, checkOut, basePrice, overrides);
  return { checkIn, checkOut, guests: guestCount, nights, amount };
}
