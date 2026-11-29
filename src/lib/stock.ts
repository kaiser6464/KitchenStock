import { supabase } from './supabase';
import { expiryRank, slugify, weekStart } from './dates';
import type { EventAction, Item, ItemStatus, Location, MealPlan } from './types';

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

async function currentEmail(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.email?.toLowerCase() ?? null;
}

async function logEvent(itemId: string, action: EventAction, amount: number | null = null) {
  check(
    await supabase
      .from('item_events')
      .insert({ item_id: itemId, action, amount, by_email: await currentEmail() }),
  );
}

async function updateItem(item: Item, patch: Partial<Item>, action: EventAction, amount: number | null = null): Promise<Item> {
  const data = check(await supabase.from('items').update(patch).eq('id', item.id).select().single());
  await logEvent(item.id, action, amount);
  return { ...item, ...(data as unknown as object), ...patch } as Item;
}

// Locations
export async function listLocations(): Promise<Location[]> {
  return check(await supabase.from('locations').select('*').order('sort_order')) ?? [];
}

export async function saveLocation(l: Partial<Location> & { name: string }): Promise<Location> {
  // Slugs are fixed at creation so NFC stickers keep working after a rename.
  if (l.id) return check(await supabase.from('locations').update(l).eq('id', l.id).select().single());
  const slug = l.slug ?? (slugify(l.name) || `space-${Date.now()}`);
  return check(await supabase.from('locations').insert({ ...l, slug }).select().single());
}

export async function deleteLocation(id: string): Promise<void> {
  check(await supabase.from('locations').delete().eq('id', id));
}

export async function reorderLocations(ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i++) {
    check(await supabase.from('locations').update({ sort_order: i + 1 }).eq('id', ids[i]));
  }
}

export async function markStocktaken(locationId: string): Promise<void> {
  check(await supabase.from('locations').update({ last_stocktake_at: new Date().toISOString() }).eq('id', locationId));
}

// Items
export async function listItems(filter: { locationId?: string | null; status?: ItemStatus } = {}): Promise<Item[]> {
  let q = supabase.from('items').select('*').eq('status', filter.status ?? 'in_stock');
  if (filter.locationId === null) q = q.is('location_id', null);
  else if (filter.locationId) q = q.eq('location_id', filter.locationId);
  const rows = (check(await q) ?? []) as Item[];
  return [...rows].sort(expiryRank);
}

export async function getItem(id: string): Promise<Item | null> {
  return check(await supabase.from('items').select('*').eq('id', id).maybeSingle());
}

export async function saveItem(i: Partial<Item> & { name: string }): Promise<Item> {
  if (i.id) {
    const { id, ...patch } = i;
    const data = check(await supabase.from('items').update(patch).eq('id', id).select().single()) as Item;
    await logEvent(id, 'edited');
    return data;
  }
  const data = check(await supabase.from('items').insert({ source: 'manual', ...i }).select().single()) as Item;
  await logEvent(data.id, 'added', i.quantity ?? 1);
  return data;
}

// Insert with a client-chosen id, so a retry after a failed photo upload never makes a duplicate.
export async function createItem(i: Partial<Item> & { id: string; name: string }): Promise<Item> {
  const data = check(await supabase.from('items').upsert({ source: 'manual', ...i }, { onConflict: 'id', ignoreDuplicates: true }).select().maybeSingle()) as Item | null;
  if (data) await logEvent(i.id, 'added', i.quantity ?? 1);
  return data ?? ({ ...i } as Item);
}

export async function setQuantity(item: Item, qty: number): Promise<Item> {
  const q = Math.max(0, qty);
  if (q === 0) return updateItem(item, { quantity: 0, status: 'finished' }, 'finished');
  return updateItem(item, { quantity: q }, 'edited', q);
}

// Subtracts in the database so two people tapping at once never lose a tap.
export async function useAmount(item: Item, amount: number): Promise<Item> {
  const data = check(await supabase.rpc('use_amount', { p_item: item.id, p_amount: amount })) as Item;
  return { ...item, ...data };
}

export const useOne = (item: Item) => useAmount(item, 1);

export async function setItemPhoto(id: string, imageUrl: string | null): Promise<void> {
  check(await supabase.from('items').update({ image_url: imageUrl }).eq('id', id));
}

export const markFinished = (item: Item) => updateItem(item, { status: 'finished' }, 'finished');
export const markBinned = (item: Item) => updateItem(item, { status: 'binned' }, 'binned');
export const moveItem = (item: Item, locationId: string | null) => updateItem(item, { location_id: locationId }, 'moved');

// Meal plans
export async function currentMealPlan(today: Date = new Date()): Promise<MealPlan | null> {
  return check(await supabase.from('meal_plans').select('*').eq('week_start', weekStart(today)).maybeSingle());
}
