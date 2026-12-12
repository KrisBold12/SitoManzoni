import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Redis } from '@upstash/redis';
import { bookingsKey as KEY } from './config.mjs';

// Direct bookings, keyed by Stripe payment id. Redis (Upstash, connected from
// Vercel's Storage tab) in production; a JSON file for local development.

function redisClient() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? new Redis({ url, token }) : null;
}

export const redis = redisClient();

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'server', 'data', 'bookings.json');

function readFile() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return {};
  }
}

if (!redis && process.env.VERCEL) {
  console.error('No Redis configured: bookings cannot be stored. Connect Upstash Redis in Vercel > Storage.');
}

/** @returns {Promise<Array<{id, checkIn, checkOut, guests, createdAt}>>} */
export async function listBookings() {
  if (redis) {
    const all = (await redis.hgetall(KEY)) ?? {};
    return Object.entries(all).map(([id, value]) => ({ id, ...(typeof value === 'string' ? JSON.parse(value) : value) }));
  }
  if (process.env.VERCEL) throw new Error('Booking storage is not configured');
  return Object.entries(readFile()).map(([id, value]) => ({ id, ...value }));
}

/** Stores a booking once. Returns false if this payment was already stored. */
export async function addBooking(id, booking) {
  const value = { ...booking, createdAt: new Date().toISOString() };
  if (redis) {
    return (await redis.hsetnx(KEY, id, JSON.stringify(value))) === 1;
  }
  if (process.env.VERCEL) throw new Error('Booking storage is not configured');
  const all = readFile();
  if (all[id]) return false;
  all[id] = value;
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(all, null, 2));
  return true;
}
