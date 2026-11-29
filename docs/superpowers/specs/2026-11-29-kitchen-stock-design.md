# Kitchen Inventory App — Design

_Date: 29 Nov 2026 · Status: **approved** by Phil, 29 Nov 2026 (stock take and photos added the same day)_

## Why
A shared, always-current record of the food in the house (what it is, how much, where, when it goes off) so that:
- Claude can plan the week's meals around what needs using first.
- Less food gets thrown away.
- The weekly Ocado shop only buys what's missing.

Two users, both on Android: Phil (philparker32@gmail.com) and Bethany (bethanyparker1706@gmail.com, Galaxy Z Flip 7).

## Goals
- Track items with quantity, location (storage space), expiry date and a photo.
- Make keeping it up to date nearly effortless:
  - Ocado deliveries are imported with their expiry dates and product photos. Claude does this.
  - An NFC sticker on each storage space opens that space's list with one-tap "used one / finished / binned" buttons.
  - Items from other shops are added by hand, with an optional photo.
  - A **stock take** walks through one space, or all of them in turn: adjust amounts, mark things gone, and quick-add anything missing. It's used to fill the app at the start and for occasional check-ups.
- Claude can read stock and write meal plans directly in any chat. **The meal plan is visible in the app** (home screen + its own screen).
- Web app first, then the same code packaged as an Android APK.

## Non-goals (for now)
- Barcode scanning, nutrition or calorie tracking, recipe database.
- Placing or editing Ocado orders automatically.
- iPhone support beyond what the web app gives anyway.

## Anti-goals (it has failed if…)
- Updating it feels like a chore, so it drifts out of date within a fortnight.
- It costs money to run.

## Constraints
- Free to run. The Supabase free tier allows 2 active projects, and the account already has 2 (Household Money, Nookable).
- Ocado has no public API. Import goes through the order details page, which lists "EXP dd/mm/yy" and a product image per item.

## Approaches considered
1. **Claude-hosted artifact with built-in database.** Quickest, but it sits behind a claude.ai sign-in, so it's awkward to turn into an APK and would mean a rebuild.
2. **Supabase database + standalone web app on GitHub Pages, wrapped with Capacitor later.** ← **Chosen by Phil.** One codebase for web and APK. Claude reads and writes via the Supabase connector.
3. Native Android app from the start. Slower to iterate, and Claude still needs a database it can reach. Dropped.

## Decisions
- **Database:** a separate `kitchen` schema inside the existing **Household Money** Supabase project. _(Claude's call.)_
- **Sign-in:** **Google sign-in** (as in Nookable), plus an email magic link as a fallback. Only the two allow-listed emails can read or write (row-level security). Google needs a one-off setup in the Supabase dashboard (Google client ID/secret, which can reuse Nookable's Google OAuth client with an extra redirect URL). Phil does this step, with instructions.
- **Frontend:** React + Vite, mobile-first, installable PWA, hosted on GitHub Pages from the public repo `kaiser6464/KitchenStock`. _(Claude's call.)_
- **Storage spaces (starting list, editable in the app):** Fridge, Fridge – Salad Drawer, Freezer Top Drawer, Freezer Bottom Drawer, Spice Cupboard, Sweet Cupboard, Crisps Cupboard, Tin Cupboard, Bread Bin. Users can add, rename, reorder and delete spaces.
- **NFC:** each sticker holds a URL such as `…/KitchenStock/#/c/fridge`. Tapping opens that space's screen. In the APK, Android app links make the same stickers open the app.
- **Ocado import:** after each delivery, Claude opens the order page in the browser, reads items, quantities, expiry dates and product image URLs, and inserts them. Items land in a **"To put away"** inbox with a guessed space (frozen → freezer, chilled → fridge, salad/veg → salad drawer, etc.). Whoever unpacks confirms or moves them with a tap.
- **Photos:** Ocado items use the product image URL from the order page. Own photos are taken or chosen on the phone, shrunk to 800px, and stored in a private Supabase Storage bucket. _(Claude's call on size and storage.)_
- **Units (added 29 Nov):** a fixed list. Counted units (item, pack, tin, jar, bottle, bag, box, slice, portion) get a −1 button. Measured units (g, kg, ml, l) get "Use some": ¼, ½, All, or a typed amount (g↔kg and ml↔l accepted). Amounts are subtracted in the database, so simultaneous taps are never lost.
- **Stickers always land on their space:** if a sticker is tapped while signed out, the space is remembered and opened straight after sign-in.
- **Meal plans:** Claude writes the weekly plan into the database and the app shows it. The plan covers Phil's carnivore meals (~1500 kcal/day, no fish, varied) and Bethany's vegetarian weekday dinners (20–30 min, no aubergine or tofu), built around soonest-expiring stock. Each meal lists the stock items it uses. Shopping gaps are listed alongside.

## Data model
- `locations`: id, name, kind (fridge / freezer / cupboard / other), slug (used in the NFC URL), sort_order, last_stocktake_at.
- `items`: id, name, location_id (null = to put away), quantity, unit, expiry_date, expiry_kind (use_by / best_before / none), image_url, source (ocado / manual), ocado_order_ref, status (in_stock / finished / binned), created_at, updated_at.
- `item_events`: id, item_id, action (added / used / finished / binned / moved / edited), amount, by_email, at.
- `meal_plans`: id, week_start (Monday), days (JSON: date → {phil, bethany} meals, each with title, notes, uses[]), shopping_list (JSON array), notes, created_at, updated_at.
- `household_members`: email allow-list.

## Screens
1. **Home:** "Use soon" (expiring within 3 days, use-by first), "To put away" count, this week's meal plan, "Start stock take".
2. **Storage space (NFC landing):** items in that space with photos, sorted by expiry, with big − / Finished / Binned buttons; + Add item; Stock take.
3. **All stock:** search and filter by space and expiry.
4. **Add/edit item:** name, quantity, unit, space, expiry (date picker with +3d / +1w / +1m shortcuts), photo.
5. **Stock take:** per space or all in turn; quantity steppers, "Gone", quick-add row.
6. **Meal plan:** the week, per person, plus the shopping list.
7. **Settings:** add/edit/reorder/delete storage spaces with "last checked" dates; copy each space's NFC link to write to a sticker (using a free NFC writer app such as NFC Tools); sign out.

## Left to the builder
Styling, component structure, exact unit handling, and tidying Ocado item names.

## Later (phase 2)
- Capacitor APK, with app links so the stickers open the app directly.
- Optional: in-app "import Ocado PDF" for times Claude isn't involved.
