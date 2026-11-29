export const UNITS = {
  count: ['item', 'pack', 'tin', 'jar', 'bottle', 'bag', 'box', 'slice', 'portion'],
  measured: ['g', 'kg', 'ml', 'l'],
} as const;
export type Unit = (typeof UNITS.count)[number] | (typeof UNITS.measured)[number];

export const isCountUnit = (u: string) => (UNITS.count as readonly string[]).includes(u);

const PLURAL: Record<string, string> = { box: 'boxes', portion: 'portions' };
const plural = (u: string, n: number) => (n === 1 ? u : PLURAL[u] ?? `${u}s`);

function tidy(n: number): string {
  return String(Math.round(n * 100) / 100);
}

export function formatQty(q: number, unit: string): string {
  if (isCountUnit(unit)) return unit === 'item' ? `×${tidy(q)}` : `×${tidy(q)} ${plural(unit, q)}`;
  return `${tidy(q)} ${unit}`;
}

// How many of `unit` one of `typed` is, for the paired units.
const FACTOR: Record<string, Record<string, number>> = {
  g: { g: 1, kg: 1000 }, kg: { kg: 1, g: 0.001 },
  ml: { ml: 1, l: 1000 }, l: { l: 1, ml: 0.001 },
};

export function parseAmount(text: string, unit: string): number | null {
  const m = text.trim().toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*([a-z]*)$/);
  if (!m) return null;
  const n = Number(m[1].replace(',', '.'));
  if (!(n > 0)) return null;
  const typed = m[2];
  if (!typed || typed === unit) return n;
  const f = FACTOR[unit]?.[typed];
  if (f === undefined) return null;
  return Math.round(n * f * 1e6) / 1e6;
}

export function fractionOf(q: number, unit: string, f: number): number {
  const raw = q * f;
  const step = unit === 'g' || unit === 'ml' ? 1 : 0.001;
  const rounded = Math.round(raw / step) * step;
  return Math.min(q, Math.max(step, Math.round(rounded * 1000) / 1000));
}

export function amountHint(unit: string): string {
  if (unit === 'g' || unit === 'kg') return 'e.g. 150 g or 0.2 kg';
  if (unit === 'ml' || unit === 'l') return 'e.g. 150 ml or 0.5 l';
  return 'e.g. 1';
}
