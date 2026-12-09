export interface FoundTime {
  /** Timer length: the lower end of a range. */
  seconds: number;
  /** As written, tidied: "20–25 min", "6–7 min a side". */
  label: string;
  /** "N min a side": time one side, then offer to turn over. */
  perSide: boolean;
}

const UNIT: Record<string, { s: number; label: string }> = {
  sec: { s: 1, label: 'sec' }, secs: { s: 1, label: 'sec' }, second: { s: 1, label: 'sec' }, seconds: { s: 1, label: 'sec' },
  min: { s: 60, label: 'min' }, mins: { s: 60, label: 'min' }, minute: { s: 60, label: 'min' }, minutes: { s: 60, label: 'min' },
  hr: { s: 3600, label: 'hr' }, hrs: { s: 3600, label: 'hr' }, hour: { s: 3600, label: 'hr' }, hours: { s: 3600, label: 'hr' },
};
const TIME = /(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?\s*(secs?|seconds?|mins?|minutes?|hrs?|hours?)\b(\s+(?:a|each|per)\s+side)?/gi;

/** Finds the cooking times written in a recipe step. */
export function findTimes(text: string): FoundTime[] {
  const out: FoundTime[] = [];
  for (const m of text.matchAll(TIME)) {
    const u = UNIT[m[3].toLowerCase()];
    const lo = Number(m[1]);
    if (!u || !(lo > 0)) continue;
    const perSide = !!m[4];
    out.push({
      seconds: Math.round(lo * u.s),
      label: `${m[1]}${m[2] ? `–${m[2]}` : ''} ${u.label}${perSide ? ' a side' : ''}`,
      perSide,
    });
  }
  return out;
}

/** 245000 → "4:05"; an hour or more → "1:02:00". Rounds up so it never shows 0:00 early. */
export function formatLeft(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
