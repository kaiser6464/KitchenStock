# Units, sticker return and polish — Implementation Plan

> Executed inline (superpowers:executing-plans). Approved by Phil 29 Nov 2026.

**Goal:** Amounts behave like the item: counted units step by 1, measured units use ¼ / ½ / All / typed amount; stickers always land on their space after sign-in; clear the deferred minors.

## Global Constraints
- Units: count = item, pack, tin, jar, bottle, bag, box, slice, portion; measured = g, kg, ml, l.
- Decrements happen in the database (`kitchen.use_amount`) so simultaneous taps are not lost; never below 0; 0 → finished.
- Typed amounts accept the paired unit (g↔kg, ml↔l).

### Task A: DB — unit constraint + `kitchen.use_amount(p_item uuid, p_amount numeric) returns kitchen.items` (security invoker, logs used/finished event)
Verify via SQL: two calls of 1 on qty 2 → 0 and finished; amount > qty → 0.
### Task B: `src/lib/units.ts` — `UNITS`, `isCountUnit(u)`, `formatQty(q, u)`, `parseAmount(text, unit): number | null`, `fractionOf(q, f)`
Tests: formatQty(1.2,'kg')='1.2 kg'; formatQty(4,'pack')='×4 packs'; parseAmount('250 g','kg')=0.25; parseAmount('0.5','l')=0.5; parseAmount('abc','g')=null.
### Task C: `useAmount(item, amount)` via rpc; `useOne` = useAmount(item, 1); `setItemPhoto(id, path)` without an event
### Task D: ItemRow — count → "−1"; measured → "Use some" sheet (¼, ½, All, amount box)
### Task E: ItemForm — unit select (grouped), blank-not-0 numbers, object URL revoke, "Item not found"
### Task F: Auth — remember hash before sign-in and restore after; denied message persists; magic-link error shown
### Task G: Settings local date; Home re-evaluates "today" on return to the app / after midnight
