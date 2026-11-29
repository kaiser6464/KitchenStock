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

export interface ReceiptLine {
  name: string; quantity: number; unit: string; expiry_date: string | null;
  expiry_kind: 'use_by' | 'best_before' | 'none'; is_food: boolean; space: string | null; category?: string;
}
export type ReceiptResult = { ok: true; items: ReceiptLine[] } | { ok: false; reason: string };

// Receipts need more detail than product photos, so images are kept sharper (2000px). PDFs are sent as they are.
export async function identifyReceipt(file: File, spaces: string[]): Promise<ReceiptResult> {
  try {
    const pdf = file.type === 'application/pdf';
    if (pdf && file.size > 5_000_000) return { ok: false, reason: 'too_big' };
    const image = await toBase64(pdf ? file : await shrink(file, 2000));
    const { data, error } = await supabase.functions.invoke('identify-item', {
      body: { mode: 'receipt', image, mime: pdf ? 'application/pdf' : 'image/jpeg', spaces },
    });
    if (error) return { ok: false, reason: error.name === 'FunctionsFetchError' ? 'offline' : 'service' };
    return (data as ReceiptResult) ?? { ok: false, reason: 'service' };
  } catch {
    return { ok: false, reason: 'offline' };
  }
}

export interface KnownItem { id: string; name: string; quantity: number; unit: string }
export interface SeenItem { id: string; count: number | null; expiry_date: string | null; expiry_kind: 'use_by' | 'best_before' | 'none' }
export interface NewShelfItem { name: string; quantity: number; unit: string; expiry_date: string | null; expiry_kind: 'use_by' | 'best_before' | 'none'; category: string }
export type ShelfResult = { ok: true; seen: SeenItem[]; new: NewShelfItem[] } | { ok: false; reason: string };

// Cupboard photos are kept sharp enough to read labels and dates (1600px).
export async function identifyShelf(files: File[], known: KnownItem[]): Promise<ShelfResult> {
  try {
    const images = await Promise.all(files.slice(0, 6).map(async (f) => toBase64(await shrink(f, 1600))));
    const { data, error } = await supabase.functions.invoke('identify-item', { body: { mode: 'shelf', images, known } });
    if (error) return { ok: false, reason: error.name === 'FunctionsFetchError' ? 'offline' : 'service' };
    return (data as ShelfResult) ?? { ok: false, reason: 'service' };
  } catch {
    return { ok: false, reason: 'offline' };
  }
}
