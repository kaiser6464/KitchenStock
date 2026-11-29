import { useEffect, useState } from 'react';
import type { Item } from './types';

const DAY = 86_400_000;

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseIso(d: string): Date {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(y, m - 1, day);
}

export function toIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function daysUntil(expiry: string, today: Date): number {
  return Math.round((parseIso(expiry).getTime() - startOfDay(today).getTime()) / DAY);
}

export function addDays(from: Date, n: number): string {
  const d = startOfDay(from);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

export function addMonths(from: Date, n: number): string {
  const d = startOfDay(from);
  d.setMonth(d.getMonth() + n);
  return toIso(d);
}

export const USE_SOON_DAYS = 3;

export function isUseSoon(item: Item, today: Date): boolean {
  if (item.status !== 'in_stock' || !item.expiry_date) return false;
  return daysUntil(item.expiry_date, today) <= USE_SOON_DAYS;
}

const kindRank = { use_by: 0, best_before: 1, none: 2 } as const;

export function expiryRank(a: Item, b: Item): number {
  if (!a.expiry_date && !b.expiry_date) return a.name.localeCompare(b.name);
  if (!a.expiry_date) return 1;
  if (!b.expiry_date) return -1;
  if (a.expiry_date !== b.expiry_date) return a.expiry_date < b.expiry_date ? -1 : 1;
  return kindRank[a.expiry_kind] - kindRank[b.expiry_kind];
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatUk(date: string): string {
  const d = parseIso(date);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function weekStart(d: Date): string {
  const s = startOfDay(d);
  const offset = (s.getDay() + 6) % 7; // Monday = 0
  s.setDate(s.getDate() - offset);
  return toIso(s);
}

// A timestamp (e.g. last_stocktake_at) shown as the UK local calendar day.
export function formatUkLocal(timestamp: string): string {
  return formatUk(toIso(new Date(timestamp)));
}

// "Today" that moves on when the app is reopened on a new day. A fixed date (tests) stays fixed.
export function useToday(fixed?: Date): Date {
  const [today, setToday] = useState<Date>(() => fixed ?? new Date());
  useEffect(() => {
    if (fixed) return;
    const check = () => {
      const now = new Date();
      setToday((t) => (toIso(t) === toIso(now) ? t : now));
    };
    document.addEventListener('visibilitychange', check);
    const timer = window.setInterval(check, 60_000);
    return () => { document.removeEventListener('visibilitychange', check); window.clearInterval(timer); };
  }, [fixed]);
  return fixed ?? today;
}
