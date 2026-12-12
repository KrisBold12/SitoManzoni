import { config } from './_lib/config.mjs';
import { route } from './_lib/http.mjs';
import { occupiedNights } from './_lib/availability.mjs';
import { todayIso } from './_lib/dates.mjs';

export default route('GET', async (req, res) => {
  const { nights, complete } = await occupiedNights();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    occupied: [...nights].sort(),
    complete,
    pricePerNight: config.pricePerNight,
    maxGuests: config.maxGuests,
    maxNights: config.maxNights,
    today: todayIso(),
    paymentsEnabled: Boolean(config.stripeSecretKey && config.stripePublishableKey),
  });
});
