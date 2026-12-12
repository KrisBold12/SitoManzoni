// Calendar dates are handled as plain 'YYYY-MM-DD' strings end to end.
// Converting them to Date objects and back through toISOString() shifts them by
// the server's timezone offset, which is how bookings ended up one day off.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function toUtc(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(value, days) {
  const date = toUtc(value);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtc(date);
}

export function nightsBetween(checkIn, checkOut) {
  return Math.round((toUtc(checkOut) - toUtc(checkIn)) / 86_400_000);
}

/** Every night in [start, end): the days a stay occupies. */
export function nightsOf(start, end) {
  const nights = [];
  for (let d = start; d < end; d = addDays(d, 1)) nights.push(d);
  return nights;
}

/** Today in the property's timezone, so "today" doesn't flip at UTC midnight. */
export function todayIso(timeZone = 'Europe/Rome') {
  return new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date());
}

/**
 * node-ical gives all-day events (VALUE=DATE) as local-midnight Dates flagged
 * dateOnly, and timed events as real instants. Both map to the calendar day
 * the property sees.
 */
export function icalDateToIso(date, timeZone = 'Europe/Rome') {
  if (!(date instanceof Date)) return null;
  if (date.dateOnly) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return new Intl.DateTimeFormat('sv-SE', { timeZone }).format(date);
}
