// Supabase Edge Function: identify a grocery item from a photo using Gemini.
// Only signed-in household members may call it. Always answers 200 with {ok:false, reason} on failure
// so the app can fall back to "To identify".
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { buildGeminiBody, buildReceiptBody, buildShelfBody, MODELS, parseGeminiResult, parseReceiptResult, parseShelfResult, type KnownItem } from './logic.ts';

const CORS = {
  'Access-Control-Allow-Origin': 'https://kaiser6464.github.io',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, reason: 'method' }, 405);

  const auth = req.headers.get('Authorization') ?? '';
  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
    db: { schema: 'kitchen' },
  });
  const { data: member, error: memberErr } = await client.rpc('is_member');
  if (memberErr || member !== true) return json({ ok: false, reason: 'forbidden' }, 403);

  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return json({ ok: false, reason: 'not_configured' });

  // deno-lint-ignore no-explicit-any
  let input: any;
  try {
    input = await req.json();
    if (input.mode === 'shelf') {
      const imgs = input.images;
      if (!Array.isArray(imgs) || imgs.length < 1 || imgs.length > 6) throw new Error('bad images');
      if (imgs.some((i: unknown) => typeof i !== 'string' || i.length < 100 || i.length > 3_000_000)) throw new Error('bad image');
    } else {
      const max = input.mode === 'receipt' ? 8_000_000 : 4_000_000;
      if (typeof input.image !== 'string' || input.image.length < 100 || input.image.length > max) throw new Error('bad image');
    }
    if (input.mode === 'receipt' && !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(input.mime)) throw new Error('bad type');
  } catch {
    return json({ ok: false, reason: 'bad_request' }, 400);
  }

  const today = new Date().toISOString().slice(0, 10);
  const receipt = input.mode === 'receipt';
  const spaces: string[] = Array.isArray(input.spaces) ? input.spaces.filter((s: unknown) => typeof s === 'string').slice(0, 50) : [];
  const shelf = input.mode === 'shelf';
  // deno-lint-ignore no-explicit-any
  const known: KnownItem[] = (Array.isArray(input.known) ? input.known : []).slice(0, 200).filter((k: any) => typeof k?.id === 'string' && typeof k?.name === 'string')
    // deno-lint-ignore no-explicit-any
    .map((k: any) => ({ id: k.id, name: k.name.slice(0, 120), quantity: Number(k.quantity) || 0, unit: String(k.unit ?? '').slice(0, 10) }));
  const body = JSON.stringify(
    shelf ? buildShelfBody(input.images, today, known)
      : receipt ? buildReceiptBody(input.image, input.mime, today, spaces)
      : buildGeminiBody(input.image, today));
  const preferred = Deno.env.get('GEMINI_MODEL');
  const models = preferred ? [preferred, ...MODELS.filter((m) => m !== preferred)] : MODELS;
  let lastReason = 'unavailable';

  for (const model of models) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body,
    });
    if (res.ok) {
      const out = await res.json();
      return json({ ...(shelf ? parseShelfResult(out, known) : receipt ? parseReceiptResult(out, spaces) : parseGeminiResult(out)), model });
    }
    lastReason = res.status === 429 ? 'quota' : `gemini_${res.status}`;
    console.log(`identify-item: ${model} → ${res.status}`);
    if (res.status === 401 || res.status === 403) break; // bad key: no point trying other models
  }
  return json({ ok: false, reason: lastReason });
});
