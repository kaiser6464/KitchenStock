import { Link } from 'react-router-dom';
import { addDays, formatUk, toIso } from '../lib/dates';
import { normalizeDay, PEOPLE } from '../lib/meals';
import type { MealPlan } from '../lib/types';

/** Home screen: the next few days' dinners (and today's note). */
export default function MealPlanWeek({ plan, today }: { plan: MealPlan; today: Date; compact?: boolean }) {
  const start = new Date(plan.week_start + 'T00:00:00');
  const todayIso = toIso(today);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => d >= todayIso).slice(0, 3);
  return (
    <div className="week">
      {dates.map((d) => {
        const day = normalizeDay((plan.days ?? {})[d]);
        return (
          <Link to="/plan" key={d} className={`day ${d === todayIso ? 'today' : ''}`}>
            <div className="day-name">{d === todayIso ? 'Today' : formatUk(d)}</div>
            <div className="meals">
              {PEOPLE.map(({ key, name }) => (
                <div className="meal" key={key}>
                  <div className="who">{name} · dinner</div>
                  <div className="meal-title">{day[key].dinner?.title ?? '—'}</div>
                </div>
              ))}
            </div>
            {d === todayIso && day.note && <p className="muted small" style={{ margin: '8px 0 0' }}>{day.note}</p>}
          </Link>
        );
      })}
    </div>
  );
}
