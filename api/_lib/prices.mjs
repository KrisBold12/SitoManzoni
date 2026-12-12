import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { basePriceKey, config, pricesKey } from './config.mjs';
import { nightsOf } from './dates.mjs';
import { redis } from './store.mjs';

// Prices are whole euros per night. A day either has its own price (an
// override set from the admin page) or costs the base price.

/** How far ahead day prices are shown and can be set: about 18 months. */
export const PRICE_DAYS = 548;

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'server', 'data', 'prices.json');

/** The cost of a stay: the price of each night in [checkIn, checkOut), in cents. */
export function stayTotal(checkIn, checkOut, basePrice, overrides) {
  const nights = nightsOf(checkIn, checkOut);
  const euros = nights.reduce((sum, night) => sum + (overrides[night] ?? basePrice), 0);
  return { nights: nights.length, amount: euros * 100 };
}

/** Overrides for dates in [from, to). */
export function pricesInRange(overrides, from, to) {
  return Object.fromEntries(Object.entries(overrides).filter(([date]) => date >= from && date < to));
}

function readFile() {
  try {
    const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return { basePrice: data.basePrice, overrides: data.overrides ?? {} };
  } catch {
    return { overrides: {} };
  }
}

function writeFile(data) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
}

function noStorage() {
  if (process.env.VERCEL) throw new Error('Price storage is not configured');
}

/** @returns {Promise<{ basePrice: number, overrides: Record<string, number> }>} */
export async function getPricing() {
  let stored;
  let raw;
  if (redis) {
    [stored, raw] = await Promise.all([redis.get(basePriceKey), redis.hgetall(pricesKey)]);
  } else {
    noStorage();
    ({ basePrice: stored, overrides: raw } = readFile());
  }
  const overrides = Object.fromEntries(Object.entries(raw ?? {}).map(([date, price]) => [date, Number(price)]));
  return { basePrice: Number(stored) || config.pricePerNight, overrides };
}

export async function setDayPrices(dates, price) {
  if (redis) {
    await redis.hset(pricesKey, Object.fromEntries(dates.map(date => [date, price])));
    return;
  }
  noStorage();
  const data = readFile();
  dates.forEach(date => { data.overrides[date] = price; });
  writeFile(data);
}

export async function resetDayPrices(dates) {
  if (redis) {
    await redis.hdel(pricesKey, ...dates);
    return;
  }
  noStorage();
  const data = readFile();
  dates.forEach(date => { delete data.overrides[date]; });
  writeFile(data);
}

export async function setBasePrice(price) {
  if (redis) {
    await redis.set(basePriceKey, price);
    return;
  }
  noStorage();
  writeFile({ ...readFile(), basePrice: price });
}
