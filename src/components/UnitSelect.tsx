import { UNITS } from '../lib/units';

export default function UnitSelect({ value, onChange, label = 'Unit', id }: { value: string; onChange(u: string): void; label?: string; id?: string }) {
  return (
    <select id={id} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <optgroup label="Count">{UNITS.count.map((u) => <option key={u} value={u}>{u}</option>)}</optgroup>
      <optgroup label="Weight / volume">{UNITS.measured.map((u) => <option key={u} value={u}>{u}</option>)}</optgroup>
    </select>
  );
}
