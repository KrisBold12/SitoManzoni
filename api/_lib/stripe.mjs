import Stripe from 'stripe';
import { config } from './config.mjs';
import { HttpError } from './http.mjs';

let stripe = null;

export function stripeClient() {
  if (stripe) return stripe;
  // Both keys must be set, and from the same mode: a live secret key with a
  // test publishable key (or the reverse) makes every payment fail.
  const sk = config.stripeSecretKey;
  const pk = config.stripePublishableKey;
  const sameMode = (sk.startsWith('sk_test_') && pk.startsWith('pk_test_')) || (sk.startsWith('sk_live_') && pk.startsWith('pk_live_'));
  if (!sameMode) {
    throw new HttpError(503, 'PAYMENTS_NOT_CONFIGURED', 'Online payment is not available right now. Write to us to book.');
  }
  stripe = new Stripe(config.stripeSecretKey, { timeout: 10_000, maxNetworkRetries: 2, telemetry: false });
  return stripe;
}

/** Turns Stripe's error types into messages that are safe to show a guest. */
export function describeStripeError(error) {
  switch (error?.type) {
    case 'StripeRateLimitError': return 'The payment service is busy. Try again in a moment.';
    case 'StripeConnectionError': return 'Could not reach the payment service. Check your connection and try again.';
    case 'StripeAuthenticationError': return 'Payments are not configured correctly. Write to us to book.';
    default: return 'The payment could not be started. Try again, or write to us to book.';
  }
}
