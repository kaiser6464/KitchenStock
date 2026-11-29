export * from '../src/lib/shopping.ts';
const b = 'bethanyparker1706@gmail.com', p = 'philparker32@gmail.com';
const items = [
  { id: '1', name: 'Garlic', checked: false, quantity: 1, unit: null, section: 'food', added_by: b, created_at: '', checked_at: null },
  { id: '2', name: 'Semi skimmed milk', checked: false, quantity: 2, unit: 'bottle', section: 'food', added_by: p, created_at: '', checked_at: null },
  { id: '3', name: 'Chicken thighs', checked: false, quantity: 1, unit: 'kg', section: 'food', added_by: p, created_at: '', checked_at: null },
  { id: '4', name: 'Toilet roll', checked: false, quantity: 1, unit: 'pack', section: 'household', added_by: b, created_at: '', checked_at: null },
  { id: '5', name: 'Dishwasher tablets', checked: false, quantity: 1, unit: null, section: 'household', added_by: b, created_at: '', checked_at: null },
  { id: '6', name: 'Bananas', checked: true, quantity: 6, unit: 'item', section: 'food', added_by: p, created_at: '', checked_at: null },
];
export const listShopping = async () => items;
export const addShopping = async () => {};
export const updateShopping = async () => {};
export const deleteShopping = async () => {};
export const setChecked = async () => {};
export const clearChecked = async () => {};
export const subscribeShopping = () => () => {};
