// Supabase Edge Function: identify a grocery item from a photo using Gemini.
// Only signed-in household members may call it. Always answers 200 with {ok:false, reason} on failure
// so the app can fall back to "To identify".
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { buildGeminiBody, MODELS, parseGeminiResult } from './logic.ts';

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

  let image: string;
  try {
    image = (await req.json()).image;
    if (typeof image !== 'string' || image.length < 100 || image.length > 4_000_000) throw new Error('bad image');
  } catch {
    return json({ ok: false, reason: 'bad_request' }, 400);
  }

  const today = new Date().toISOString().slice(0, 10);
  const body = JSON.stringify(buildGeminiBody(image, today));
  const preferred = Deno.env.get('GEMINI_MODEL');
  const models = preferred ? [preferred, ...MODELS.filter((m) => m !== preferred)] : MODELS;
  let lastReason = 'unavailable';

  for (const model of models) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body,
    });
    if (res.ok) return json({ ...parseGeminiResult(await res.json()), model });
    lastReason = res.status === 429 ? 'quota' : `gemini_${res.status}`;
    console.log(`identify-item: ${model} → ${res.status}`);
    if (res.status === 401 || res.status === 403) break; // bad key: no point trying other models
  }
  return json({ ok: false, reason: lastReason });
});
