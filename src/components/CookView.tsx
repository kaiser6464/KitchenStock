import { useEffect, useMemo, useRef, useState } from 'react';
import { parseRecipe } from '../lib/recipe';
import { findTimes, formatLeft } from '../lib/timers';
import { timerName, useStepTimers } from './useStepTimers';
import type { Meal } from '../lib/types';
import Icon from './Icon';

interface Props {
  meal: Meal;
  /** e.g. "Dinner · Bethany · Mon 7" */
  heading: string;
  onEdit(): void;
  onClose(): void;
}

const TIME = /^(\d+(?:\s*[–-]\s*\d+)?\s*(?:mins?|minutes|hrs?|hours?))\b\s*[–—-]?\s*(.*)$/i;

type WakeLock = { release(): Promise<void> };
type WakeNav = Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLock> } };

/** Keeps the screen on while cooking. Quietly does nothing where the browser can't. */
function useScreenOn() {
  useEffect(() => {
    const nav = navigator as WakeNav;
    if (!nav.wakeLock) return;
    let lock: WakeLock | null = null;
    let done = false;
    const get = () => {
      Promise.resolve(nav.wakeLock?.request('screen'))
        .then((l) => { if (!l) return; if (done) l.release().catch(() => {}); else lock = l; })
        .catch(() => {});
    };
    const onVis = () => { if (document.visibilityState === 'visible') get(); };
    get();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      done = true;
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  }, []);
}

export default function CookView({ meal, heading, onEdit, onClose }: Props) {
  const r = useMemo(() => parseRecipe(meal.notes), [meal.notes]);
  const [page, setPage] = useState(0); // 0 = ingredients & prep, 1..n = steps
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const start = useRef<{ x: number; y: number } | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const tm = useStepTimers(meal.title);
  useScreenOn();
  const tryClose = () => (tm.timers.length ? setConfirmClose(true) : onClose());

  const last = r.steps.length;
  const go = (p: number) => setPage(Math.max(0, Math.min(last, p)));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') tryClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const time = r.intro.length ? TIME.exec(r.intro[0]) : null;
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const intro = (time ? [time[2], ...r.intro.slice(1)] : r.intro).filter(Boolean).map(cap);
  const empty = !r.intro.length && !r.ingredients.length && !r.steps.length && !r.tips.length;

  return (
    <div
      className="cook" role="dialog" aria-modal="true" aria-label={meal.title}
      onTouchStart={(e) => { const t = e.touches[0]; start.current = t ? { x: t.clientX, y: t.clientY } : null; }}
      onTouchEnd={(e) => {
        const s = start.current; const t = e.changedTouches[0]; start.current = null;
        if (!s || !t) return;
        const dx = t.clientX - s.x; const dy = t.clientY - s.y;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(page + (dx < 0 ? 1 : -1));
      }}
    >
      <div className="cook-top">
        <button className="icon-btn" aria-label="Close" onClick={tryClose}><Icon name="close" /></button>
        <span className="muted small">{heading}</span>
        <button className="icon-btn" aria-label="Edit meal" onClick={onEdit}><Icon name="edit" /></button>
      </div>
      {last > 0 && <div className="cook-progress" aria-hidden><span style={{ width: `${(page / last) * 100}%` }} /></div>}

      <div className="cook-body">
        {page === 0 ? (
          <>
            <h1>{meal.title}</h1>
            {time && <span className="cook-time"><Icon name="schedule" />{time[1]}</span>}
            {intro.map((l, i) => <p key={i}>{l}</p>)}
            {meal.kcal != null && <p className="muted small">≈{meal.kcal} kcal</p>}
            {r.ingredients.length > 0 && (
              <>
                <h2>You need</h2>
                <ul className="cook-need">
                  {r.ingredients.map((ing, i) => (
                    <li key={i}>
                      <label>
                        <input
                          type="checkbox" checked={ticked.has(i)}
                          onChange={() => setTicked((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; })}
                        />
                        <span>{ing}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {r.tips.length > 0 && (
              <div className="cook-tip"><Icon name="lightbulb" /><div>{r.tips.map((t, i) => <p key={i} style={{ margin: 0 }}>{t}</p>)}</div></div>
            )}
            {empty && <p className="muted">No prep guide yet. Tap the pencil to add one.</p>}
          </>
        ) : (
          <>
            <p className="cook-step-n">Step {page} of {last}</p>
            <p className="cook-step">{r.steps[page - 1]}</p>
            <div className="cook-step-timers">
              {findTimes(r.steps[page - 1]).map((f, i) => {
                const on = tm.timers.find((t) => t.step === page && t.slot === i);
                const left = on ? (on.ringing ? "time's up" : formatLeft(on.endsAt - tm.now)) : '';
                return on ? (
                  <button key={i} className="tonal" disabled aria-label={`${f.label} timer running, ${left} left`}>
                    <Icon name="timer" /> {left}
                  </button>
                ) : (
                  <button key={i} className="tonal" aria-label={`Start ${f.label} timer`} onClick={() => tm.start(page, i, f)}>
                    <Icon name="timer" /> {f.label}
                  </button>
                );
              })}
            </div>
            {tm.push === 'off' && <p className="muted small">Allow notifications for Kitchen Stock in your phone's settings to hear timers when the phone is locked.</p>}
          </>
        )}
      </div>

      {tm.timers.length > 0 && (
        <section className="cook-timers" aria-label="Timers">
          {tm.timers.map((t) => (
            <div key={t.id} className={`cook-timer${t.ringing ? ' ringing' : ''}`}>
              <button className="cook-timer-main" aria-label={timerName(t)} onClick={() => setPage(t.step)}>
                <span className="small">{timerName(t)}</span>
                <b>{t.ringing ? "Time's up" : formatLeft(t.endsAt - tm.now)}</b>
              </button>
              {t.ringing ? (
                <div className="cook-timer-actions">
                  {t.perSide && t.side === 1 && <button className="primary" onClick={() => tm.turnOver(t)}>Turn over</button>}
                  <button onClick={() => tm.addTime(t.id, 60)}>+1 min</button>
                  <button onClick={() => tm.addTime(t.id, 300)}>+5 min</button>
                  <button className="primary" onClick={() => tm.stop(t.id)}>Stop</button>
                </div>
              ) : (
                <button className="icon-btn" aria-label={`Cancel ${timerName(t)}`} onClick={() => tm.stop(t.id)}><Icon name="close" /></button>
              )}
            </div>
          ))}
        </section>
      )}

      {confirmClose ? (
        <div className="cook-nav cook-confirm">
          <span>Stop {tm.timers.length === 1 ? 'the running timer' : `${tm.timers.length} running timers`} and close?</span>
          <button onClick={() => setConfirmClose(false)}>Keep cooking</button>
          <button className="danger" onClick={() => { tm.stopAll(); onClose(); }}>Stop and close</button>
        </div>
      ) : (
      <div className="cook-nav">
        {page === 0 ? (
          last > 0
            ? <button className="primary" onClick={() => go(1)}>Start cooking <Icon name="arrow_forward" /></button>
            : <button className="primary" onClick={onClose}>Done</button>
        ) : (
          <>
            <button onClick={() => go(page - 1)}><Icon name="arrow_back" /> Back</button>
            {page < last
              ? <button className="primary" onClick={() => go(page + 1)}>Next <Icon name="arrow_forward" /></button>
              : <button className="primary" onClick={onClose}>Done</button>}
          </>
        )}
      </div>
      )}
    </div>
  );
}
