import type { Item, Location } from '../lib/types';
export const loc = (p: Partial<Location>): Location => ({
  id: 'l1', name: 'Fridge', kind: 'fridge', slug: 'fridge', sort_order: 1, last_stocktake_at: null, ...p,
});
export const item = (p: Partial<Item>): Item => ({
  id: 'i1', name: 'Milk', location_id: 'l1', quantity: 1, unit: 'item', expiry_date: null,
  expiry_kind: 'none', image_url: null, source: 'manual', ocado_order_ref: null,
  barcode: null, needs_identify: false, status: 'in_stock', created_at: '', updated_at: '', ...p,
});
