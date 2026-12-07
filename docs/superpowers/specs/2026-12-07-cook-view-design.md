# Cooking view — design (short)

**Why:** recipes live as free text in a meal's notes, and tapping a meal opens the edit form, so you read the recipe in a text box while cooking. Phil and Bethany want it readable at the hob: ingredients and prep first, then one step per page.

**Goals**
- Tapping any planned meal opens a full-screen cooking view (all meals, snacks included).
- Page 1: title, who/when, time and intro lines, "You need" list with a tick box per ingredient, any tip.
- Then one method step per page: large text, "Step 2 of 4", progress bar, Back/Next buttons and swipe. Last page: Done.
- Screen stays awake while the view is open (Wake Lock API, silently ignored where unsupported).
- Edit button in the view opens the existing meal editor, so editing still works for both of them.

**Non-goals:** changing how recipes are stored, timers, linking ingredients to stock.

**Approaches considered**
1. *Parse the existing notes text* (chosen) — every recipe Claude writes already uses `You need:` bullets and `Method:` numbered steps; no data migration, the editor stays a single text box, old favourites work.
2. Structured `ingredients[]`/`steps[]` fields on Meal — cleaner, but needs editor changes, a migration of plans and favourites, and Claude's SQL guide to change.
3. A separate recipes table — overkill for two people.

**Parsing rules** (`parseRecipe(notes)`)
- Lines before `You need:` / `Ingredients:` → intro (first short line is shown as the time).
- Bullets (`•`, `-`, `*`) after `You need:` → ingredients.
- Numbered lines (`1.` / `1)`) → steps; an unnumbered line directly under a step continues it.
- Anything after the steps (after a blank line) → tips.
- Notes with none of this → shown as they are on page 1, with no step pages.

**Data:** Claude adds a prep guide in this format to every meal of the current week (snacks included), and `docs/claude-guide.md` asks for it on every future meal.

**Release:** web 1.5.0 with a What's new entry. The Android app loads the web app, so it gets this without a new APK.
