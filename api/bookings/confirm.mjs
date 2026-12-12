import { HttpError, route } from '../_lib/http.mjs';
import { occupiedNights } from '../_lib/availability.mjs';
import { addBooking } from '../_lib/store.mjs';
import { stripeClient } from '../_lib/stripe.mjs';
import { nightsOf } from '../_lib/dates.mjs';

export default route('POST', async (req, res) => {
  const { paymentIntentId } = req.body ?? {};
  if (typeof paymentIntentId !== 'string' || !/^pi_[A-Za-z0-9]+$/.test(paymentIntentId)) {
    throw new HttpError(400, 'INVALID_PAYMENT', 'Missing payment reference.');
  }

  const stripe = stripeClient();
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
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
    testMode: !intent.livemode,
  };

  // Confirming twice (a retry, a double click) returns the same booking.
  if (intent.metadata.bookingConfirmed === 'true') {
    return res.status(200).json({ ...booking, alreadyConfirmed: true });
  }

  // Someone may have taken the dates between payment start and now. If
  // Booking.com can't be read, the guest has paid: record it, the host checks.
  const { nights: occupied } = await occupiedNights({ fresh: true });
  if (nightsOf(checkIn, checkOut).some(n => occupied.has(n))) {
    await stripe.paymentIntents.update(intent.id, { metadata: { bookingConflict: 'true' } }).catch(() => {});
    console.error(`Booking conflict after payment ${intent.id}: needs a refund or manual handling.`);
    throw new HttpError(409, 'DATES_TAKEN_AFTER_PAYMENT',
      'These nights were booked by someone else while you were paying. We will contact you to refund or rebook.');
  }

  await addBooking(intent.id, { checkIn, checkOut, guests: Number(guests) });
  await stripe.paymentIntents.update(intent.id, { metadata: { bookingConfirmed: 'true' } });
  res.status(200).json(booking);
});
