import { route } from './_lib/http.mjs';
import { listBookings } from './_lib/store.mjs';
import { renderCalendar } from './_lib/ical-feed.mjs';

// Served at /calendar/bookings.ics (see vercel.json): Booking.com imports it.
export default route('GET', async (req, res) => {
  const bookings = (await listBookings()).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline; filename="bookings.ics"');
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  res.status(200).send(renderCalendar(bookings));
});
