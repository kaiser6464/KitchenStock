import { supabase } from './supabase';

export interface ProductInfo {
  barcode: string;
  name: string;
  quantity: number;
  unit: string;
  image_url: string | null;
  source: 'openfoodfacts' | 'manual' | 'photo';
}

const UNIT_MAP: Record<string, string> = { g: 'g', gr: 'g', kg: 'kg', ml: 'ml', cl: 'cl', l: 'l', ltr: 'l', litre: 'l' };

export function parsePackSize(text: string | undefined | null): { quantity: number; unit: string } {
  const t = (text ?? '').toLowerCase().trim();
  if (/^\d+\s*[x×]\s*\d/.test(t)) return { quantity: Number(t.match(/^\d+/)![0]), unit: 'pack' };
  const m = t.match(/^(\d+(?:[.,]\d+)?)\s*([a-z]+)/);
  if (m) {
    const n = Number(m[1].replace(',', '.'));
    const u = UNIT_MAP[m[2]];
    if (u === 'cl') return { quantity: n * 10, unit: 'ml' };
    if (u && n > 0) return { quantity: n, unit: u };
  }
  return { quantity: 1, unit: 'item' };
}

export async function rememberProduct(p: ProductInfo): Promise<void> {
  await supabase.from('products').upsert({ ...p, updated_at: new Date().toISOString() });
}

export async function lookupBarcode(code: string): Promise<ProductInfo | null> {
  const { data } = await supabase.from('products').select('*').eq('barcode', code).maybeSingle();
  if (data) return data as ProductInfo;
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,quantity,image_front_small_url`,
    );
    const json = await res.json();
    if (json.status !== 1 || !json.product?.product_name) return null;
    const p = json.product;
    const brand = (p.brands ?? '').split(',')[0].trim();
    const name = brand && !p.product_name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${p.product_name}` : p.product_name;
    const info: ProductInfo = { barcode: code, name, ...parsePackSize(p.quantity), image_url: p.image_front_small_url ?? null, source: 'openfoodfacts' };
    await rememberProduct(info);
    return info;
  } catch {
    return null;
  }
}
