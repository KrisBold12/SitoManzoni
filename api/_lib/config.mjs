// All settings come from environment variables: Vercel project settings
// (Production = master with real keys, Preview = dev with test keys) or
// server/.env locally. See server/.env.example.
export const config = {
  pricePerNight: Number(process.env.PRICE_PER_NIGHT_EUR) || 100,
  maxGuests: Number(process.env.MAX_GUESTS) || 4,
  maxNights: Number(process.env.MAX_NIGHTS) || 60,
  bookingIcalUrl: process.env.BOOKING_ICAL_URL || '',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
};

/**
 * Production keeps real bookings under 'bookings'. Every other deployment
 * (dev previews, local) uses its own key, so test bookings never block real
 * dates even though they share one Redis database.
 */
export const bookingsKey = process.env.VERCEL_ENV === 'production' ? 'bookings' : 'bookings:test';

/** Day prices and the base price, split the same way as bookings. */
export const pricesKey = process.env.VERCEL_ENV === 'production' ? 'prices' : 'prices:test';
export const basePriceKey = process.env.VERCEL_ENV === 'production' ? 'basePrice' : 'basePrice:test';
