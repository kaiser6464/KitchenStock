import { vi, beforeEach } from 'vitest';

const calls: { table: string; op: string; payload?: unknown; filters: unknown[] }[] = [];
function builder(table: string) {
  const rec = { table, op: 'select', payload: undefined as unknown, filters: [] as unknown[] };
  calls.push(rec);
  const b: any = {
    select: () => b,
    insert: (p: unknown) => { rec.op = 'insert'; rec.payload = p; return b; },
    update: (p: unknown) => { rec.op = 'update'; rec.payload = p; return b; },
    upsert: (p: unknown) => { rec.op = 'upsert'; rec.payload = p; return b; },
    delete: () => { rec.op = 'delete'; return b; },
    eq: (...a: unknown[]) => { rec.filters.push(['eq', ...a]); return b; },
    is: (...a: unknown[]) => { rec.filters.push(['is', ...a]); return b; },
    order: () => b,
    single: () => b,
    maybeSingle: () => b,
    then: (res: (v: unknown) => void) => res({ data: rec.op === 'select' ? [] : { ...(rec.payload as object), id: 'i1' }, error: null }),
  };
  return b;
}
vi.mock('./supabase', () => ({
  supabase: {
    from: (t: string) => builder(t),
    auth: { getUser: async () => ({ data: { user: { email: 'philparker32@gmail.com' } } }) },
  },
}));

import { useOne, setQuantity, markBinned, moveItem } from './stock';
import type { Item } from './types';

const base: Item = {
  id: 'i1', name: 'Beans', location_id: 'loc', quantity: 1, unit: 'tin', expiry_date: null,
  expiry_kind: 'none', image_url: null, source: 'manual', ocado_order_ref: null,
  status: 'in_stock', created_at: '', updated_at: '',
};
beforeEach(() => { calls.length = 0; });

const updates = () => calls.filter((c) => c.table === 'items' && c.op === 'update').map((c) => c.payload);
const events = () => calls.filter((c) => c.table === 'item_events').map((c) => c.payload as any);

test('useOne on the last one finishes the item', async () => {
  await useOne({ ...base, quantity: 1 });
  expect(updates()).toEqual([{ quantity: 0, status: 'finished' }]);
  expect(events()[0]).toMatchObject({ item_id: 'i1', action: 'finished', by_email: 'philparker32@gmail.com' });
});

test('useOne with several left just decrements', async () => {
  await useOne({ ...base, quantity: 3 });
  expect(updates()).toEqual([{ quantity: 2 }]);
  expect(events()[0]).toMatchObject({ action: 'used', amount: 1 });
});

test('setQuantity never goes negative and 0 finishes', async () => {
  await setQuantity(base, -2);
  expect(updates()).toEqual([{ quantity: 0, status: 'finished' }]);
});

test('markBinned and moveItem log events', async () => {
  await markBinned(base);
  await moveItem(base, 'loc2');
  expect(updates()).toEqual([{ status: 'binned' }, { location_id: 'loc2' }]);
  expect(events().map((e) => e.action)).toEqual(['binned', 'moved']);
});

import { saveLocation } from './stock';
test('I1: renaming a space keeps its slug so stickers keep working', async () => {
  await saveLocation({ id: 'l1', name: 'Big Fridge' });
  const upd = calls.find((c) => c.table === 'locations' && c.op === 'update');
  expect(upd?.payload).toEqual({ id: 'l1', name: 'Big Fridge' });
});
test('I1: new spaces get a slug', async () => {
  await saveLocation({ name: 'Cereal Cupboard' });
  const ins = calls.find((c) => c.table === 'locations' && c.op === 'insert');
  expect(ins?.payload).toMatchObject({ name: 'Cereal Cupboard', slug: 'cereal-cupboard' });
});
