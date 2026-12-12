// Local development server. In production the same handlers run as Vercel
// functions from /api; this file only mounts them on Express for `npm start`.
import dotenv from 'dotenv';
dotenv.config();

const { default: express } = await import('express');
const { default: cors } = await import('cors');
// Imported after dotenv so the handlers see the variables from server/.env.
const { default: availability } = await import('../api/availability.mjs');
const { default: quote } = await import('../api/quote.mjs');
const { default: paymentIntent } = await import('../api/bookings/payment-intent.mjs');
const { default: confirm } = await import('../api/bookings/confirm.mjs');
const { default: calendar } = await import('../api/calendar.mjs');
const { default: health } = await import('../api/health.mjs');
const { default: adminLogin } = await import('../api/admin/login.mjs');
const { default: adminLogout } = await import('../api/admin/logout.mjs');
const { default: adminSession } = await import('../api/admin/session.mjs');
const { default: adminPrices } = await import('../api/admin/prices.mjs');

const port = Number(process.env.PORT) || 3000;
const app = express();
// credentials: the admin page sends its session cookie from :4200 to :3000.
app.use(cors({ origin: (process.env.ALLOWED_ORIGINS || 'http://localhost:4200').split(','), credentials: true }));
app.use(express.json({ limit: '20kb' }));

app.all('/api/availability', availability);
app.all('/api/quote', quote);
app.all('/api/bookings/payment-intent', paymentIntent);
app.all('/api/bookings/confirm', confirm);
app.all('/api/health', health);
app.all('/api/admin/login', adminLogin);
app.all('/api/admin/logout', adminLogout);
app.all('/api/admin/session', adminSession);
app.all('/api/admin/prices', adminPrices);
app.all('/calendar/bookings.ics', calendar);

app.listen(port, () => {
  console.log(`API running at http://localhost:${port} (bookings stored in server/data/bookings.json)`);
});
