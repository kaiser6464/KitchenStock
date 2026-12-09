# Step timers — design

**Why:** recipe steps already say how long things take ("Simmer 20–25 min", "Boil 9 min", "6–7 min a side"). Phil asked for a timer right on those steps, and is happy to allow notifications so they ring when the phone is locked.

## Goals
- Every time in a step becomes a timer button, labelled with the time (e.g. "20 min"). Two times in a step → two buttons.
- A range starts at the lower number. When it rings: "+1 min" and "+5 min".
- "N min a side" → when the first side rings, it offers "Turn over" to time the second side.
- Timers keep running across steps. Running timers show in a bar at the bottom of the cooking view (what it's for, time left); tapping one goes to its step.
- When done: beep, vibrate, flashing bar until "Stop".
- With notification permission: the timer also rings as a phone notification when the app is in the background or the phone is locked.

## Non-goals
Timers outside the cooking view; timers that survive closing the cooking view (closing it asks to stop running timers); editing a timer's length.

## Approaches considered (background ringing)
1. **Server push (chosen):** when a timer starts, the app saves `{fire_at, title}` to `kitchen.timers` with its Web Push subscription. A pg_cron job every 10 seconds calls the `timer-push` Edge Function, which sends due pushes and marks them sent. Works when locked or closed, within about 10 seconds of the time.
2. Local notification from the page's own timer: no server, but Android pauses background web pages, so it often rings late or not at all.
3. Notification Triggers API (scheduled local notifications): removed from Chrome.

When the app is open, its own timer rings to the second. Stopping or cancelling a timer in the app cancels the server one and clears its notification.

## Pieces
- `src/lib/timers.ts`: `findTimes(step)` → `[{ seconds, label, perSide }]`. Handles `N min`, `N–M min`, `N sec`, `N hr`, `N min a side`, and ignores "overnight" and "minutes" in other senses only by requiring a number.
- `src/components/CookView.tsx`: timer buttons, timer bar, ringing state, +1/+5, Turn over.
- `src/lib/push.ts`: ask permission on the first timer tap (a user gesture), subscribe with the VAPID public key, save the subscription; `scheduleTimer`, `cancelTimer`.
- `public/push-sw.js`, loaded into the generated service worker with `importScripts`: shows the notification (tag `timer-<id>`, vibrate, requireInteraction) and opens the app on tap.
- DB: `kitchen.push_subscriptions`, `kitchen.timers`, RLS for household members; cron job `kitchen-timer-push` every 10 s.
- Edge Function `timer-push` (no JWT; checks a shared secret header from the cron job held in Vault and in the function's secrets).
- Android 1.1.0: `POST_NOTIFICATIONS` permission and a small notification icon so notifications show as Kitchen Stock.

## Release
Web 1.6.0 (What's new). Android 1.1.0 for notifications on Android 13+; the update prompt offers it.
