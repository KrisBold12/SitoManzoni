import { config } from './_lib/config.mjs';
import { route } from './_lib/http.mjs';
import { occupiedNights } from './_lib/availability.mjs';
import { addDays, todayIso } from './_lib/dates.mjs';
import { getPricing, pricesInRange } from './_lib/prices.mjs';

/** How far ahead day prices are sent to the calendar: about 18 months. */
const PRICE_DAYS = 548;

export default route('GET', async (req, res) => {
  const [{ nights, complete }, { basePrice, overrides }] = await Promise.all([occupiedNights(), getPricing()]);
  const today = todayIso();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    occupied: [...nights].sort(),
    complete,
    basePrice,
    prices: pricesInRange(overrides, today, addDays(today, PRICE_DAYS)),
    maxGuests: config.maxGuests,
    maxNights: config.maxNights,
    today,
    paymentsEnabled: Boolean(config.stripeSecretKey && config.stripePublishableKey),
  });
});
