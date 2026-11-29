export const identifyPhoto = async () => ({ ok: false, reason: 'unsure' });
export const identifyReceipt = async () => ({ ok: true, items: [
  { name: 'Semi Skimmed Milk 4 Pints', quantity: 1, unit: 'bottle', expiry_date: null, expiry_kind: 'none', is_food: true, space: 'Fridge' },
  { name: 'Chicken Breast Fillets', quantity: 600, unit: 'g', expiry_date: '2026-12-03', expiry_kind: 'use_by', is_food: true, space: 'Fridge' },
  { name: 'Chopped Tomatoes', quantity: 4, unit: 'tin', expiry_date: null, expiry_kind: 'none', is_food: true, space: 'Tin Cupboard' },
  { name: 'Bag for life', quantity: 1, unit: 'item', expiry_date: null, expiry_kind: 'none', is_food: false, space: null },
] });
export const identifyShelf = async () => ({ ok: false, reason: 'offline' });
