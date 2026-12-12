import ical from 'node-ical';
import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { icalDateToIso, nightsOf } from '../lib/dates.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const ICAL_FILE_PATH = path.join(__dirname, '..', 'public', 'ical', 'bookings.ics');

const CACHE_TTL_MS = 5 * 60 * 1000;
let remoteCache = { url: null, at: 0, ranges: [] };

function toRanges(parsed) {
  return Object.values(parsed)
    .filter(e => e && e.type === 'VEVENT' && e.start && e.end)
    .map(e => ({
      uid: e.uid,
      start: icalDateToIso(e.start),
      end: icalDateToIso(e.end),
    }))
    .filter(r => r.start && r.end && r.start < r.end);
}

/** Booked ranges from the Booking.com iCal export, cached for a few minutes. */
async function getRemoteRanges(url) {
  if (!url) return [];
  if (remoteCache.url === url && Date.now() - remoteCache.at < CACHE_TTL_MS) {
    return remoteCache.ranges;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Calendar-Integration/1.0', Accept: 'text/calendar' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const ranges = toRanges(ical.parseICS(await res.text()));
    remoteCache = { url, at: Date.now(), ranges };
    return ranges;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Calendar request timed out');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/** Bookings made on this website, stored in our own iCal file. */
export function getLocalRanges() {
  if (!fs.existsSync(ICAL_FILE_PATH)) return [];
  try {
    return toRanges(ical.parseICS(fs.readFileSync(ICAL_FILE_PATH, 'utf8')));
  } catch (error) {
    console.warn('Could not parse local calendar:', error.message);
    return [];
  }
}

/**
 * Every occupied night, from Booking.com and from direct bookings.
 * `remoteOk` is false when Booking.com could not be read: the nights are then
 * incomplete, and nothing should be sold on them.
 */
export async function getOccupiedNights(remoteUrl) {
  let remote = [];
  let remoteOk = true;
  try {
    remote = await getRemoteRanges(remoteUrl);
  } catch (error) {
    remoteOk = false;
    console.error('Booking.com calendar unavailable:', error.message);
  }
  const nights = new Set();
  for (const r of [...remote, ...getLocalRanges()]) nightsOf(r.start, r.end).forEach(n => nights.add(n));
  return { nights, remoteOk };
}

export function invalidateRemoteCache() {
  remoteCache = { url: null, at: 0, ranges: [] };
}

// ---------------------------------------------------------------------------
// Writing direct bookings
// ---------------------------------------------------------------------------

function escapeICalText(text) {
  return String(text ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function icalDate(iso) {
  return iso.replace(/-/g, '');
}

function icalTimestamp(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

function readLocalEvents() {
  if (!fs.existsSync(ICAL_FILE_PATH)) return [];
  const parsed = ical.parseICS(fs.readFileSync(ICAL_FILE_PATH, 'utf8'));
  return Object.values(parsed)
    .filter(e => e && e.type === 'VEVENT')
    .map(e => ({
      uid: e.uid,
      start: icalDateToIso(e.start),
      end: icalDateToIso(e.end),
      summary: e.summary || 'Booked',
      description: e.description || '',
      created: e.created instanceof Date ? e.created : new Date(),
    }));
}

export function renderCalendar(events) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Window on the Dome//Direct bookings//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:The Window on the Dome',
  ];
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${icalTimestamp()}`,
      // All-day dates: Booking.com and most calendars read these as whole nights.
      `DTSTART;VALUE=DATE:${icalDate(e.start)}`,
      `DTEND;VALUE=DATE:${icalDate(e.end)}`,
      `SUMMARY:${escapeICalText(e.summary)}`,
      `DESCRIPTION:${escapeICalText(e.description)}`,
      `CREATED:${icalTimestamp(e.created)}`,
      'STATUS:CONFIRMED',
      'TRANSP:OPAQUE',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/**
 * Adds a direct booking to the local iCal file. The uid is the Stripe payment
 * id, so confirming the same payment twice never creates two bookings.
 */
export function recordLocalBooking({ uid, checkIn, checkOut, guestName, numberOfGuests }) {
  fs.mkdirSync(path.dirname(ICAL_FILE_PATH), { recursive: true });
  const events = readLocalEvents();
  if (events.some(e => e.uid === uid)) return { created: false };

  events.push({
    uid,
    start: checkIn,
    end: checkOut,
    // The feed is public (Booking.com imports it), so it carries no guest details.
    summary: 'Booked (direct)',
    description: `Direct booking from website\n${numberOfGuests} guest(s)\nRef: ${uid}`,
    created: new Date(),
  });
  // Write to a temp file and rename, so a crash never leaves a half-written feed.
  const tmp = `${ICAL_FILE_PATH}.tmp`;
  fs.writeFileSync(tmp, renderCalendar(events), 'utf8');
  fs.renameSync(tmp, ICAL_FILE_PATH);
  console.log(`Recorded direct booking ${uid} (${checkIn} → ${checkOut}) for ${guestName}`);
  return { created: true };
}

// ---------------------------------------------------------------------------
// Optional push to an external system, after the booking is stored locally.
// BOOKING_INTEGRATION_METHOD: 'ical' (default: Booking.com pulls our feed),
// 'api' or 'webhook'.
// ---------------------------------------------------------------------------

async function pushViaBookingApi(b) {
  const { BOOKING_API_URL = 'https://api.booking.com/v1', BOOKING_API_KEY, BOOKING_PROPERTY_ID } = process.env;
  if (!BOOKING_API_KEY || !BOOKING_PROPERTY_ID) throw new Error('Booking.com API credentials not configured');

  const response = await fetch(`${BOOKING_API_URL}/reservations`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${BOOKING_API_KEY}`,
      'Content-Type': 'application/json',
      'X-Booking-Client-Id': process.env.BOOKING_CLIENT_ID,
    },
    body: JSON.stringify({
      hotel_id: BOOKING_PROPERTY_ID,
      checkin: b.checkIn,
      checkout: b.checkOut,
      guest_name: b.guestName,
      guest_email: b.guestEmail,
      number_of_guests: b.numberOfGuests,
      room_type_id: process.env.BOOKING_ROOM_TYPE_ID || '1',
      rate_plan_id: process.env.BOOKING_RATE_PLAN_ID || '1',
      source: 'direct_website',
      status: 'confirmed',
    }),
  });
  if (!response.ok) throw new Error(`Booking API error: ${response.status} ${response.statusText}`);
}

async function pushViaWebhook(b) {
  const url = process.env.BOOKING_WEBHOOK_URL;
  if (!url) throw new Error('Webhook URL not configured');

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.WEBHOOK_SECRET}`,
    },
    body: JSON.stringify({
      event_type: 'new_booking',
      booking_data: {
        check_in: b.checkIn,
        check_out: b.checkOut,
        guest_name: b.guestName,
        guest_email: b.guestEmail,
        number_of_guests: b.numberOfGuests,
        created_at: new Date().toISOString(),
        source: 'direct_website',
      },
      property_id: process.env.BOOKING_PROPERTY_ID,
    }),
  });
  if (!response.ok) throw new Error(`Webhook failed: ${response.status} ${response.statusText}`);
}

export async function pushToExternalSystem(booking) {
  const method = process.env.BOOKING_INTEGRATION_METHOD || 'ical';
  if (method === 'api') return pushViaBookingApi(booking);
  if (method === 'webhook') return pushViaWebhook(booking);
  // 'ical' (and the old 'simulate' value): nothing to push, Booking.com reads
  // /calendar/bookings.ics on its own schedule.
}
