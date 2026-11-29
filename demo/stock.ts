// Sample data for screenshots only (never shipped).
import type { Item, Location, MealPlan } from '../src/lib/types';
const L = (id: string, name: string, kind: Location['kind'], slug: string, n: number): Location => ({ id, name, kind, slug, sort_order: n, last_stocktake_at: n < 3 ? '2026-11-29T10:00:00Z' : null });
const spaces = [L('f', 'Fridge', 'fridge', 'fridge', 1), L('s', 'Fridge – Salad Drawer', 'fridge', 'fridge-salad-drawer', 2), L('ft', 'Freezer Top Drawer', 'freezer', 'freezer-top-drawer', 3), L('fb', 'Freezer Bottom Drawer', 'freezer', 'freezer-bottom-drawer', 4), L('sp', 'Spice Cupboard', 'cupboard', 'spice-cupboard', 5), L('sw', 'Sweet Cupboard', 'cupboard', 'sweet-cupboard', 6), L('c', 'Crisps Cupboard', 'cupboard', 'crisps-cupboard', 7), L('t', 'Tin Cupboard', 'cupboard', 'tin-cupboard', 8), L('b', 'Bread Bin', 'other', 'bread-bin', 9)];
let n = 0;
const I = (name: string, loc: string | null, quantity: number, unit: string, expiry_date: string | null, expiry_kind: Item['expiry_kind'] = 'use_by', extra: Partial<Item> = {}): Item => ({ id: `i${n++}`, name, location_id: loc, quantity, unit, expiry_date, expiry_kind, image_url: null, source: 'ocado', ocado_order_ref: null, barcode: null, needs_identify: false, status: 'in_stock', created_at: '', updated_at: '', ...extra });
const items = [
  I('Double Cream', 'f', 600, 'ml', '2026-11-30'), I('Smoked Streaky Bacon', 'f', 1, 'pack', '2026-12-01'), I('Crème Fraîche', 'f', 300, 'ml', '2026-12-04'),
  I('Paneer', 'f', 200, 'g', '2027-04-02', 'best_before'), I('Salted Butter', 'f', 500, 'g', '2027-03-27', 'best_before'),
  I('Little Gem Lettuce', 's', 2, 'item', '2026-11-29'), I('Red Delicious Apples', 's', 4, 'item', '2026-12-05'),
  I('Beef Biltong 25g', 'c', 4, 'pack', '2028-01-08', 'best_before'), I('Pork Crackling 40g', 'c', 5, 'pack', '2027-05-09', 'best_before'),
  I('Baked Beans', 't', 2, 'tin', '2028-09-30', 'best_before'), I('Oven Chips', 'ft', 1.7, 'kg', '2028-02-28', 'best_before'),
  I('Quorn Mince', null, 500, 'g', '2028-04-30', 'best_before'), I('Frozen Sliced Peppers', null, 750, 'g', '2028-04-30', 'best_before'),
  I('Unidentified item', 'sw', 1, 'item', null, 'none', { needs_identify: true }),
];
const plan: MealPlan = { id: 'p', week_start: '2026-11-23', notes: null, created_at: '', updated_at: '', shopping_list: ['Eggs ×12', 'Chicken thighs 1kg', 'Spinach 200g'],
  days: {
    '2026-11-29': { phil: { title: 'Bacon & eggs, crackling snack', uses: ['Smoked Streaky Bacon', 'Pork Crackling 40g'] }, bethany: { title: 'Paneer butter curry', uses: ['Paneer', 'Double Cream'] } },
    '2026-11-30': { phil: { title: 'Mince burgers, butter', uses: ['Salted Butter'] }, bethany: { title: 'Quorn chilli & rice', uses: ['Quorn Mince', 'Frozen Sliced Peppers'] } },
    '2026-12-01': { phil: { title: 'Steak & creamy sauce', uses: ['Double Cream'] }, bethany: { title: 'Lettuce wraps, crème fraîche dip', uses: ['Little Gem Lettuce', 'Crème Fraîche'] } },
  } };
const wait = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 20));
export const listLocations = () => wait(spaces);
export const listItems = (f: { locationId?: string | null } = {}) => wait(items.filter((i) => f.locationId === undefined || i.location_id === f.locationId));
export const currentMealPlan = () => wait(plan);
export const getItem = (id: string) => wait(items.find((i) => i.id === id) ?? null);
const noop = async () => items[0];
export const createItem = noop, saveItem = noop, setQuantity = noop, useAmount = noop, useOne = noop, markFinished = noop, markBinned = noop, moveItem = noop;
export const saveLocation = async () => spaces[0], deleteLocation = async () => {}, reorderLocations = async () => {}, markStocktaken = async () => {}, setItemPhoto = async () => {};
