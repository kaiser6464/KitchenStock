# KitchenStock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A mobile-first web app (later an APK) that tracks the Parker household's food stock by storage space, with expiry dates, NFC-sticker landing pages, and a weekly meal plan written by Claude.

**Architecture:** Supabase Postgres (schema `kitchen` in the existing Household Money project, ref `kdxvfeukjzyaudcwuwvt`) with row-level security restricted to two allow-listed emails. A React + Vite single-page app with hash routing, hosted on GitHub Pages, talks to Supabase directly with the publishable key. Claude reads and writes the same tables through the Supabase connector.

**Tech Stack:** React 18, Vite, TypeScript, @supabase/supabase-js v2, react-router-dom (HashRouter), Vitest + Testing Library, vite-plugin-pwa, GitHub Pages via GitHub Actions.

**Spec:** Project doc `claude/kitchen-inventory-design.md` (approved 29 Nov 2026), copied to `docs/superpowers/specs/2026-11-29-kitchen-stock-design.md`.

## Global Constraints

- Allowed users only: `philparker32@gmail.com`, `bethanyparker1706@gmail.com` (compare lower-cased).
- Sign-in: Google OAuth primary, email magic link fallback.
- All tables live in schema `kitchen`; nothing in `public` is touched (it belongs to Household Money).
- Seed storage spaces, in this order: Fridge, Fridge – Salad Drawer, Freezer Top Drawer, Freezer Bottom Drawer, Spice Cupboard, Sweet Cupboard, Crisps Cupboard, Tin Cupboard, Bread Bin.
- NFC URL format: `https://kaiser6464.github.io/KitchenStock/#/c/<slug>`.
- "Use soon" = in stock, expiry within 3 days (including already past), use_by sorted before best_before.
- Dates are UK format in the UI (`Sat 6 Dec`); stored as ISO `date`.
- Free tier only; no paid services.

## Review Focus

1. **A storage space is deleted while it still holds items** → items move to "To put away" (location_id null), never deleted. (Task 1 FK `on delete set null`; test in Task 1.)
2. **An NFC slug that no longer exists** (space renamed/deleted) → friendly "Space not found" screen with a link home, not a blank page. (Task 5 test.)
3. **Decrementing quantity to 0** → item becomes `finished` and leaves the list; no negative quantities. (Task 3 `useOne` test.)
4. **A non-household Google account signs in** → sees "This app is only for the Parker household" and is signed out; RLS returns nothing anyway. (Task 4 test + Task 1 RLS check.)
5. **No meal plan for the current week** → the home screen says "No plan yet — ask Claude", and doesn't crash. (Task 6 test.)

---

### Task 1: Database schema, RLS and seed

**Files:**
- Create: `supabase/migrations/20261129_kitchen.sql`

**Interfaces:**
- Produces: tables `kitchen.locations(id uuid, name text, kind text check in ('fridge','freezer','cupboard','other'), slug text unique, sort_order int)`, `kitchen.items(id uuid, name text, location_id uuid null references locations on delete set null, quantity numeric check >= 0, unit text default 'item', expiry_date date null, expiry_kind text check in ('use_by','best_before','none'), source text check in ('ocado','manual'), ocado_order_ref text null, status text check in ('in_stock','finished','binned') default 'in_stock', created_at, updated_at)`, `kitchen.item_events(id, item_id references items on delete cascade, action text check in ('added','used','finished','binned','moved','edited'), amount numeric null, by_email text, at timestamptz)`, `kitchen.meal_plans(id, week_start date unique, days jsonb, shopping_list jsonb, notes text, created_at, updated_at)`, `kitchen.household_members(email text primary key)`; function `kitchen.is_member() returns boolean` (true when `lower(auth.jwt()->>'email')` is in household_members); `updated_at` trigger on items and meal_plans.
- Schema `kitchen` exposed to the Data API (`authenticated` role usage + table grants).
- Photos: `items.image_url text null` (an Ocado product image URL or a Storage public-path URL); `locations.last_stocktake_at timestamptz null`; Storage bucket `kitchen-photos` (private) with policies allowing select/insert/update/delete for `authenticated` when `kitchen.is_member()`.

- [ ] **Step 1:** Write the migration: tables above, RLS enabled on all five, one policy per table `for all to authenticated using (kitchen.is_member()) with check (kitchen.is_member())` (household_members: select only), seed the two emails and the nine spaces (slugs: `fridge`, `fridge-salad-drawer`, `freezer-top-drawer`, `freezer-bottom-drawer`, `spice-cupboard`, `sweet-cupboard`, `crisps-cupboard`, `tin-cupboard`, `bread-bin`; kinds fridge/fridge/freezer/freezer/cupboard×4/other).
- [ ] **Step 2:** Apply with Supabase `apply_migration` to `kdxvfeukjzyaudcwuwvt`. Expected: success.
- [ ] **Step 3: Verify** with `execute_sql`:
  - `select count(*) from kitchen.locations` → 9.
  - Insert an item in `tin-cupboard`, delete that location inside a transaction, check `location_id is null`, then rollback → null.
  - `set local role authenticated; set local request.jwt.claims='{"email":"stranger@example.com"}'; select count(*) from kitchen.locations` → 0, and with Phil's email → 9.
- [ ] **Step 4:** Run `get_advisors` (security). Expected: no new warnings for `kitchen`.
- [ ] **Step 5:** Ask Phil to add `kitchen` to Exposed schemas (Dashboard → Project Settings → Data API) if `execute_sql` can't set it. Commit the migration.

### Task 2: App scaffold, Supabase client, CI deploy

**Files:**
- Create: `package.json`, `vite.config.ts` (base `/KitchenStock/`, vite-plugin-pwa with name "Kitchen Stock"), `index.html`, `src/main.tsx`, `src/App.tsx`, `src/lib/supabase.ts`, `src/lib/types.ts`, `.github/workflows/deploy.yml`, `.env.example`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: `supabase` client created with `db: { schema: 'kitchen' }` from `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` (CI writes these from repo variables); TS types `Location`, `Item`, `ItemEvent`, `MealPlan`, `MealDay = { phil?: Meal; bethany?: Meal }`, `Meal = { title: string; notes?: string; uses?: string[] }`, matching Task 1 columns.
- Routes (HashRouter): `/` Home, `/c/:slug` Space, `/stock` All stock, `/item/new`, `/item/:id`, `/plan`, `/settings`.

- [ ] **Step 1:** Test `renders app shell nav` — renders `<App/>` signed-in (mock session) and expects nav links "Home", "Stock", "Plan", "Settings".
- [ ] **Step 2:** `npx vitest run` → FAIL.
- [ ] **Step 3:** Scaffold and implement the shell with placeholder pages.
- [ ] **Step 4:** `npx vitest run` → PASS; `npm run build` → `dist/` built.
- [ ] **Step 5:** The workflow builds on push to `main` and deploys to Pages. Commit.

### Task 3: Data layer

**Files:**
- Create: `src/lib/stock.ts`, `src/lib/dates.ts`
- Test: `src/lib/stock.test.ts`, `src/lib/dates.test.ts`

**Interfaces:**
- Produces (all async, throw on Supabase error): `listLocations(): Location[]` (by sort_order), `saveLocation(l: Partial<Location> & {name: string}): Location` (generates slug via `slugify`), `deleteLocation(id)`, `reorderLocations(ids: string[])`, `listItems(filter?: {locationId?: string | null; status?: Item['status']}): Item[]` (sorted by `expiryRank`), `saveItem(i)`, `useOne(item: Item): Item`, `markFinished(item)`, `markBinned(item)`, `moveItem(item, locationId)`, `currentMealPlan(today?: Date): MealPlan | null`. Each mutation also inserts an `item_events` row with the signed-in email.
- Pure helpers in `dates.ts`: `slugify(name: string): string`, `daysUntil(expiry: string, today: Date): number`, `isUseSoon(item: Item, today: Date): boolean`, `expiryRank(a: Item, b: Item): number` (nulls last; same day → use_by first), `formatUk(date: string): string`, `weekStart(d: Date): string` (Monday ISO).

- [ ] **Step 1: Failing tests:**
  - `slugify('Fridge – Salad Drawer') === 'fridge-salad-drawer'`
  - `isUseSoon({expiry_date:'2026-12-02', status:'in_stock'}, new Date('2026-11-29')) === true`, and `'2026-12-03'` → false, and `'2026-11-25'` → true.
  - `expiryRank` sorts `[best_before 12-01, null, use_by 12-01]` to `[use_by, best_before, null]`.
  - `formatUk('2026-12-06') === 'Sun 6 Dec'`; `weekStart(new Date('2026-11-29')) === '2026-11-23'`.
  - `useOne` with quantity 1 calls update with `{quantity: 0, status: 'finished'}`; with quantity 3 → `{quantity: 2}` (Supabase client mocked).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** Commit.

### Task 4: Sign-in and household gate

**Files:**
- Create: `src/auth/AuthGate.tsx`, `src/auth/SignIn.tsx`
- Test: `src/auth/AuthGate.test.tsx`

**Interfaces:**
- Consumes: `supabase`. Produces: `<AuthGate>{children}</AuthGate>` exposing `useSession(): { email: string }`. `ALLOWED_EMAILS` constant from Global Constraints.
- SignIn: "Continue with Google" (`signInWithOAuth({provider:'google', options:{redirectTo: location.origin + '/KitchenStock/'}})`) and an email box for a magic link.

- [ ] **Step 1: Tests:** no session → shows "Continue with Google"; session for `Philparker32@gmail.com` → renders children (case-insensitive); session for `stranger@example.com` → shows "This app is only for the Parker household" and calls `signOut`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit.
- [ ] **Step 6 (Phil, with Claude's written instructions):** in Google Cloud (Nookable's OAuth client) add redirect `https://kdxvfeukjzyaudcwuwvt.supabase.co/auth/v1/callback`; in Supabase Auth → Providers enable Google with that client ID/secret; in URL Configuration add `https://kaiser6464.github.io/KitchenStock/` as Site URL / redirect.

### Task 5: Space screen (NFC landing) and item add/edit

**Files:**
- Create: `src/pages/Space.tsx`, `src/pages/ItemForm.tsx`, `src/components/ItemRow.tsx`, `src/components/ExpiryBadge.tsx`
- Test: `src/pages/Space.test.tsx`, `src/pages/ItemForm.test.tsx`

**Interfaces:**
- Consumes: Task 3 functions. `ItemRow` props `{item: Item; onChange(): void}` with buttons "−1", "Finished", "Binned" (≥44px tap targets). `ExpiryBadge` colours: red ≤0 days ("Expired"/"Today"), amber 1–3 days, grey otherwise, label "Use by Sat 6 Dec" / "Best before …".
- ItemForm fields: name, quantity, unit, space (select, includes "To put away"), expiry kind, expiry date with shortcut buttons "+3d", "+1w", "+1m". `/item/new?space=<slug>` preselects the space.

- [ ] **Step 1: Tests:** `/c/fridge` lists only fridge in-stock items in expiry order; tapping "−1" calls `useOne`; `/c/does-not-exist` shows "Space not found" with a link home; ItemForm "+1w" from 29 Nov sets the date to 2026-12-06; saving without a name shows "Name is required".
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit.

### Task 6: Home, All stock, Meal plan

**Files:**
- Create: `src/pages/Home.tsx`, `src/pages/Stock.tsx`, `src/pages/Plan.tsx`, `src/components/MealPlanWeek.tsx`
- Test: `src/pages/Home.test.tsx`, `src/pages/Plan.test.tsx`

**Interfaces:**
- Home: "Use soon" (Task 3 `isUseSoon`), "To put away (N)" linking to a list of items with null location, each with a space picker (`moveItem`), and `MealPlanWeek` for the current week (today highlighted).
- Stock: search box (case-insensitive name contains) + space filter.
- Plan: full week, Phil and Bethany columns per day with `uses` shown as chips, plus the shopping list.

- [ ] **Step 1: Tests:** Home with no plan shows "No plan yet — ask Claude"; Home shows "To put away (2)" when two items have null location; Plan renders day "Mon 30 Nov" with Phil's and Bethany's meal titles and a shopping list item.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit.

### Task 7: Settings — manage spaces and NFC links

**Files:**
- Create: `src/pages/Settings.tsx`
- Test: `src/pages/Settings.test.tsx`

**Interfaces:**
- Consumes: `listLocations`, `saveLocation`, `deleteLocation`, `reorderLocations`. Each row: name (editable), kind, ↑/↓, Delete (confirm: "Items in here will move to To put away"), "Copy NFC link" (`navigator.clipboard.writeText` of the Global Constraints URL). "Add space" form. Sign-out button. Short help text: "Write this link to a sticker with NFC Tools → Write → Add record → URL".

- [ ] **Step 1: Tests:** adding "Cereal Cupboard" calls `saveLocation({name:'Cereal Cupboard', kind:'cupboard'})`; "Copy NFC link" for Bread Bin copies `https://kaiser6464.github.io/KitchenStock/#/c/bread-bin`; delete asks for confirmation first.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit.

### Task 7b: Photos

**Files:**
- Create: `src/lib/photos.ts`, `src/components/ItemPhoto.tsx`
- Modify: `src/pages/ItemForm.tsx`, `src/components/ItemRow.tsx`
- Test: `src/lib/photos.test.ts`

**Interfaces:**
- `uploadItemPhoto(itemId: string, file: File): Promise<string>` resizes to max 800px on the long edge, JPEG quality 0.8 (canvas), uploads to `kitchen-photos/<itemId>.jpg` (upsert), and returns the storage path `storage:<itemId>.jpg`.
- `resolvePhotoUrl(imageUrl: string | null): Promise<string | null>` returns http(s) URLs unchanged; `storage:` paths become a 1-hour signed URL; null → null.
- `ItemPhoto` shows a 48px thumbnail (a placeholder icon if none). ItemForm gets "Take / choose photo" (`<input type="file" accept="image/*" capture="environment">`) and "Remove photo".

- [ ] **Step 1: Tests:** `resolvePhotoUrl('https://ocado.com/x.jpg')` returns it unchanged; `resolvePhotoUrl('storage:abc.jpg')` calls `createSignedUrl('abc.jpg', 3600)`; `resolvePhotoUrl(null)` → null.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit.

### Task 7c: Stock take

**Files:**
- Create: `src/pages/StockTake.tsx`
- Modify: `src/App.tsx` (routes `/stocktake` and `/stocktake/:slug`), `src/pages/Space.tsx` ("Stock take" button), `src/pages/Home.tsx` ("Start stock take" link)
- Test: `src/pages/StockTake.test.tsx`

**Interfaces:**
- `/stocktake` steps through all spaces in sort order; `/stocktake/:slug` does one space. Each in-stock item row shows a quantity stepper (−/+, editable number) and a "Gone" button (sets quantity 0 and status `finished`). A quick-add row at the bottom (name, quantity, optional expiry) inserts straight into this space with `source='manual'` and stays focused for the next entry. "Next space" / "Finish" saves the changed quantities (`edited` events) and sets `locations.last_stocktake_at = now()`.
- Data layer additions in `src/lib/stock.ts`: `setQuantity(item: Item, qty: number): Item` (0 → finished) and `markStocktaken(locationId: string): void`.
- Settings shows each space's "Last checked" date.

- [ ] **Step 1: Tests:** quick-adding "Pasta" with qty 2 in `tin-cupboard` calls `saveItem({name:'Pasta', quantity:2, location_id:<tin id>, source:'manual'})` and clears the field; changing Beans 3 → 1 then Finish calls `setQuantity(beans, 1)` and `markStocktaken(tinId)`; `/stocktake` on the last space shows "Finish" rather than "Next space".
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit.

### Task 8: Deploy and end-to-end check

- [ ] **Step 1:** Push to `main`; the Pages workflow goes green; `https://kaiser6464.github.io/KitchenStock/` loads the sign-in screen.
- [ ] **Step 2:** Phil signs in with Google; nine spaces are visible; add, −1 and bin a test item; `item_events` shows three rows (via `execute_sql`).
- [ ] **Step 3:** Claude imports the 30 Nov Ocado delivery into "To put away", with product image URLs from the order page, and writes a test meal plan; both appear in the app with thumbnails.
- [ ] **Step 4:** Add `docs/claude-guide.md`: the exact SQL Claude uses for import (insert items with `source='ocado'`, `ocado_order_ref`, guessed location) and for the meal plan (upsert on `week_start`), so any future chat can do it.
