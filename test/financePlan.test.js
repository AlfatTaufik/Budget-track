import test from 'node:test';
import assert from 'node:assert/strict';
import { describeItem, planFor, project, splitAmount, streak } from '../src/utils/financePlan.js';

// Contoh rencana generik (bukan data pribadi): jeda 1 bulan, 2 bulan dana darurat, lalu investasi rutin
const PLAN = [
  { from: '2030-01', to: '2030-01', invest: 0, emergency: 0, emergencyIfBelowTarget: false, useSplit: false },
  { from: '2030-02', to: '2030-03', invest: 100, emergency: 100, emergencyIfBelowTarget: false, useSplit: false },
  { from: '2030-04', to: '2030-12', invest: 200, emergency: 0, emergencyIfBelowTarget: true, useSplit: true },
];
const data = (balance = 0) => ({
  plan: PLAN,
  livingCost: 50,
  emergencyFund: { balance, target: 300 },
  portfolio: { split: { A: 50, B: 50 } },
});

test('finds the plan period for a month', () => {
  assert.equal(planFor(PLAN, '2030-03').invest, 100);
  assert.equal(planFor(PLAN, '2031-01'), null);
});

test('principal-only projection adds every planned deposit', () => {
  const { value } = project({ startValue: 1000, startMonth: '2029-12', endMonth: '2030-12', plan: PLAN, annualRate: 0 });
  assert.equal(value, 1000 + 2 * 100 + 9 * 200);
});

test('projection grows monthly at the annual rate', () => {
  const { value } = project({ startValue: 1200, startMonth: '2029-12', endMonth: '2030-12', plan: [], annualRate: 0.12 });
  assert.equal(value, Math.round(1200 * 1.12));
});

test('split keeps the full amount after rounding', () => {
  const parts = splitAmount(201, { A: 50, B: 50 });
  assert.equal(parts.reduce((s, p) => s + p.amount, 0), 201);
});

test('emergency item follows the month and the target', () => {
  assert.equal(describeItem({ kind: 'emergency' }, '2030-01', data()).amount, 0);
  assert.equal(describeItem({ kind: 'emergency' }, '2030-02', data()).amount, 100);
  assert.equal(describeItem({ kind: 'emergency' }, '2030-05', data(120)).amount, 180);
  assert.equal(describeItem({ kind: 'emergency' }, '2030-05', data(300)).amount, 0);
});

test('investment item splits by ratio when the period says so', () => {
  const info = describeItem({ kind: 'invest' }, '2030-05', data());
  assert.deepEqual(info.parts.map((p) => p.amount), [100, 100]);
});

test('emergency check does not claim success without a target', () => {
  const info = describeItem({ kind: 'emergencyCheck' }, '2030-05', { ...data(), emergencyFund: { balance: 0, target: 0 } });
  assert.notEqual(info.status, 'ok');
});

test('streak counts consecutive complete months up to now', () => {
  const months = {
    '2030-01': { done: ['a', 'b'], total: 2 },
    '2030-02': { done: ['a'], total: 2 },
    '2030-03': { done: ['a', 'b'], total: 2 },
    '2030-04': { done: ['a', 'b'], total: 2 },
  };
  assert.equal(streak(months, '2030-04'), 2);
  assert.equal(streak(months, '2030-05'), 2); // bulan berjalan belum tuntas tidak memutus streak
  assert.equal(streak(months, '2030-06'), 0);
});
