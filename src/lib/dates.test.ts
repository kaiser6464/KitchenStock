import { slugify, isUseSoon, expiryRank, formatUk, weekStart, daysUntil, addDays } from './dates';
import type { Item } from './types';

const item = (p: Partial<Item>): Item => ({
  id: 'x', name: 'x', location_id: null, quantity: 1, unit: 'item', expiry_date: null,
  expiry_kind: 'none', image_url: null, source: 'manual', ocado_order_ref: null, barcode: null, needs_identify: false,
  status: 'in_stock', created_at: '', updated_at: '', ...p,
});
const today = new Date('2026-11-29T10:00:00');

test('slugify makes NFC-safe slugs', () => {
  expect(slugify('Fridge – Salad Drawer')).toBe('fridge-salad-drawer');
  expect(slugify('  Bread Bin! ')).toBe('bread-bin');
});

test('isUseSoon covers past, today and the next 3 days only', () => {
  expect(isUseSoon(item({ expiry_date: '2026-12-02' }), today)).toBe(true);
  expect(isUseSoon(item({ expiry_date: '2026-12-03' }), today)).toBe(false);
  expect(isUseSoon(item({ expiry_date: '2026-11-25' }), today)).toBe(true);
  expect(isUseSoon(item({ expiry_date: null }), today)).toBe(false);
  expect(isUseSoon(item({ expiry_date: '2026-11-30', status: 'finished' }), today)).toBe(false);
});

test('expiryRank: soonest first, use_by before best_before on the same day, no date last', () => {
  const list = [
    item({ id: 'bb', expiry_date: '2026-12-01', expiry_kind: 'best_before' }),
    item({ id: 'none', expiry_date: null }),
    item({ id: 'ub', expiry_date: '2026-12-01', expiry_kind: 'use_by' }),
    item({ id: 'early', expiry_date: '2026-11-30', expiry_kind: 'best_before' }),
  ];
  expect(list.sort(expiryRank).map((i) => i.id)).toEqual(['early', 'ub', 'bb', 'none']);
});

test('formatUk, weekStart, daysUntil, addDays', () => {
  expect(formatUk('2026-12-06')).toBe('Sun 6 Dec');
  expect(weekStart(today)).toBe('2026-11-23');
  expect(weekStart(new Date('2026-11-30T09:00:00'))).toBe('2026-11-30');
  expect(daysUntil('2026-11-29', today)).toBe(0);
  expect(daysUntil('2026-12-01', today)).toBe(2);
  expect(addDays(today, 7)).toBe('2026-12-06');
});
