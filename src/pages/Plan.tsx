import { useCallback, useEffect, useState } from 'react';
import Icon from '../components/Icon';
import CookView from '../components/CookView';
import LoadError from '../components/LoadError';
import MealEditor from '../components/MealEditor';
import { addDays, formatUk, toIso, useToday, weekStart } from '../lib/dates';
import { dayKcal, getPlan, normalizeDay, PEOPLE, setMeal, SLOT_LABEL, SLOTS } from '../lib/meals';
import type { Meal, MealPlan, MealSlot, Person } from '../lib/types';

type Editing = { date: string; who: Person; slot: MealSlot; meal: Meal | null };

export default function Plan(props: { today?: Date }) {
  const today = useToday(props.today);
  const [week, setWeek] = useState(() => weekStart(today));
  const dates = Array.from({ length: 7 }, (_, i) => addDays(new Date(week + 'T00:00:00'), i));
  const [sel, setSel] = useState(() => (dates.includes(toIso(today)) ? toIso(today) : dates[0]));
  const [plan, setPlan] = useState<MealPlan | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [cooking, setCooking] = useState<(Editing & { meal: Meal }) | null>(null);

  const load = useCallback(() => {
    setError(null);
    getPlan(week).then(setPlan, (e: Error) => setError(e.message));
  }, [week]);
  useEffect(() => { load(); }, [load]);

  function goWeek(delta: number) {
    const w = addDays(new Date(week + 'T00:00:00'), delta * 7);
    setWeek(w); setPlan(undefined);
    const ds = Array.from({ length: 7 }, (_, i) => addDays(new Date(w + 'T00:00:00'), i));
    setSel(ds.includes(toIso(today)) ? toIso(today) : ds[0]);
  }

  if (error) return <LoadError error={error} onRetry={load} />;
  const day = normalizeDay((plan?.days ?? {})[sel]);
  const thisWeek = week === weekStart(today);

  return (
    <section className="stack">
      <div className="page-head">
        <h1>Meal plan</h1>
        <div className="row">
          <button className="icon-btn" aria-label="Previous week" onClick={() => goWeek(-1)}><Icon name="chevron_left" /></button>
          <span className="small">{thisWeek ? 'This week' : `w/c ${formatUk(week)}`}</span>
          <button className="icon-btn" aria-label="Next week" onClick={() => goWeek(1)}><Icon name="chevron_right" /></button>
        </div>
      </div>
      <div className="day-tabs" role="tablist" aria-label="Choose a day">
        {dates.map((d) => {
          const [dow, n] = formatUk(d).split(' ');
          return (
            <button key={d} role="tab" aria-selected={d === sel} className={`day-tab${d === toIso(today) ? ' is-today' : ''}`} onClick={() => setSel(d)}>
              <span>{dow}</span><b>{n}</b>
            </button>
          );
        })}
      </div>

      {plan === undefined ? <p className="muted">Loading…</p> : (
        <>
          {day.note && <p className="notice">{day.note}</p>}
          {PEOPLE.map(({ key, name }) => {
            const p = day[key];
            const kcal = dayKcal(p);
            return (
              <section key={key} className="card person-day" aria-label={name}>
                <div className="page-head"><h2>{name}</h2>{kcal != null && <span className="muted small">≈{kcal.toLocaleString('en-GB')} kcal</span>}</div>
                <ul className="slots">
                  {SLOTS.map((s) => {
                    const m = p[s];
                    return (
                      <li key={s} className="slot">
                        <span className="slot-label">{SLOT_LABEL[s]}</span>
                        {m ? (
                          <button className="slot-meal" aria-label={m.title} onClick={() => setCooking({ date: sel, who: key, slot: s, meal: m })}>
                            <span className="meal-title">{m.title}</span>
                            {(m.kcal != null || m.notes) && <span className="muted small">{[m.kcal != null ? `${m.kcal} kcal` : '', m.notes?.split('\n')[0] ?? ''].filter(Boolean).join(' · ')}</span>}
                          </button>
                        ) : (
                          <button className="slot-add" aria-label={`Add ${SLOT_LABEL[s].toLowerCase()} for ${name}`} onClick={() => setEditing({ date: sel, who: key, slot: s, meal: null })}>
                            <Icon name="add" /> Add
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          {plan?.notes && <p className="muted small">{plan.notes}</p>}
        </>
      )}

      {cooking && (
        <CookView
          meal={cooking.meal}
          heading={`${SLOT_LABEL[cooking.slot]} · ${PEOPLE.find((p) => p.key === cooking.who)!.name} · ${formatUk(cooking.date)}`}
          onEdit={() => { setEditing(cooking); setCooking(null); }}
          onClose={() => setCooking(null)}
        />
      )}

      {editing && (
        <MealEditor
          slot={editing.slot} who={editing.who} whoName={PEOPLE.find((p) => p.key === editing.who)!.name}
          dayLabel={formatUk(editing.date)} meal={editing.meal}
          onSave={async (meal) => { setPlan(await setMeal(week, editing.date, editing.who, editing.slot, meal)); setEditing(null); }}
          onClear={async () => { setPlan(await setMeal(week, editing.date, editing.who, editing.slot, null)); setEditing(null); }}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
