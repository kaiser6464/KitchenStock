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
