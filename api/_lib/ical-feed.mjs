function icalDate(iso) {
  return iso.replace(/-/g, '');
}

function icalTimestamp(date) {
  return new Date(date).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Direct bookings as an iCal feed for Booking.com. Public: no guest details. */
export function renderCalendar(bookings) {
  const now = icalTimestamp(Date.now());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Window on the Dome//Direct bookings//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:The Window on the Dome',
  ];
  for (const b of bookings) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${b.id}@thewindowonthedome`,
      `DTSTAMP:${now}`,
      `DTSTART;VALUE=DATE:${icalDate(b.checkIn)}`,
      `DTEND;VALUE=DATE:${icalDate(b.checkOut)}`,
      'SUMMARY:Booked (direct)',
      `CREATED:${icalTimestamp(b.createdAt ?? Date.now())}`,
      'STATUS:CONFIRMED',
      'TRANSP:OPAQUE',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
