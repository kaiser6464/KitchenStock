import { shrink } from './photos';
import { supabase } from './supabase';

export type Identified =
  | { ok: true; item: { name: string; quantity: number; unit: string; expiry_date: string | null; expiry_kind: 'use_by' | 'best_before' | 'none' }; confidence: number }
  | { ok: false; reason: string };

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function identifyPhoto(file: File): Promise<Identified> {
  try {
    const image = await toBase64(await shrink(file));
    const { data, error } = await supabase.functions.invoke('identify-item', { body: { image } });
    if (error) return { ok: false, reason: error.name === 'FunctionsFetchError' ? 'offline' : 'service' };
    if (!data) return { ok: false, reason: 'service' };
    return data as Identified;
  } catch {
    return { ok: false, reason: 'offline' };
  }
}
