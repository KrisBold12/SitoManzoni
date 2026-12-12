import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validatePriceUpdate } from './admin-prices.mjs';

const code = (body, expected) => assert.throws(() => validatePriceUpdate(body), err => err.code === expected, JSON.stringify(body));

test('accepts a price for some days', () => {
  assert.deepEqual(validatePriceUpdate({ dates: ['2027-08-01'], price: 450 }), { dates: ['2027-08-01'], price: 450 });
});

test('accepts a reset (price null)', () => {
  assert.deepEqual(validatePriceUpdate({ dates: ['2027-08-01'], price: null }), { dates: ['2027-08-01'], price: null });
});

test('accepts a base price', () => {
  assert.deepEqual(validatePriceUpdate({ basePrice: 300 }), { dates: [], price: null, basePrice: 300 });
});

test('rejects bad dates', () => {
  code({ dates: [], price: 450 }, 'INVALID_DATES');
  code({ dates: Array.from({ length: 401 }, () => '2027-08-01'), price: 450 }, 'INVALID_DATES');
  code({ dates: ['2027-13-01'], price: 450 }, 'INVALID_DATES');
  code({ dates: '2027-08-01', price: 450 }, 'INVALID_DATES');
  code({}, 'INVALID_DATES');
});

test('rejects bad prices', () => {
  for (const price of [0, 10001, 12.5, '450', -5]) code({ dates: ['2027-08-01'], price }, 'INVALID_PRICE');
  code({ basePrice: 0 }, 'INVALID_PRICE');
  code({ basePrice: '300' }, 'INVALID_PRICE');
});

test('rejects days beyond the 18 months the calendars show', () => {
  assert.deepEqual(validatePriceUpdate({ dates: ['2028-06-11'], price: 450 }, '2026-12-12').dates, ['2028-06-11']);
  code2({ dates: ['2028-06-12'], price: 450 }, '2026-12-12', 'INVALID_DATES');
});

function code2(body, today, expected) {
  assert.throws(() => validatePriceUpdate(body, today), err => err.code === expected, JSON.stringify(body));
}
