# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A one-page site for renting a holiday apartment in Como ("The Window on the Dome"): photo gallery, a direct booking flow with Stripe payment, and a contact form. The repo holds two separate apps, each with its own `package.json` and `node_modules`:

- **Root**: the Angular 17 frontend. It uses standalone components, the `@if`/`@for`/`@defer` control flow, and SSR plus prerender through `@angular/ssr`. There is no UI library. All styling is hand-written CSS, with design tokens as custom properties in `src/styles.css`.
- **`server/`**: an Express backend (ESM) on port 3000. It handles availability, pricing, Stripe payments and the iCal feed. It is **not** the root `server.ts`, which only hosts Angular SSR.

Some identifiers and comments are Italian (`prenotazione` = booking). The site copy is English.

## Commands

Frontend (repo root):
- `npm start`: dev server at http://localhost:4200. Uses `environment.development.ts`, where the API is at `http://localhost:3000`.
- `npm run build`: browser and server bundles go to `dist/sito-manzoni/`, and `/` is prerendered.
- `npx ng test --watch=false --browsers=ChromeHeadless`: Karma/Jasmine. To run one spec, change `describe`/`it` to `fdescribe`/`fit`.

Backend (`server/`):
- `cp .env.example .env`, fill it in, then `npm install && npm start`. Run it alongside `ng serve`.

## Architecture

**Page**: `AppComponent` renders `HomeComponent`, a single page with anchored sections (`#apartment`, `#location`, `#photos`, `#book`, `#contact`). There are no routes, and the navbar uses plain `href="#id"` anchors.

**The server is the only authority on price and availability.** The browser never sends an amount.
- `GET /api/availability` returns occupied nights from the Booking.com iCal export (`BOOKING_ICAL_URL`, cached for 5 minutes) plus the site's own bookings in `server/public/ical/bookings.ics`. It also returns `complete: false` when Booking.com can't be read. The frontend then shows the calendar but blocks payment, and `checkStay()` refuses with a 503.
- `POST /api/bookings/payment-intent {checkIn, checkOut, guests}` revalidates the stay in `checkStay()`, prices it as `nights × PRICE_PER_NIGHT_EUR`, and creates a PaymentIntent with the stay stored in its `metadata`.
- `POST /api/bookings/confirm {paymentIntentId, ...}` reads the stay back from Stripe, checks `status === 'succeeded'`, and writes the booking to `bookings.ics`. The ics UID is the PaymentIntent id, and `metadata.bookingConfirmed` is set, so the call is idempotent. A conflict after payment returns 409 and needs manual handling or a refund.
- `GET /calendar/bookings.ics` is the feed that Booking.com imports. It contains no guest names.

**Dates are `YYYY-MM-DD` strings end to end** (`server/lib/dates.js`, `src/app/services/dates.ts`). A "night" is the date you sleep there. A stay occupies `[checkIn, checkOut)`, so check-out can fall on another guest's check-in day. Don't round-trip dates through `new Date(...).toISOString()`: it shifts them by the timezone offset.

**Booking UI** (`prenotazione/`): a step machine `dates → details → payment → done`, with a sticky summary panel. `calendar/` is a custom two-month range picker (FullCalendar was removed), and its rules are covered by `calendar.component.spec.ts`. `payment/` sits inside `@defer`, so Stripe.js never loads during SSR. After a confirmed payment, the browser emails the host through EmailJS (`email.service.ts`, imported lazily). This is best effort, because the booking is already stored on the server.

## Gotchas

- SSR and prerender are on. Anything that touches `window`, `document` or a browser SDK must sit behind `isPlatformBrowser`, `@defer` or a lazy `import()`.
- Frontend config (API base URL, Stripe publishable key, EmailJS ids) lives in `src/environments/`. The production `apiBaseUrl` is `''`, which assumes `/api` is served on the same origin.
- Backend secrets go only in `server/.env` (gitignored). See `server/.env.example`.
- `server/node_modules` is committed to git, unlike the root one.
- Branches: `master` (main), `dev`, plus the `refactor`, `calendar` and `backup` working branches.
