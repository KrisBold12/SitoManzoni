import { config } from '../_lib/config.mjs';
import { HttpError, route } from '../_lib/http.mjs';
import { checkStay } from '../_lib/availability.mjs';
import { describeStripeError, stripeClient } from '../_lib/stripe.mjs';

export default route('POST', async (req, res) => {
  const stay = await checkStay(req.body ?? {});
  const stripe = stripeClient();
  let intent;
  try {
    // The stay travels in the payment's metadata, so confirmation never trusts the browser.
    intent = await stripe.paymentIntents.create({
      amount: stay.amount,
      currency: 'eur',
      automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
      description: `The Window on the Dome: ${stay.checkIn} to ${stay.checkOut}`,
      metadata: {
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        guests: String(stay.guests),
        nights: String(stay.nights),
      },
    });
  } catch (error) {
    console.error('Stripe error:', error);
    throw new HttpError(502, 'PAYMENT_START_FAILED', describeStripeError(error));
  }
  res.status(200).json({
    ...stay,
    paymentIntentId: intent.id,
    clientSecret: intent.client_secret,
    publishableKey: config.stripePublishableKey,
    testMode: !intent.livemode,
  });
});
