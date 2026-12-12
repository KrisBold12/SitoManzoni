import { HttpError } from './http.mjs';
import { addDays, isIsoDate, todayIso } from './dates.mjs';
import { PRICE_DAYS, getPricing, pricesInRange, resetDayPrices, setBasePrice, setDayPrices } from './prices.mjs';
import { occupiedNights } from './availability.mjs';

export const MIN_PRICE = 1;
export const MAX_PRICE = 10000;
const MAX_DATES = 400;

function isPrice(value) {
  return Number.isInteger(value) && value >= MIN_PRICE && value <= MAX_PRICE;
}

/**
 * Checks an admin update: either { dates, price } (price null resets the days
 * to the base price) or { basePrice }. Days must fall in the window the
 * calendars show, so a guest never pays a price they could not see.
 */
export function validatePriceUpdate(body, today = todayIso()) {
  if (body && 'basePrice' in body) {
    if (!isPrice(body.basePrice)) {
      throw new HttpError(400, 'INVALID_PRICE', `Prices are whole euros from ${MIN_PRICE} to ${MAX_PRICE}.`);
    }
    return { dates: [], price: null, basePrice: body.basePrice };
  }
  const dates = body?.dates;
  if (!Array.isArray(dates) || dates.length === 0 || dates.length > MAX_DATES || !dates.every(isIsoDate)) {
    throw new HttpError(400, 'INVALID_DATES', `Select between 1 and ${MAX_DATES} valid days.`);
  }
  const end = addDays(today, PRICE_DAYS);
  if (dates.some(date => date >= end)) {
    throw new HttpError(400, 'INVALID_DATES', `Prices can be set up to ${end}.`);
  }
  const price = body.price ?? null;
  if (price !== null && !isPrice(price)) {
    throw new HttpError(400, 'INVALID_PRICE', `Prices are whole euros from ${MIN_PRICE} to ${MAX_PRICE}.`);
  }
  return { dates, price };
}

export async function applyPriceUpdate(update) {
  if (update.basePrice !== undefined) return setBasePrice(update.basePrice);
  const dates = [...new Set(update.dates)];
  return update.price === null ? resetDayPrices(dates) : setDayPrices(dates, update.price);
}

/** What the admin page shows: prices, booked nights and today. */
export async function adminView() {
  const today = todayIso();
  const [{ basePrice, overrides }, { nights }] = await Promise.all([getPricing(), occupiedNights()]);
  return {
    basePrice,
    prices: pricesInRange(overrides, today, addDays(today, PRICE_DAYS)),
    occupied: [...nights].sort(),
    today,
  };
}
