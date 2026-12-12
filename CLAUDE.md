# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A one-page site for renting a holiday apartment in Como ("The Window on the Dome"): photo gallery, a direct booking flow with Stripe payment, and a contact form. It is deployed on **Vercel** (https://sito-manzoni.vercel.app) from `master`. It has two parts:

- **Frontend**: Angular 17 at the repo root. It uses standalone components, the `@if`/`@for`/`@defer` control flow, and SSR plus prerender through `@angular/ssr`. Vercel serves only the static output (`dist/sito-manzoni/browser`, see `vercel.json`). There is no UI library: styling is hand-written CSS, with tokens as custom properties in `src/styles.css`.
- **API**: Vercel functions in `api/*.mjs`, with shared code in `api/_lib/` (the underscore keeps Vercel from treating it as routes). Their dependencies (`stripe`, `node-ical`, `@upstash/redis`) live in the root `package.json`. `server/index.js` is only a local Express wrapper that mounts the same handlers. The root `server.ts` is Angular's SSR host, which is unrelated and not used on Vercel.

Some identifiers and comments are Italian (`prenotazione` = booking). The site copy is English.

## Commands

- `npm start`: Angular dev server at http://localhost:4200. It calls the API at `http://localhost:3000` (`environment.development.ts`).
- `cd server && cp .env.example .env && npm install && npm start`: local API on :3000. Without Redis variables, bookings go to `server/data/bookings.json`, which is gitignored.
- `npm run build`: the production build, also run by Vercel.
- `npx ng test --watch=false --browsers=ChromeHeadless`: Karma/Jasmine. To run one spec, change `describe`/`it` to `fdescribe`/`fit`.

Configuration lives in Vercel project env vars, split by environment:
- **Production** (`master`, sito-manzoni.vercel.app) has real values: `STRIPE_SECRET_KEY` and `STRIPE_PUBLISHABLE_KEY` (live mode), the real `PRICE_PER_NIGHT_EUR` and `BOOKING_ICAL_URL`.
- **Preview** (`dev` and other branches) has Stripe test keys and test values.
- Both share one Upstash Redis (`KV_REST_API_URL`/`KV_REST_API_TOKEN`). Production stores bookings under the hash `bookings`, and everything else under `bookings:test` (`bookingsKey` in `api/_lib/config.mjs`).
- Without both Stripe keys, or with keys from different modes, payments are switched off (`paymentsEnabled: false`). The Stripe publishable key reaches the browser from the API, not from `src/environments/`.

The workflow: commit to `dev`, check its preview deployment, then fast-forward `master`. See `server/.env.example`.

## Architecture

**Page**: `AppComponent` renders `HomeComponent`, a single page with anchored sections (`#apartment`, `#location`, `#photos`, `#book`, `#contact`). There are no routes.

**The API is the only authority on price and availability.** The browser never sends an amount.
- `GET /api/availability` returns occupied nights from the Booking.com iCal export (cached for 5 minutes per function instance) plus direct bookings from the store (`api/_lib/store.mjs`). It also returns `complete: false` when Booking.com can't be read. The UI then shows the calendar but blocks payment, and `checkStay()` refuses with a 503.
- `POST /api/bookings/payment-intent {checkIn, checkOut, guests}` revalidates the stay in `checkStay()`, prices it as `nights × PRICE_PER_NIGHT_EUR`, and creates a PaymentIntent with the stay stored in its `metadata`.
- `POST /api/bookings/confirm {paymentIntentId}` reads the stay back from Stripe and requires `status === 'succeeded'`. It stores the booking with `HSETNX` keyed by the payment id and sets `metadata.bookingConfirmed`, so the call is idempotent. A conflict after payment returns 409 and needs manual handling or a refund.
- `GET /calendar/bookings.ics` (rewritten to `api/calendar.mjs`) is the feed that Booking.com imports. It contains no guest data.
- Handlers are wrapped in `route(method, fn)` (`api/_lib/http.mjs`), which turns `HttpError` into `{ code, message }` JSON. The frontend shows `message` only for responses with that shape.

**Dates are `YYYY-MM-DD` strings end to end** (`api/_lib/dates.mjs`, `src/app/services/dates.ts`). A night is the date you sleep there. A stay occupies `[checkIn, checkOut)`, so check-out can fall on another guest's check-in day. Don't round-trip dates through `new Date(...).toISOString()`: it shifts them by the timezone offset. Functions run in UTC, and "today" is computed in Europe/Rome.

**Booking UI** (`prenotazione/`): a step machine `dates → details → payment → done`, with a sticky summary panel. `calendar/` is a custom two-month range picker, and its rules are covered by `calendar.component.spec.ts`. `payment/` sits inside `@defer`, so Stripe.js never loads during SSR. After confirmation, the browser emails the host through EmailJS (`email.service.ts`, lazily imported). This is best effort, because the booking is already stored.

## Gotchas

- SSR and prerender run at build time. Anything that touches `window`, `document` or a browser SDK must sit behind `isPlatformBrowser`, `@defer` or a lazy `import()`.
- Frontend config (API base URL, EmailJS ids) lives in `src/environments/`. In production `apiBaseUrl` is `''`, meaning same origin, because the functions run on the same Vercel domain.
- Never commit `server/.env`. The git history was rewritten once to remove leaked keys.
- Branches: `master` (production), `dev` (test, deployed as a Vercel preview), `refactor` (old work branch). Local-only: `calendar`, `backup`. Switching to commits from before `432d621` deletes `server/node_modules` from disk (it used to be tracked): rerun `npm install` in `server/`.
