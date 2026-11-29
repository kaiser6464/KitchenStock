import { buildGeminiBody, parseGeminiResult, MODELS } from '../../supabase/functions/identify-item/logic';

test('request carries the image, today and a JSON schema', () => {
  const body = buildGeminiBody('QUJD', '2026-11-29');
  const parts = body.contents[0].parts;
  expect(parts[0].inline_data).toEqual({ mime_type: 'image/jpeg', data: 'QUJD' });
  expect(parts[1].text).toContain('2026-11-29');
  expect(body.generationConfig.responseMimeType).toBe('application/json');
  expect(body.generationConfig.responseSchema.required).toContain('name');
});

test('a good answer is cleaned up', () => {
  const r = parseGeminiResult({ candidates: [{ content: { parts: [{ text: JSON.stringify({
    name: 'Heinz Baked Beans', quantity: 415, unit: 'g', expiry_date: '2027-03-31', expiry_kind: 'best_before', confidence: 0.92,
  }) }] } }] });
  expect(r).toEqual({ ok: true, item: { name: 'Heinz Baked Beans', quantity: 415, unit: 'g', expiry_date: '2027-03-31', expiry_kind: 'best_before' }, confidence: 0.92 });
});

test('unknown units and bad dates are dropped, not trusted', () => {
  const r = parseGeminiResult({ candidates: [{ content: { parts: [{ text: JSON.stringify({
    name: 'Milk', quantity: 2, unit: 'pints', expiry_date: '31/12', expiry_kind: 'use_by', confidence: 0.8,
  }) }] } }] });
  expect(r).toEqual({ ok: true, item: { name: 'Milk', quantity: 1, unit: 'item', expiry_date: null, expiry_kind: 'none' }, confidence: 0.8 });
});

test('low confidence or no name → not identified', () => {
  const low = { candidates: [{ content: { parts: [{ text: JSON.stringify({ name: 'Something', confidence: 0.2 }) }] } }] };
  expect(parseGeminiResult(low)).toEqual({ ok: false, reason: 'unsure' });
  expect(parseGeminiResult({})).toEqual({ ok: false, reason: 'unsure' });
  expect(parseGeminiResult({ candidates: [{ content: { parts: [{ text: 'not json' }] } }] })).toEqual({ ok: false, reason: 'unsure' });
});

test('cheap models are tried first', () => {
  expect(MODELS[0]).toMatch(/lite/);
});

import { buildReceiptBody, parseReceiptResult } from '../../supabase/functions/identify-item/logic';

test('receipt request sends the file with its type and the space names', () => {
  const body = buildReceiptBody('UERG', 'application/pdf', '2026-11-29', ['Fridge', 'Tin Cupboard']);
  expect(body.contents[0].parts[0].inline_data).toEqual({ mime_type: 'application/pdf', data: 'UERG' });
  expect(body.contents[0].parts[1].text).toContain('Fridge, Tin Cupboard');
  expect(body.contents[0].parts[1].text).toMatch(/do not guess/i);
  expect(body.generationConfig.responseSchema.properties.items.type).toBe('ARRAY');
});

test('receipt lines are cleaned: bad units → item, unknown spaces dropped, no invented dates', () => {
  const r = parseReceiptResult({ candidates: [{ content: { parts: [{ text: JSON.stringify({ items: [
    { name: 'Semi Skimmed Milk', quantity: 2, unit: 'pints', expiry_date: null, is_food: true, space: 'Fridge' },
    { name: 'Double Cream', quantity: 600, unit: 'ml', expiry_date: '2026-12-06', expiry_kind: 'use_by', is_food: true, space: 'Fridge' },
    { name: 'Bag for life', quantity: 1, unit: 'item', expiry_date: 'soon', is_food: false, space: 'Garage' },
    { name: '', quantity: 1 },
  ] }) }] } }] }, ['Fridge', 'Tin Cupboard']);
  expect(r).toEqual({ ok: true, items: [
    { name: 'Semi Skimmed Milk', quantity: 2, unit: 'item', expiry_date: null, expiry_kind: 'none', is_food: true, space: 'Fridge', category: 'other' },
    { name: 'Double Cream', quantity: 600, unit: 'ml', expiry_date: '2026-12-06', expiry_kind: 'use_by', is_food: true, space: 'Fridge', category: 'other' },
    { name: 'Bag for life', quantity: 1, unit: 'item', expiry_date: null, expiry_kind: 'none', is_food: false, space: null, category: 'other' },
  ] });
});

test('an unreadable receipt is a clear failure', () => {
  expect(parseReceiptResult({ candidates: [{ content: { parts: [{ text: '{"items":[]}' }] } }] }, [])).toEqual({ ok: false, reason: 'unreadable' });
  expect(parseReceiptResult({}, [])).toEqual({ ok: false, reason: 'unreadable' });
});

test('receipt lines carry a food type and a tidy name; unknown types become other', () => {
  const body = buildReceiptBody('UERG', 'image/jpeg', '2026-11-29', ['Fridge']);
  expect(body.contents[0].parts[1].text).toMatch(/never copy the receipt.s abbreviations|never keep capitals/i);
  expect(body.generationConfig.responseSchema.properties.items.items.properties.category).toBeDefined();
  const r = parseReceiptResult({ candidates: [{ content: { parts: [{ text: JSON.stringify({ items: [
    { name: 'Yorkshire Puddings', category: 'bakery' }, { name: 'Mystery', category: 'gadgets' },
  ] }) }] } }] }, ['Fridge']);
  expect(r.ok && r.items.map((i) => i.category)).toEqual(['bakery', 'other']);
});

import { buildShelfBody, parseShelfResult } from '../../supabase/functions/identify-item/logic';

const known = [{ id: 'a1', name: 'Ground Cumin', quantity: 1, unit: 'jar' }, { id: 'b2', name: 'Chopped Tomatoes', quantity: 2, unit: 'tin' }];

test('shelf request sends every photo, the known items with ids, and asks for dates', () => {
  const body = buildShelfBody(['AAAA', 'BBBB'], '2026-11-29', known);
  const parts = body.contents[0].parts;
  expect(parts.filter((p: any) => p.inline_data)).toHaveLength(2);
  const text = parts.find((p: any) => p.text)!.text;
  expect(text).toContain('a1: Ground Cumin (1 jar)');
  expect(text).toMatch(/use-by or best-before/i);
  expect(body.generationConfig.responseSchema.properties.seen.type).toBe('ARRAY');
  expect(body.generationConfig.responseSchema.properties.new.type).toBe('ARRAY');
});

test('shelf answer: unknown ids dropped, counts and dates checked', () => {
  const r = parseShelfResult({ candidates: [{ content: { parts: [{ text: JSON.stringify({
    seen: [
      { id: 'b2', count: 3, expiry_date: '2028-09-30', expiry_kind: 'best_before' },
      { id: 'a1', count: null, expiry_date: '31/12', expiry_kind: 'best_before' },
      { id: 'zz', count: 1 },
    ],
    new: [{ name: 'Smoked Paprika', quantity: 1, unit: 'jar', expiry_date: '2027-06-01', expiry_kind: 'best_before', category: 'sauces_spices' }, { name: '' }],
  }) }] } }] }, known);
  expect(r).toEqual({ ok: true,
    seen: [
      { id: 'b2', count: 3, expiry_date: '2028-09-30', expiry_kind: 'best_before' },
      { id: 'a1', count: null, expiry_date: null, expiry_kind: 'none' },
    ],
    new: [{ name: 'Smoked Paprika', quantity: 1, unit: 'jar', expiry_date: '2027-06-01', expiry_kind: 'best_before', category: 'sauces_spices' }],
  });
});

test('a shelf answer with nothing in it is a clear failure', () => {
  expect(parseShelfResult({ candidates: [{ content: { parts: [{ text: '{"seen":[],"new":[]}' }] } }] }, known)).toEqual({ ok: false, reason: 'nothing_seen' });
  expect(parseShelfResult({}, known)).toEqual({ ok: false, reason: 'unreadable' });
});
