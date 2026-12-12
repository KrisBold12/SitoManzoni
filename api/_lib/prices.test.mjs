import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pricesInRange, stayTotal } from './prices.mjs';

test('stayTotal charges the base price for every night', () => {
  assert.deepEqual(stayTotal('2027-08-01', '2027-08-04', 340, {}), { nights: 3, amount: 102000 });
});

test('stayTotal uses a day override for that night', () => {
  assert.equal(stayTotal('2027-08-01', '2027-08-04', 340, { '2027-08-02': 500 }).amount, 118000);
});

test('stayTotal does not charge the check-out day', () => {
  assert.equal(stayTotal('2027-08-01', '2027-08-02', 340, { '2027-08-02': 999 }).amount, 34000);
});

test('pricesInRange keeps only dates in [from, to)', () => {
  assert.deepEqual(
    pricesInRange({ '2026-01-01': 1, '2027-01-01': 2, '2028-07-01': 3 }, '2026-12-12', '2028-06-12'),
    { '2027-01-01': 2 },
  );
});
