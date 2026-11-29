import { supabase } from './supabase';
import type { FavouriteMeal, Meal, MealDay, MealPlan, MealSlot, Person, PersonDay } from './types';

export const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snacks'];
export const SLOT_LABEL: Record<MealSlot, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' };
export const PEOPLE: { key: Person; name: string }[] = [{ key: 'phil', name: 'Phil' }, { key: 'bethany', name: 'Bethany' }];

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const isMeal = (x: any): x is Meal => !!x && typeof x === 'object' && typeof x.title === 'string';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizePerson(x: any): PersonDay {
  if (!x || typeof x !== 'object') return {};
  if (isMeal(x)) return { dinner: x }; // older plans had one meal per person
  const out: PersonDay = {};
  for (const s of SLOTS) if (isMeal(x[s])) out[s] = x[s];
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizeDay(raw: any): MealDay {
  return { note: typeof raw?.note === 'string' ? raw.note : undefined, phil: normalizePerson(raw?.phil), bethany: normalizePerson(raw?.bethany) };
}

export function dayKcal(p: PersonDay): number | null {
  const ks = SLOTS.map((s) => p[s]?.kcal).filter((k): k is number => typeof k === 'number');
  return ks.length ? ks.reduce((a, b) => a + b, 0) : null;
}

export async function getPlan(weekStart: string): Promise<MealPlan | null> {
  return check(await supabase.from('meal_plans').select('*').eq('week_start', weekStart).maybeSingle());
}

/** Sets (or clears, with null) one meal. Done in the database so two phones editing at once don't overwrite each other. */
export async function setMeal(weekStart: string, date: string, who: Person, slot: MealSlot, meal: Meal | null): Promise<MealPlan> {
  return check(await supabase.rpc('set_meal', { p_week: weekStart, p_date: date, p_who: who, p_slot: slot, p_meal: meal }));
}

export async function listFavourites(): Promise<FavouriteMeal[]> {
  return check(await supabase.from('favourite_meals').select('*').order('title')) ?? [];
}

export async function addFavourite(meal: Meal, slot: MealSlot, who: Person): Promise<FavouriteMeal> {
  const { data: u } = await supabase.auth.getUser();
  return check(await supabase.from('favourite_meals')
    .upsert({ title: meal.title, notes: meal.notes ?? null, kcal: meal.kcal ?? null, slot, who, created_by: u.user?.email ?? null }, { onConflict: 'id' })
    .select().single());
}

export async function removeFavourite(id: string): Promise<void> {
  check(await supabase.from('favourite_meals').delete().eq('id', id));
}
