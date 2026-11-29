import { addDays, formatUk, toIso } from '../lib/dates';
import type { Meal, MealPlan } from '../lib/types';

function MealCell({ who, meal }: { who: string; meal?: Meal }) {
  return (
    <div className="meal">
      <div className="who">{who}</div>
      {meal ? (
        <>
          <div className="meal-title">{meal.title}</div>
          {meal.notes && <div className="muted small">{meal.notes}</div>}
          {meal.uses && meal.uses.length > 0 && (
            <div className="chips">{meal.uses.map((u) => <span key={u} className="chip">{u}</span>)}</div>
          )}
        </>
      ) : <div className="muted">—</div>}
    </div>
  );
}

export default function MealPlanWeek({ plan, today, compact }: { plan: MealPlan; today: Date; compact?: boolean }) {
  const start = new Date(plan.week_start + 'T00:00:00');
  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const todayIso = toIso(today);
  const upcoming = dates.filter((d) => d >= todayIso);
  const shown = compact ? upcoming.slice(0, 3) : upcoming.length ? upcoming : dates;
  return (
    <div className="week">
      {shown.map((d) => {
        const day = plan.days[d] ?? {};
        return (
          <div key={d} className={`day ${d === todayIso ? 'today' : ''}`}>
            <div className="day-name">{formatUk(d)}</div>
            <div className="meals">
              <MealCell who="Phil" meal={day.phil} />
              <MealCell who="Bethany" meal={day.bethany} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
