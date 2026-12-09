# Step timers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Timer buttons on recipe steps that ring in the app and, with permission, as phone notifications.
**Architecture:** Pure `findTimes` parser; timer state inside `CookView`; `push.ts` talks to Supabase (`kitchen.timers`, `kitchen.push_subscriptions`); pg_cron → `timer-push` Edge Function → Web Push → `public/push-sw.js`.
**Tech Stack:** React 18, Vitest, Supabase (pg_cron, pg_net, Vault, Edge Functions), npm:web-push.
**Spec:** docs/superpowers/specs/2026-12-09-step-timers-design.md

## Global Constraints
- Web 1.6.0, Android 1.1.0. UK English. Tap targets ≥ 40px.
- VAPID private key and cron secret never committed or shown in chat; public key in client code is fine.

## Review Focus
1. Two timers ringing at once: both visible, each stops on its own.
2. Notification permission denied or push unsupported: timers still work in the app, no error.
3. Closing the cooking view with running timers: asks first; stopping cancels the server timers.
4. Steps with "overnight", "2cm", "keeps 2 days": no timer buttons.
5. Server push for a timer stopped in the app: never sent.

### Task 1: findTimes — `src/lib/timers.ts` (+ test)
**Produces:** `findTimes(text: string): { seconds: number; label: string; perSide: boolean }[]`, `formatLeft(ms: number): string` ("4:05", "1:02:00").
- [ ] Tests: "Simmer 20–25 min" → 1200 s, label "20–25 min"; "Boil 7 min … or 9 min" → two; "30 sec"; "1 hr"; "6–7 min a side" perSide; "2cm cubes", "overnight", "keeps 2 days" → none. Fail → implement → pass → commit.

### Task 2: CookView timers (+ tests, fake timers)
**Consumes:** `findTimes`, `formatLeft`, `scheduleTimer(t)`, `cancelTimer(id)` from `src/lib/push.ts` (mocked in tests).
- [ ] Tests: tapping "20–25 min" starts a timer shown in the bar; moving steps keeps it; at zero it rings with Stop / +1 min / +5 min; +1 min restarts; per-side shows Turn over then rings again; Stop calls cancelTimer; bar chip jumps to its step; Close with a running timer asks, "Stop and close" cancels. Fail → implement → pass → commit.

### Task 3: Push plumbing
- [ ] Migration `_timers_push`: tables + RLS (is_member) + cron job calling the function with Vault secret header.
- [ ] Edge Function `timer-push` (logic in `logic.ts` with a Deno-free test of `dueMessage`), secrets VAPID_PUBLIC/PRIVATE/SUBJECT, CRON_SECRET.
- [ ] `public/push-sw.js` via workbox `importScripts`; `src/lib/push.ts` (permission on first timer, subscribe, upsert subscription, insert/delete timer rows). Test push.ts with mocked supabase. Commit.

### Task 4: Android 1.1.0 + release notes, What's new 1.6.0, claude-guide note on writing times as "N min".
### Task 5: Full suite, build, screenshots, live push test against the deployed function, self-review.
