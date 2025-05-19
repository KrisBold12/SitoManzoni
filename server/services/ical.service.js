import ical from 'node-ical';
import fetch from 'node-fetch';

export async function getCalendarEvents(url) {
  const res = await fetch(url);
  const icsData = await res.text();
  const parsed = ical.parseICS(icsData);

  const events = Object.values(parsed)
    .filter(e => e.type === 'VEVENT')
    .map(e => ({
      start: e.start,
      end: e.end,
      summary: e.summary,
    }));

  return events;
}
