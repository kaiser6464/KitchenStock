# Add by barcode / photo, NFC writing, Material 3 — Plan

> Executed inline. Approved by Phil 29 Nov 2026.

## Global constraints
- Free only: Open Food Facts (no key), Gemini free tier via Supabase Edge Function secret `GEMINI_API_KEY`, Web NFC + BarcodeDetector in Chrome Android.
- Gemini key never reaches the browser. Function only serves signed-in household members.
- Photo failure (no key, quota, no signal, low confidence) → item saved to "To identify" with its photo.

### A. DB: `kitchen.products(barcode pk, name, quantity, unit, image_url, source, updated_at)`; `items.barcode text`, `items.needs_identify boolean default false`. RLS like other tables.
### B. `src/lib/barcode.ts`: `lookupBarcode(code): Promise<ProductInfo|null>` (kitchen.products first, then Open Food Facts), `rememberProduct(info)`, `parsePackSize("400 g") → {quantity, unit}`.
### C. `src/components/BarcodeScanner.tsx` (BarcodeDetector, ponyfill fallback) and `/add/scan` flow → ItemForm prefilled.
### D. Edge function `identify-item`: verify JWT + `kitchen.is_member()`, call Gemini (models tried in order) with JSON schema {name, quantity, unit, expiry_date, expiry_kind, confidence}; return 200 {ok:false, reason} on any failure.
### E. `/add/photo` flow: capture → shrink → identify → ItemForm prefilled; fallback saves item with needs_identify=true, name "Unidentified item", location from ?space. Home shows "To identify (N)".
### F. NFC: `src/lib/nfc.ts` `canWriteNfc()`, `writeSticker(url)`; Settings "Write sticker" button with status.
### G. Material 3 restyle: Roboto + Material Symbols, M3 colour tokens (light/dark), top app bar, navigation bar with icons, FAB with add sheet (Scan / Photo / Type), cards, chips.

### H. Receipt scan (added 29 Nov, approved by Phil)
- + sheet → "Scan a receipt" → `/add/receipt`: photo (camera) or file (image/PDF).
- Edge function `identify-item` gains `mode: 'receipt'` (+ `mime`, + `spaces` names) → `{ok, items:[{name, quantity, unit, expiry_date, expiry_kind, is_food, space}]}`.
- Review list: per row tick, name, qty+unit, **space dropdown** (Gemini's suggestion preselected), **expiry date** (pre-filled only if printed, e.g. Ocado; +3d/+1w/+1m chips). Non-food unticked. "Add N items" saves ticked rows.
- No estimated dates (Phil's call). Failure keeps the file with Retry.
