import { supabase } from './supabase';

export type Section = 'food' | 'household';
export interface ShoppingItem {
  id: string; name: string; checked: boolean; quantity: number; unit: string | null; section: Section;
  added_by: string | null; created_at: string; checked_at: string | null;
}
export interface NewShoppingItem { name: string; section: Section; quantity?: number; unit?: string | null }

/** One-tap household essentials (Bethany's idea). */
export const ESSENTIALS = [
  'Toilet roll', 'Kitchen roll', 'Bin bags', 'Washing-up liquid', 'Dishwasher tablets', 'Laundry detergent',
  'Fabric softener', 'Hand soap', 'Toothpaste', 'Shampoo', 'Shower gel', 'Deodorant', 'Cleaning spray',
  'Bleach', 'Sponges', 'Cling film', 'Foil', 'Batteries', 'Tissues', 'Light bulbs',
];
const ESSENTIAL_SET = new Set(ESSENTIALS.map((e) => e.toLowerCase()));
export const guessSection = (name: string): Section => (ESSENTIAL_SET.has(name.trim().toLowerCase()) ? 'household' : 'food');

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function listShopping(): Promise<ShoppingItem[]> {
  return check(await supabase.from('shopping_items').select('*').order('created_at')) ?? [];
}

export async function addShopping(items: NewShoppingItem[]): Promise<void> {
  const rows = items.map((i) => ({ ...i, name: i.name.trim() })).filter((i) => i.name);
  if (!rows.length) return;
  const { data: u } = await supabase.auth.getUser();
  check(await supabase.from('shopping_items').insert(rows.map((r) => ({ ...r, added_by: u.user?.email ?? null }))));
}

export async function updateShopping(id: string, patch: Partial<Pick<ShoppingItem, 'name' | 'quantity' | 'unit' | 'section'>>): Promise<void> {
  check(await supabase.from('shopping_items').update(patch).eq('id', id));
}

export async function deleteShopping(id: string): Promise<void> {
  check(await supabase.from('shopping_items').delete().eq('id', id));
}

export async function setChecked(id: string, checked: boolean): Promise<void> {
  check(await supabase.from('shopping_items').update({ checked, checked_at: checked ? new Date().toISOString() : null }).eq('id', id));
}

export async function clearChecked(): Promise<void> {
  check(await supabase.from('shopping_items').delete().eq('checked', true));
}

/** Calls back whenever either phone changes the list. Returns a function that stops listening. */
export function subscribeShopping(onChange: () => void): () => void {
  const channel = supabase
    .channel('shopping-items')
    .on('postgres_changes', { event: '*', schema: 'kitchen', table: 'shopping_items' }, () => onChange())
    .subscribe();
  return () => { supabase.removeChannel(channel); };
}
