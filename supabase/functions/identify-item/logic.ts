// Pure helpers for the identify-item function (also unit-tested with Vitest).
export const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
const UNITS = ['item', 'pack', 'tin', 'jar', 'bottle', 'bag', 'box', 'slice', 'portion', 'g', 'kg', 'ml', 'l'];
export const MIN_CONFIDENCE = 0.5;
export const CATEGORIES = ['dairy', 'meat', 'fish', 'veg', 'fruit', 'bakery', 'frozen', 'tins', 'dry_goods', 'snacks', 'desserts', 'drinks', 'ready_meals', 'sauces_spices', 'breakfast', 'other'];

export function buildGeminiBody(imageBase64: string, todayIso: string) {
  const prompt = [
    'You are helping a UK household log food into a kitchen stock app.',
    'Identify the grocery product in the photo.',
    'name: short, as a shopper would say it, brand first if visible (e.g. "Heinz Baked Beans").',
    `quantity + unit: the pack size. unit must be one of: ${UNITS.join(', ')}. Use g/kg/ml/l for a single pack with a weight or volume, pack for a multipack (quantity = number of packs), item otherwise.`,
    `expiry_date: only if a use-by or best-before date is clearly printed and readable; ISO YYYY-MM-DD. UK dates are day/month. Today is ${todayIso}; pick the year so the date is not more than a few months in the past. Otherwise null.`,
    'expiry_kind: use_by, best_before, or none.',
    'confidence: 0 to 1 that the product name is right.',
  ].join('\n');
  return {
    contents: [{ parts: [{ inline_data: { mime_type: 'image/jpeg', data: imageBase64 } }, { text: prompt }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          quantity: { type: 'NUMBER' },
          unit: { type: 'STRING' },
          expiry_date: { type: 'STRING', nullable: true },
          expiry_kind: { type: 'STRING' },
          confidence: { type: 'NUMBER' },
        },
        required: ['name', 'confidence'],
      },
    },
  };
}

export type Identified =
  | { ok: true; item: { name: string; quantity: number; unit: string; expiry_date: string | null; expiry_kind: 'use_by' | 'best_before' | 'none' }; confidence: number }
  | { ok: false; reason: string };

// deno-lint-ignore no-explicit-any
export function parseGeminiResult(json: any): Identified {
  try {
    const text = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    const r = JSON.parse(text);
    const name = typeof r.name === 'string' ? r.name.trim() : '';
    const confidence = Number(r.confidence) || 0;
    if (!name || confidence < MIN_CONFIDENCE) return { ok: false, reason: 'unsure' };
    const unitOk = UNITS.includes(r.unit);
    const quantity = unitOk && Number(r.quantity) > 0 ? Number(r.quantity) : 1;
    const dateOk = typeof r.expiry_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.expiry_date) && !Number.isNaN(Date.parse(r.expiry_date));
    const kind = dateOk && (r.expiry_kind === 'use_by' || r.expiry_kind === 'best_before') ? r.expiry_kind : dateOk ? 'best_before' : 'none';
    return { ok: true, item: { name, quantity, unit: unitOk ? r.unit : 'item', expiry_date: dateOk ? r.expiry_date : null, expiry_kind: kind }, confidence };
  } catch {
    return { ok: false, reason: 'unsure' };
  }
}

// ---- Receipts ----
export function buildReceiptBody(fileBase64: string, mime: string, todayIso: string, spaces: string[]) {
  const prompt = [
    'You are helping a UK household log a shopping receipt into a kitchen stock app.',
    'List every purchased line item on this receipt (or supermarket delivery note).',
    'name: the product as a shopper would say it, in normal sentence case. Never copy the receipt\'s abbreviations or capitals: "SS MLK 2PT" → "Semi Skimmed Milk", "PUDDINGS YORKSHIRE" → "Yorkshire Puddings", "E/E SOYA UNSWEET" → "Unsweetened Soya Milk", "DAUPH & CAULI CHS" → "Dauphinoise & Cauliflower Cheese". Drop store brand prefixes.',
    `category: one of ${CATEGORIES.join(', ')}.`,
    `quantity + unit: unit must be one of: ${UNITS.join(', ')}. Use the number bought as quantity with a count unit for items bought by the piece or pack; use g/kg/ml/l with the pack size only when one pack of a weight/volume item was bought.`,
    `expiry_date: ONLY if a use-by or best-before date is printed for that line (e.g. on an Ocado delivery note); ISO YYYY-MM-DD; UK dates are day/month; today is ${todayIso}. Do not guess shelf life — otherwise null.`,
    'expiry_kind: use_by, best_before or none.',
    'is_food: false for bags, household, toiletries, deposits, discounts, totals and similar lines (still list bags/household items, but skip discounts, totals, payment lines).',
    `space: where it is most likely stored, chosen from exactly these names: ${spaces.join(', ')}; or null if unsure.`,
  ].join('\n');
  return {
    contents: [{ parts: [{ inline_data: { mime_type: mime, data: fileBase64 } }, { text: prompt }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          items: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' }, quantity: { type: 'NUMBER' }, unit: { type: 'STRING' },
                expiry_date: { type: 'STRING', nullable: true }, expiry_kind: { type: 'STRING' },
                is_food: { type: 'BOOLEAN' }, space: { type: 'STRING', nullable: true }, category: { type: 'STRING' },
              },
              required: ['name'],
            },
          },
        },
        required: ['items'],
      },
    },
  };
}

export interface ReceiptLine {
  name: string; quantity: number; unit: string; expiry_date: string | null;
  expiry_kind: 'use_by' | 'best_before' | 'none'; is_food: boolean; space: string | null; category: string;
}
export type ReceiptResult = { ok: true; items: ReceiptLine[] } | { ok: false; reason: string };

// deno-lint-ignore no-explicit-any
export function parseReceiptResult(json: any, spaces: string[]): ReceiptResult {
  try {
    const text = json?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    const raw = JSON.parse(text).items;
    if (!Array.isArray(raw)) return { ok: false, reason: 'unreadable' };
    const items: ReceiptLine[] = [];
    for (const r of raw.slice(0, 80)) {
      const name = typeof r?.name === 'string' ? r.name.trim() : '';
      if (!name) continue;
      const unitOk = UNITS.includes(r.unit);
      const dateOk = typeof r.expiry_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.expiry_date) && !Number.isNaN(Date.parse(r.expiry_date));
      items.push({
        name,
        quantity: Number(r.quantity) > 0 ? Number(r.quantity) : 1,
        unit: unitOk ? r.unit : 'item',
        expiry_date: dateOk ? r.expiry_date : null,
        expiry_kind: dateOk ? (r.expiry_kind === 'use_by' || r.expiry_kind === 'best_before' ? r.expiry_kind : 'best_before') : 'none',
        is_food: r.is_food !== false,
        space: typeof r.space === 'string' && spaces.includes(r.space) ? r.space : null,
        category: CATEGORIES.includes(r.category) ? r.category : 'other',
      });
    }
    return items.length ? { ok: true, items } : { ok: false, reason: 'unreadable' };
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
}
