import { vi, beforeEach } from 'vitest';

const db = vi.hoisted(() => ({ row: null as unknown, upserts: [] as unknown[] }));
vi.mock('./supabase', () => ({
  supabase: {
    from: () => {
      const b: any = {
        select: () => b, eq: () => b,
        maybeSingle: async () => ({ data: db.row, error: null }),
        upsert: async (p: unknown) => { db.upserts.push(p); return { error: null }; },
      };
      return b;
    },
  },
}));
import { lookupBarcode, parsePackSize, rememberProduct } from './barcode';

beforeEach(() => { db.row = null; db.upserts = []; vi.restoreAllMocks(); });

test('parsePackSize reads common pack sizes', () => {
  expect(parsePackSize('400 g')).toEqual({ quantity: 400, unit: 'g' });
  expect(parsePackSize('1.5L')).toEqual({ quantity: 1.5, unit: 'l' });
  expect(parsePackSize('500ml')).toEqual({ quantity: 500, unit: 'ml' });
  expect(parsePackSize('1,7 kg')).toEqual({ quantity: 1.7, unit: 'kg' });
  expect(parsePackSize('6 x 25g')).toEqual({ quantity: 6, unit: 'pack' });
  expect(parsePackSize('')).toEqual({ quantity: 1, unit: 'item' });
  expect(parsePackSize('2 pieces')).toEqual({ quantity: 1, unit: 'item' });
});

test('a remembered barcode wins without calling Open Food Facts', async () => {
  db.row = { barcode: '5000', name: 'Heinz Beans', quantity: 1, unit: 'tin', image_url: null, source: 'manual' };
  const f = vi.spyOn(globalThis, 'fetch');
  expect(await lookupBarcode('5000')).toMatchObject({ name: 'Heinz Beans', unit: 'tin', source: 'manual' });
  expect(f).not.toHaveBeenCalled();
});

test('Open Food Facts fills in name, size and photo', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
    status: 1, product: { product_name: 'Double Cream', brands: 'Ocado', quantity: '600 ml', image_front_small_url: 'https://img/off.jpg' },
  })));
  const p = await lookupBarcode('5010');
  expect(p).toEqual({ barcode: '5010', name: 'Ocado Double Cream', quantity: 600, unit: 'ml', image_url: 'https://img/off.jpg', source: 'openfoodfacts' });
  expect(db.upserts).toHaveLength(1);
});

test('unknown barcode or no signal → null', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ status: 0 })));
  expect(await lookupBarcode('999')).toBeNull();
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));
  expect(await lookupBarcode('999')).toBeNull();
});

test('rememberProduct stores what the person typed', async () => {
  await rememberProduct({ barcode: '777', name: 'Local Bread', quantity: 1, unit: 'item', image_url: null, source: 'manual' });
  expect(db.upserts[0]).toMatchObject({ barcode: '777', name: 'Local Bread', source: 'manual' });
});
