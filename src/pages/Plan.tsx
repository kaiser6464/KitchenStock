import { useCallback, useEffect, useState } from 'react';
import LoadError from '../components/LoadError';
import { useToday } from '../lib/dates';
import MealPlanWeek from '../components/MealPlanWeek';
import { currentMealPlan } from '../lib/stock';
import type { MealPlan } from '../lib/types';

export default function Plan(props: { today?: Date }) {
  const today = useToday(props.today);
  const [plan, setPlan] = useState<MealPlan | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    currentMealPlan(today).then(setPlan, (e: Error) => setError(e.message));
  }, [today]);
  useEffect(() => { load(); }, [load]);
  if (error) return <LoadError error={error} onRetry={load} />;
  if (plan === undefined) return <p className="muted">Loading…</p>;
  if (plan === null) return (<section><h1>Meal plan</h1><p className="muted">No plan yet — ask Claude to plan this week.</p></section>);
  return (
    <section className="stack">
      <h1>Meal plan</h1>
      {plan.notes && <p className="muted">{plan.notes}</p>}
      <MealPlanWeek plan={plan} today={today} />
      {plan.shopping_list.length > 0 && (
        <div className="card">
          <h2>Shopping list</h2>
          <ul className="shopping">{plan.shopping_list.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
