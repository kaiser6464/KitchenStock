import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelTimer, enablePush, scheduleTimer, type PushStatus } from '../lib/push';
import type { FoundTime } from '../lib/timers';

export interface StepTimer {
  id: string;
  /** Step number (1-based), so the bar can jump back to it. */
  step: number;
  /** Which of the step's times this is (a step can have two). */
  slot: number;
  label: string;
  seconds: number;
  perSide: boolean;
  side: 1 | 2;
  endsAt: number;
  ringing: boolean;
}

export const timerName = (t: StepTimer) => `Step ${t.step} · ${t.label}${t.side === 2 ? ' (side 2)' : ''}`;

const newId = () => (globalThis.crypto?.randomUUID?.() ?? `t${Date.now()}${Math.random().toString(16).slice(2)}`);

/** A short two-tone beep through Web Audio. Silent where audio isn't available. */
function makeBeeper() {
  let ctx: AudioContext | null = null;
  return {
    /** Call from a tap so the browser lets the page make sound later. */
    unlock() {
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!ctx && AC) ctx = new AC();
        void ctx?.resume();
      } catch { /* no audio */ }
    },
    beep() {
      if (!ctx) return;
      try {
        const t0 = ctx.currentTime;
        for (const [i, f] of [880, 1320, 880, 1320].entries()) {
          const o = ctx.createOscillator(); const g = ctx.createGain();
          o.frequency.value = f; o.type = 'square';
          g.gain.setValueAtTime(0.0001, t0 + i * 0.18);
          g.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.18 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.18 + 0.16);
          o.connect(g).connect(ctx.destination);
          o.start(t0 + i * 0.18); o.stop(t0 + i * 0.18 + 0.17);
        }
      } catch { /* ignore */ }
    },
  };
}

const buzz = () => { try { navigator.vibrate?.([400, 150, 400, 150, 400]); } catch { /* ignore */ } };

export function useStepTimers(mealTitle: string) {
  const [timers, setTimers] = useState<StepTimer[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [push, setPush] = useState<PushStatus | null>(null);
  const pushRef = useRef<Promise<PushStatus> | null>(null);
  const beeper = useRef(makeBeeper());
  const live = useRef<StepTimer[]>([]);
  live.current = timers;

  // Tick while anything is running, and flip timers to ringing when they reach zero.
  useEffect(() => {
    if (!timers.length) return;
    const iv = setInterval(() => {
      const n = Date.now();
      setNow(n);
      setTimers((ts) => {
        if (!ts.some((t) => !t.ringing && t.endsAt <= n)) return ts;
        beeper.current.beep(); buzz();
        // On screen, the app rings itself: no need for the phone notification as well.
        if (document.visibilityState === 'visible') ts.forEach((t) => { if (!t.ringing && t.endsAt <= n) void cancelTimer(t.id).catch(() => {}); });
        return ts.map((t) => (!t.ringing && t.endsAt <= n ? { ...t, ringing: true } : t));
      });
    }, 250);
    return () => clearInterval(iv);
  }, [timers.length]);

  // Keep beeping every couple of seconds while something is ringing.
  const anyRinging = timers.some((t) => t.ringing);
  useEffect(() => {
    if (!anyRinging) return;
    const iv = setInterval(() => { beeper.current.beep(); buzz(); }, 2500);
    return () => clearInterval(iv);
  }, [anyRinging]);

  const sendToServer = useCallback((t: StepTimer) => {
    pushRef.current ??= enablePush().catch(() => 'unsupported' as PushStatus);
    void pushRef.current.then((status) => {
      setPush(status);
      if (status === 'on') return scheduleTimer({ id: t.id, endsAt: t.endsAt, title: mealTitle, body: `${timerName(t)} is up` }).catch(() => {});
    });
  }, [mealTitle]);

  const dropFromServer = useCallback((id: string) => { void cancelTimer(id).catch(() => {}); }, []);

  const start = useCallback((step: number, slot: number, f: FoundTime) => {
    beeper.current.unlock();
    const n = Date.now();
    const t: StepTimer = { id: newId(), step, slot, label: f.label, seconds: f.seconds, perSide: f.perSide, side: 1, endsAt: n + f.seconds * 1000, ringing: false };
    setNow(n);
    setTimers((ts) => [...ts, t]);
    sendToServer(t);
  }, [sendToServer]);

  const restart = useCallback((id: string, seconds: number, side?: 2) => {
    const n = Date.now();
    setNow(n);
    const t = live.current.find((x) => x.id === id);
    if (!t) return;
    const u: StepTimer = { ...t, ringing: false, endsAt: n + seconds * 1000, side: side ?? t.side };
    setTimers((ts) => ts.map((x) => (x.id === id ? u : x)));
    sendToServer(u);
  }, [sendToServer]);

  const stop = useCallback((id: string) => {
    setTimers((ts) => ts.filter((t) => t.id !== id));
    dropFromServer(id);
  }, [dropFromServer]);

  const stopAll = useCallback(() => {
    live.current.forEach((t) => dropFromServer(t.id));
    setTimers([]);
  }, [dropFromServer]);

  return { timers, now, push, start, stop, stopAll, addTime: (id: string, s: number) => restart(id, s), turnOver: (t: StepTimer) => restart(t.id, t.seconds, 2) };
}
