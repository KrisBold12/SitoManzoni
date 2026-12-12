import Stripe from 'stripe';

let stripe = null;

function client() {
  if (stripe) return stripe;
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey || !secretKey.startsWith('sk_')) {
    throw new Error('STRIPE_SECRET_KEY is missing or invalid (see server/.env.example)');
  }
  stripe = new Stripe(secretKey, { timeout: 10_000, maxNetworkRetries: 3, telemetry: false });
  return stripe;
}

/** Turns Stripe's error types into messages that are safe to show a guest. */
export function describeStripeError(error) {
  switch (error?.type) {
    case 'StripeCardError': return 'The card was declined.';
    case 'StripeRateLimitError': return 'The payment service is busy. Try again in a moment.';
    case 'StripeConnectionError': return 'Could not reach the payment service. Check your connection and try again.';
    case 'StripeAuthenticationError': return 'Payments are not configured correctly. Contact us to book.';
    default: return 'The payment could not be started. Try again, or contact us to book.';
  }
}

/** The booking travels in the payment's metadata, so the server never trusts the browser's copy. */
export async function createPaymentIntent({ amount, checkIn, checkOut, guests, nights }) {
  const intent = await client().paymentIntents.create({
    amount,
    currency: 'eur',
    automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
    description: `The Window on the Dome: ${checkIn} to ${checkOut}`,
    metadata: { checkIn, checkOut, guests: String(guests), nights: String(nights) },
  });
  return { id: intent.id, clientSecret: intent.client_secret };
}

export async function retrievePaymentIntent(id) {
  return client().paymentIntents.retrieve(id);
}

export async function markBookingConfirmed(id, extra = {}) {
  return client().paymentIntents.update(id, {
    metadata: { bookingConfirmed: 'true', ...extra },
  });
}
