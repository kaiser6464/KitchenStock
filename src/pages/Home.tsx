import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ItemPhoto from '../components/ItemPhoto';
import ItemRow from '../components/ItemRow';
import LoadError from '../components/LoadError';
import MealPlanWeek from '../components/MealPlanWeek';
import { expiryRank, isUseSoon, useToday } from '../lib/dates';
import { currentMealPlan, listItems, listLocations, moveItem } from '../lib/stock';
import type { Item, Location, MealPlan } from '../lib/types';

export default function Home(props: { today?: Date }) {
  const today = useToday(props.today);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [spaces, setSpaces] = useState<Location[]>([]);
  const [plan, setPlan] = useState<MealPlan | null | undefined>(undefined);

  const load = useCallback(async () => {
    try {
      const [its, ls, p] = await Promise.all([listItems(), listLocations(), currentMealPlan(today)]);
      setItems(its); setSpaces(ls); setPlan(p); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, [today]);
  useEffect(() => { load(); }, [load]);

  const toIdentify = items.filter((i) => i.needs_identify);
  const putAway = items.filter((i) => i.location_id === null && !i.needs_identify);
  const soon = items.filter((i) => isUseSoon(i, today)).sort(expiryRank);
  const spaceName = (id: string | null) => spaces.find((s) => s.id === id)?.name ?? 'To put away';

  if (error) return <LoadError error={error} onRetry={load} />;
  return (
    <section className="stack">
      <h1>Kitchen</h1>

      {toIdentify.length > 0 && (
        <div className="card">
          <h2>To identify ({toIdentify.length})</h2>
          <ul className="items">
            {toIdentify.map((i) => (
              <li key={i.id} className="item-row">
                <Link to={`/item/${i.id}`} className="item-main"><ItemPhoto src={i.image_url} size={56} /><div className="item-name">Tap to name it</div></Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {putAway.length > 0 && (
        <div className="card">
          <h2>To put away ({putAway.length})</h2>
          <ul className="items">
            {putAway.map((i) => (
              <li key={i.id} className="item-row">
                <div className="item-main"><ItemPhoto src={i.image_url} category={i.category} /><div className="item-name">{i.name}</div></div>
                <select aria-label={`Put ${i.name} in`} defaultValue="" onChange={async (e) => { await moveItem(i, e.target.value); load(); }}>
                  <option value="" disabled>Put in…</option>
                  {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <h2>Use soon</h2>
        {soon.length === 0 ? <p className="muted">Nothing going off in the next 3 days.</p> : (
          <ul className="items">
            {soon.map((i) => <ItemRow key={i.id} item={i} onChange={load} extra={<span className="muted small">{spaceName(i.location_id)}</span>} />)}
          </ul>
        )}
      </div>

      <div className="card">
        <div className="page-head"><h2>Meals</h2><Link to="/plan">Full week</Link></div>
        {plan === undefined ? <p className="muted">Loading…</p> : plan === null ? (
          <p className="muted">No plan yet — ask Claude to plan this week.</p>
        ) : <MealPlanWeek plan={plan} today={today} compact />}
      </div>

      <div className="card">
        <h2>Spaces</h2>
        <div className="space-grid">
          {spaces.map((s) => <Link key={s.id} to={`/c/${s.slug}`} className="space-tile">{s.name}</Link>)}
        </div>
        <div className="row">
          <Link className="button" to="/stocktake">Start stock take</Link>
          <Link className="button primary" to="/item/new">+ Add item</Link>
        </div>
      </div>
    </section>
  );
}
