import { supabase } from './supabase';

export interface ShoppingItem { id: string; name: string; checked: boolean; added_by: string | null; created_at: string; checked_at: string | null }

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function listShopping(): Promise<ShoppingItem[]> {
  return check(await supabase.from('shopping_items').select('*').order('created_at')) ?? [];
}

export async function addShopping(names: string[]): Promise<void> {
  const rows = names.map((n) => n.trim()).filter(Boolean);
  if (!rows.length) return;
  const { data: u } = await supabase.auth.getUser();
  check(await supabase.from('shopping_items').insert(rows.map((name) => ({ name, added_by: u.user?.email ?? null }))));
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
