// All settings come from environment variables: Vercel project settings in
// production, server/.env locally. See .env.example.
export const config = {
  pricePerNight: Number(process.env.PRICE_PER_NIGHT_EUR) || 100,
  maxGuests: Number(process.env.MAX_GUESTS) || 4,
  maxNights: Number(process.env.MAX_NIGHTS) || 60,
  bookingIcalUrl: process.env.BOOKING_ICAL_URL || '',
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
};
