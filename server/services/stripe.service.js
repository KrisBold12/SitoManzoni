// server/services/stripe.service.js
import Stripe from 'stripe';

// Inserisci qui la tua secret key Stripe (meglio se da variabile d'ambiente)
const stripe = new Stripe('sk_test_REMOVED');

export async function createPaymentIntent(amountInEuros) {
  const amountInCents = Math.round(amountInEuros);
  const paymentIntent = await stripe.paymentIntents.create({
    amount: amountInCents,
    currency: 'eur',
    automatic_payment_methods: {
      enabled: true,
    },
  });

  return paymentIntent.client_secret;
}

