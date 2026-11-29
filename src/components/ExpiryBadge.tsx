import { daysUntil, formatUk } from '../lib/dates';
import type { Item } from '../lib/types';

export default function ExpiryBadge({ item, today = new Date() }: { item: Item; today?: Date }) {
  if (!item.expiry_date || item.expiry_kind === 'none') return null;
  const d = daysUntil(item.expiry_date, today);
  const tone = d <= 0 ? 'red' : d <= 3 ? 'amber' : 'grey';
  const prefix = item.expiry_kind === 'use_by' ? 'Use by' : 'Best before';
  const label = d < 0 ? `Expired ${formatUk(item.expiry_date)}` : d === 0 ? `${prefix} today` : d === 1 ? `${prefix} tomorrow` : `${prefix} ${formatUk(item.expiry_date)}`;
  return <span className={`badge ${tone}`}>{label}</span>;
}
