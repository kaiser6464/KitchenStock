// Pure helpers for the identify-item function (also unit-tested with Vitest).
export const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
const UNITS = ['item', 'pack', 'tin', 'jar', 'bottle', 'bag', 'box', 'slice', 'portion', 'g', 'kg', 'ml', 'l'];
export const MIN_CONFIDENCE = 0.5;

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
