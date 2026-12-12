# Daily Prices and Admin Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every night has its own price (the base price or a per-day override), set by the owner from a password-protected `/admin` page, and the server charges the sum of the nights.

**Architecture:** Prices live in Upstash Redis next to the bookings (`prices`/`basePrice`, or `:test` keys off production), with a JSON-file fallback locally. A new `api/_lib/prices.mjs` owns storage and the pure total calculation used by `checkStay()`. Admin APIs under `api/admin/` require an HMAC-signed HttpOnly cookie. The Angular app gains a router with `/` (home) and `/admin` (lazy), and the existing calendar gains a multi-select mode and per-day prices.

**Tech Stack:** Angular 17 standalone, Vercel Node functions (`.mjs`), `@upstash/redis`, `node:test` for API unit tests, Karma/Jasmine for frontend specs.

**Spec:** `docs/superpowers/specs/2026-12-12-daily-prices-design.md`

## Global Constraints

- Prices are whole euros, integer 1 to 10000. The server always computes totals, and the browser never sends an amount.
- Redis keys: `prices` and `basePrice` when `VERCEL_ENV === 'production'`, otherwise `prices:test` and `basePrice:test`. Same rule as `bookingsKey`.
- The base price falls back to `PRICE_PER_NIGHT_EUR`, then 100.
- Auth env: `ADMIN_PASSWORD` (if unset, the panel is off: login returns 503) and `ADMIN_SESSION_SECRET` (HMAC key). Sessions last 12 hours. The cookie is `admin_session`, HttpOnly, SameSite=Strict, Path=/, and `Secure` only when `process.env.VERCEL` is set, so local http works.
- `/api/availability` returns prices for today through today + 18 months.
- The admin UI is Italian only. The guest UI uses `I18nService` keys in both languages.
- Language switch order: EN, then IT.
- API errors keep the existing `{ code, message }` shape through `route()`/`HttpError`.

## Review Focus

- Two tabs or a slow network: a price change between "Continue" and payment. The amount is fixed by the server when the PaymentIntent is created, so the guest pays what that quote said. Test: `stayTotal` is pure, and payment-intent uses `checkStay()` (covered in Task 1).
- A tampered or expired cookie, or a missing secret, must give 401 and never crash. Tests in Task 2.
- Selecting days in the past or already-booked days in admin: allowed and harmless, since the price is stored. Past dates are never returned by availability. Test in Task 1 (`pricesInRange` excludes dates before `from`).
- Invalid admin input (an empty date list, more than 400 dates, a non-ISO date, a price of 0, 10001 or 12.5) must give 400 with a clear code. Tests in Task 3.
- Local dev cross-port cookie: Angular on :4200 and the API on :3000 count as same-site, but requests need `withCredentials` and CORS `credentials: true` with an explicit origin (Task 3 and Task 5).

---

### Task 1: Price storage and per-night totals

**Files:**
- Create: `api/_lib/prices.mjs`, `api/_lib/prices.test.mjs`
- Modify: `api/_lib/config.mjs` (export `pricesKey`, `basePriceKey`), `api/_lib/availability.mjs` (`checkStay` uses per-night prices), `api/availability.mjs` (return `basePrice`, `prices`), `package.json` (script `"test:api": "node --test api/_lib/"`)

**Interfaces:**
- Produces:
  - `stayTotal(checkIn: string, checkOut: string, basePrice: number, overrides: Record<string, number>) -> { nights: number, amount: number /* cents */ }` (pure)
  - `pricesInRange(overrides, from: string, to: string) -> Record<string, number>` (pure, inclusive of `from` and exclusive of `to`)
  - `getPricing() -> Promise<{ basePrice: number, overrides: Record<string, number> }>`
  - `setDayPrices(dates: string[], price: number) -> Promise<void>`, `resetDayPrices(dates: string[]) -> Promise<void>`, `setBasePrice(price: number) -> Promise<void>`
  - `/api/availability` JSON: drops `pricePerNight` and adds `basePrice: number` and `prices: Record<string, number>`.
  - `checkStay()` result keeps `{ checkIn, checkOut, guests, nights, amount }`.

- [ ] **Step 1: Write failing tests** in `api/_lib/prices.test.mjs` (node:test + assert):
  - `stayTotal('2027-08-01','2027-08-04',340,{})` gives `{nights:3, amount:102000}`
  - `stayTotal('2027-08-01','2027-08-04',340,{'2027-08-02':500})` gives `amount: 118000`
  - an override on the check-out day is not charged: `stayTotal('2027-08-01','2027-08-02',340,{'2027-08-02':999}).amount === 34000`
  - `pricesInRange({'2026-01-01':1,'2027-01-01':2,'2028-07-01':3},'2026-12-12','2028-06-12')` deep-equals `{'2027-01-01':2}`
- [ ] **Step 2: Run** `npm run test:api` and expect FAIL (module not found).
- [ ] **Step 3: Implement `prices.mjs`.** Redis uses the hash `pricesKey` (field = date, value = integer euros) and the string key `basePriceKey`. With no Redis and not on Vercel, use `server/data/prices.json` `{ basePrice?, overrides }`. On Vercel without Redis, throw as `store.mjs` does. `getPricing` falls back to `config.pricePerNight`. Reuse the Redis client creation from `store.mjs` by exporting `redis` from it.
- [ ] **Step 4: Run** `npm run test:api` and expect PASS.
- [ ] **Step 5: Wire up** `checkStay()` to read `getPricing()` and use `stayTotal`, and `api/availability.mjs` to return `basePrice` and `prices: pricesInRange(overrides, today, addDays(today, 548))`.
- [ ] **Step 6: Verify locally.** Run `cd server && npm start`, then `curl localhost:3000/api/availability` shows `basePrice` and `prices`. Then `curl "localhost:3000/api/quote?checkIn=<+30d>&checkOut=<+33d>&guests=2"` returns `amount = 3 × base × 100`.
- [ ] **Step 7: Commit** with "Per-night prices with overrides".

### Task 2: Admin session

**Files:**
- Create: `api/_lib/admin-auth.mjs`, `api/_lib/admin-auth.test.mjs`, `api/admin/login.mjs`, `api/admin/logout.mjs`, `api/admin/session.mjs`

**Interfaces:**
- Produces:
  - `signSession(expiresAtMs: number, secret: string) -> string` (`<expires>.<hex hmac-sha256>`)
  - `verifySession(token: string | undefined, nowMs: number, secret: string) -> boolean`
  - `passwordMatches(given: string, expected: string) -> boolean` (`crypto.timingSafeEqual` over SHA-256 digests)
  - `requireAdmin(req)`, which throws `HttpError(401,'UNAUTHORIZED', ...)` unless the `admin_session` cookie verifies, and `HttpError(503,'ADMIN_DISABLED', ...)` if `ADMIN_PASSWORD` or `ADMIN_SESSION_SECRET` is unset
  - `POST /api/admin/login {password}` returns 204 and Set-Cookie. A wrong password returns 401 `WRONG_PASSWORD` after a 1-second delay.
  - `POST /api/admin/logout` returns 204 and clears the cookie.
  - `GET /api/admin/session` returns `{ loggedIn: boolean }`.

- [ ] **Step 1: Write failing tests:**
  - a valid token verifies
  - an expired one (`nowMs > expires`) fails
  - a token with a changed digit or changed expiry fails
  - an `undefined`, empty or garbage token fails
  - the wrong secret fails
  - `passwordMatches('a','a')` is true, and `('a','b')` and `('a','')` are false
- [ ] **Step 2: Run** `npm run test:api` and expect FAIL.
- [ ] **Step 3: Implement** `admin-auth.mjs` and the three endpoints with `route()`. Parse the cookie from `req.headers.cookie` by hand, with no new dependency.
- [ ] **Step 4: Run** `npm run test:api` and expect PASS.
- [ ] **Step 5: Mount locally** in `server/index.js`: `/api/admin/login`, `/api/admin/logout`, `/api/admin/session`. Change CORS to `cors({ origin: [...], credentials: true })`. Add `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` to `server/.env.example` with comments.
- [ ] **Step 6: Verify** with curl: the wrong password returns 401, the right one returns 204 with `Set-Cookie: admin_session=`, and `GET /api/admin/session` with that cookie returns `{"loggedIn":true}`.
- [ ] **Step 7: Commit** with "Admin login with signed session cookie".

### Task 3: Admin prices API

**Files:**
- Create: `api/admin/prices.mjs`, `api/_lib/admin-prices.mjs`, `api/_lib/admin-prices.test.mjs`
- Modify: `server/index.js` (mount the route)

**Interfaces:**
- Consumes: `requireAdmin`, `getPricing`, `setDayPrices`, `resetDayPrices`, `setBasePrice`, `occupiedNights`
- Produces:
  - `validatePriceUpdate(body) -> { dates: string[], price: number | null, basePrice?: number }`, which throws `HttpError(400, code)` with codes `INVALID_DATES` (empty, more than 400 dates, or non-ISO) and `INVALID_PRICE` (not an integer 1–10000)
  - `GET /api/admin/prices` returns `{ basePrice, prices /* today..+18 months */, occupied: string[], today }`
  - `POST /api/admin/prices` takes either `{ dates, price }` (price `null` resets) or `{ basePrice }`, and returns the same shape as GET

- [ ] **Step 1: Write failing tests** for `validatePriceUpdate`:
  - `{dates:['2027-08-01'], price:450}` is ok
  - `price:null` is ok
  - `{basePrice:300}` is ok
  - `dates:[]`, 401 dates, `['2027-13-01']`, `price:0`, `10001`, `12.5` and `'450'` all throw, with the right code
- [ ] **Step 2: Run** `npm run test:api` and expect FAIL.
- [ ] **Step 3: Implement** the validator and `api/admin/prices.mjs`, calling `requireAdmin(req)` first in both methods. `route()` accepts a single method, so either extend it to accept an array of methods or dispatch inside one handler.
- [ ] **Step 4: Run** `npm run test:api` and expect PASS.
- [ ] **Step 5: Verify** with curl. Without the cookie the endpoint returns 401. With it, POSTing `{dates:[d], price:500}` makes `/api/availability` show `prices[d] === 500`, and POSTing `price:null` removes it.
- [ ] **Step 6: Commit** with "Admin prices API".

### Task 4: Guest calendar shows daily prices

**Files:**
- Modify: `src/app/services/booking.service.ts` (`Availability.basePrice`, `Availability.prices`; remove `pricePerNight`), `src/app/calendar/calendar.component.{ts,html,css}`, `src/app/calendar/calendar.component.spec.ts`, `src/app/prenotazione/prenotazione.component.{ts,html}`, `src/app/services/i18n.service.ts`, `src/app/navbar/navbar.component.ts` (EN before IT)

**Interfaces:**
- Consumes: the `/api/availability` shape from Task 1
- Produces:
  - `CalendarComponent` inputs `@Input() mode: 'range' | 'multi' = 'range'`, `@Input() prices: Record<string, number> | null = null`, `@Input() basePrice: number | null = null`, `@Input() selected: ReadonlySet<string> = new Set()`, and output `@Output() selectedChange = new EventEmitter<string[]>()` (used in multi mode)
  - `priceOf(iso: string) -> number | null` on `CalendarComponent`, which returns null when `basePrice` is null

- [ ] **Step 1: Add failing specs** to `calendar.component.spec.ts`:
  - with `basePrice=340` and `prices={'2027-03-05':500}`, `priceOf('2027-03-05')===500` and `priceOf('2027-03-06')===340`
  - in `mode='multi'`, picking two free days and then picking the first again emits `['2027-03-06']`
  - in multi mode booked and past days stay selectable (the admin can price any future day; past days stay disabled)
- [ ] **Step 2: Run** `npx ng test --watch=false --browsers=ChromeHeadless` and expect the new specs to FAIL.
- [ ] **Step 3: Implement** the calendar changes. Each day cell shows its price in small text under the number when `basePrice` is set, and the cell is taller to fit it. Multi mode toggles days, while range mode keeps its current behaviour.
- [ ] **Step 4: Update the booking summary.**
  - The total is the sum of `prices[d] ?? basePrice` over the nights (client-side display only; the server stays the authority).
  - The total line reads `{n} notti` / `{n} nights` without "× price".
  - "From" shows the lowest price over the next 60 days.
  - Add any needed i18n keys in both dictionaries.
- [ ] **Step 5: Swap the navbar languages** to EN first, then IT.
- [ ] **Step 6: Run** the tests and `npx ng build`, and expect all specs PASS and the build complete.
- [ ] **Step 7: Commit** with "Show daily prices on the guest calendar".

### Task 5: Admin page

**Files:**
- Create: `src/app/admin/admin.component.{ts,html,css}`, `src/app/services/admin.service.ts`
- Modify: `src/app/app.routes.ts` (`''` → `HomeComponent`, `'admin'` → `loadComponent` of `AdminComponent`), `src/app/app.component.ts` (template `<router-outlet />`), `src/app/home/home.component.ts` (unchanged API), `CLAUDE.md`

**Interfaces:**
- Consumes: the admin APIs from Tasks 2–3, and `CalendarComponent` multi mode from Task 4
- Produces:
  - `AdminService`, with every call using `withCredentials: true`: `session(): Promise<boolean>`, `login(password): Promise<void>`, `logout(): Promise<void>`, `prices(): Promise<AdminPrices>`, `setPrices(dates: string[], price: number | null): Promise<AdminPrices>`, `setBasePrice(price: number): Promise<AdminPrices>`
  - `AdminPrices = { basePrice: number; prices: Record<string, number>; occupied: string[]; today: string }`

- [ ] **Step 1: Write the admin page** in Italian:
  - a login form (password, "Entra") with an error for a wrong password, and "Pannello non attivo" when the API returns 503
  - when logged in, a base-price field with "Salva prezzo base", and the calendar in multi mode with prices and booked days
  - a selection summary ("3 giorni selezionati"), a price field with "Salva prezzo", and "Torna al prezzo base"
  - a "Esci" button
  - after each save, the calendar refreshes from the response and the selection clears
  - styles reuse the global tokens
  - add `<meta name="robots" content="noindex">` via `Meta` on this page
- [ ] **Step 2: Add the routes** and change `AppComponent` to `<router-outlet />`. Check that `npx ng build` prerenders both `/` and `/admin` (the output has `dist/sito-manzoni/browser/admin/index.html`).
- [ ] **Step 3: Verify locally.** With `ADMIN_PASSWORD=prova` and `ADMIN_SESSION_SECRET=<random>` in `server/.env`:
  - log in at http://localhost:4200/admin
  - set 2 days to 500, and see the prices in the admin calendar and on the home calendar
  - reset one day, change the base price, and see every unchanged day update
  - log out, and see the login form again
- [ ] **Step 4: Update** `CLAUDE.md` (admin, prices keys, env vars) and the README-style notes in `server/.env.example`.
- [ ] **Step 5: Run** all tests (`npm run test:api`, `npx ng test --watch=false --browsers=ChromeHeadless`) and build, and expect PASS and complete.
- [ ] **Step 6: Commit** with "Admin page for daily prices".

### Task 6: Configure and ship

- [ ] **Step 1: Configure Vercel.** In Preview, set `ADMIN_PASSWORD` (a test password) and `ADMIN_SESSION_SECRET` (random, 32 bytes hex). In Production, set `ADMIN_SESSION_SECRET` (a different random value). The owner sets the Production `ADMIN_PASSWORD` personally.
- [ ] **Step 2: Push `dev`** and wait for the preview to be Ready. Verify with `vercel curl`: `/api/availability` has `basePrice: 340`, and `/api/admin/prices` without the cookie returns 401.
- [ ] **Step 3: Fast-forward `master`** to `dev`, push, wait for Production Ready, and check that `/api/availability` has `basePrice` and `prices`.
