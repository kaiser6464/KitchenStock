import { useEffect, useState } from 'react';
import { addFavourite, listFavourites, removeFavourite, SLOT_LABEL } from '../lib/meals';
import type { FavouriteMeal, Meal, MealSlot, Person } from '../lib/types';
import Icon from './Icon';

interface Props {
  slot: MealSlot;
  who: Person;
  whoName: string;
  dayLabel: string;
  meal: Meal | null;
  onSave(meal: Meal): Promise<void>;
  onClear(): Promise<void>;
  onClose(): void;
}

export default function MealEditor({ slot, who, whoName, dayLabel, meal, onSave, onClear, onClose }: Props) {
  const [title, setTitle] = useState(meal?.title ?? '');
  const [kcal, setKcal] = useState(meal?.kcal != null ? String(meal.kcal) : '');
  const [notes, setNotes] = useState(meal?.notes ?? '');
  const [favs, setFavs] = useState<FavouriteMeal[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { listFavourites().then(setFavs).catch(() => setFavs([])); }, []);

  const current = (): Meal => {
    const m: Meal = { title: title.trim() };
    if (notes.trim()) m.notes = notes.trim();
    const k = Number(kcal);
    if (kcal.trim() && Number.isFinite(k) && k >= 0) m.kcal = Math.round(k);
    if (meal?.uses?.length && title.trim() === meal.title) m.uses = meal.uses;
    return m;
  };
  const fav = favs?.find((f) => f.title.toLowerCase() === title.trim().toLowerCase() && (f.slot ?? slot) === slot);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  async function toggleFav() {
    if (!title.trim()) return setError('Give the meal a name first');
    await run(async () => {
      if (fav) { await removeFavourite(fav.id); setFavs((fs) => (fs ?? []).filter((f) => f.id !== fav.id)); }
      else { const f = await addFavourite(current(), slot, who); setFavs((fs) => [...(fs ?? []), { ...f, title: title.trim() } as FavouriteMeal]); }
    });
  }
  const shownFavs = (favs ?? []).filter((f) => !f.slot || f.slot === slot || (slot !== 'snacks' && f.slot !== 'snacks'));

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet meal-sheet" role="dialog" aria-label={`${SLOT_LABEL[slot]} · ${whoName}`} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="page-head">
          <div><h2>{SLOT_LABEL[slot]} · {whoName}</h2><p className="muted small">{dayLabel}</p></div>
          <button className={`icon-btn fav-btn${fav ? ' on' : ''}`} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} aria-pressed={!!fav} onClick={toggleFav}>
            <Icon name={fav ? 'star-fill' : 'star'} />
          </button>
        </div>

        {picking ? (
          <div className="stack">
            {shownFavs.length === 0 && <p className="muted small">No favourites yet. Tap the ☆ on any meal to save it.</p>}
            <ul className="fav-list">
              {shownFavs.map((f) => (
                <li key={f.id}>
                  <button className="fav-pick" onClick={() => { setTitle(f.title); setNotes(f.notes ?? ''); setKcal(f.kcal != null ? String(f.kcal) : ''); setPicking(false); }}>
                    <Icon name="star-fill" /><span><strong>{f.title}</strong>{f.notes && <span className="muted small"> · {f.notes.split('\n')[0]}</span>}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button onClick={() => setPicking(false)}>Back</button>
          </div>
        ) : (
          <div className="stack">
            <label>Meal<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Shakshuka" autoFocus={!meal} /></label>
            <label>Calories (optional)<input type="number" inputMode="numeric" min={0} value={kcal} onChange={(e) => setKcal(e.target.value)} /></label>
            <label>Notes or recipe<textarea rows={6} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ingredients, method, time…" /></label>
            {favs && favs.length > 0 && <button onClick={() => setPicking(true)}><Icon name="star" /> Pick from favourites</button>}
            {error && <p className="error">{error}</p>}
            <div className="row">
              {meal && <button className="danger" disabled={busy} onClick={() => run(onClear)}>Clear</button>}
              <span style={{ flex: 1 }} />
              <button onClick={onClose}>Cancel</button>
              <button className="primary" disabled={busy} onClick={() => (title.trim() ? run(() => onSave(current())) : setError('Give the meal a name'))}>Save</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
