# Daily prices and admin panel: design

## Intent
The owner wants each night to have its own price: the base price, or a different one set for specific days, like August or local events. They want to change prices themselves, from a private page, without touching Vercel.

## Goals
- Every night has a price: the base price, or a per-day override.
- A private `/admin` page where the owner selects one or more days and sets a price, or resets them to the base price, and can change the base price.
- The guest calendar shows each day's price, and the total is the sum of the nights.

## Non-goals
- Rules or periods ("every weekend", "all of August" as a rule), minimum stays, guest-count pricing, or blocking dates from the panel.
- Multiple admin users or a user system.

## Anti-goals
- The price must never be decided by the browser. The server always computes the total.
- Test prices (dev previews, local) must never affect the real site, and the reverse.

## Approaches
- **A (chosen):** an admin page inside the Angular app at `/admin`, protected by a password, that reuses the existing calendar. Prices live in Redis next to the bookings.
- B: a separate plain-HTML admin page. Rejected because the calendar would be rebuilt and look different.
- C: no panel, edit Redis from the Upstash console. Rejected as error-prone, and not what was asked.

## Decisions
- **Selection:** tap days to select or deselect them, one or more. There are no rules or periods.
- **Storage:** a Redis hash `prices` (production) or `prices:test` (everything else) maps `YYYY-MM-DD` to whole euros. The base price lives in the key `basePrice` or `basePrice:test`. When no base price is stored, it falls back to the env var `PRICE_PER_NIGHT_EUR`. The local dev fallback is a JSON file next to `server/data/bookings.json`.
- **Auth:** a single password in the env var `ADMIN_PASSWORD` (Vercel, per environment). Login sets an HttpOnly, Secure, SameSite=Strict cookie holding an HMAC-signed expiry. It lasts 12 hours, and the HMAC key is `ADMIN_SESSION_SECRET`. Admin APIs refuse requests without a valid cookie. If `ADMIN_PASSWORD` is unset, the panel is off.
- **Pricing:** `checkStay()` sums the price of each night in `[checkIn, checkOut)`. `/api/availability` returns the base price and the overrides for the next 18 months, so the guest calendar can show each day's price.
- **Admin UI:** Italian only. It shows a two-month calendar with each day's price and booked days marked. Below the calendar it has a price field with "Salva prezzo" and "Torna al prezzo base" for the selected days, and a base price field at the top. Prices are whole euros from 1 to 10000.
- **Routing:** `/admin` is a client-side route. The guest site stays a one-page site at `/`.
- **Language switch:** EN is shown to the left of IT.

## Left to the builder
- Component structure, exact endpoint names, and how the calendar component is reused (an input mode versus a wrapper).
- Rate-limiting failed logins: a short delay per failed attempt is enough.
