import { vi, afterEach } from 'vitest';
import { findProductImage, namesMatch } from './productImage';
afterEach(() => vi.restoreAllMocks());

const reply = (hits: object[]) => new Response(JSON.stringify({ hits }));

test('returns the first matching product with a photo', async () => {
  const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(reply([
    { product_name: 'Yorkshire Pudding', image_front_small_url: '' },
    { product_name: 'Aunt Bessie’s Yorkshire Puddings', image_front_small_url: 'https://images.openfoodfacts.org/yp.jpg' },
  ]));
  expect(await findProductImage('Yorkshire Puddings')).toBe('https://images.openfoodfacts.org/yp.jpg');
  expect(String(f.mock.calls[0][0])).toContain('search.openfoodfacts.org/search?');
  expect(String(f.mock.calls[0][0])).toContain('q=Yorkshire%20Puddings');
});

test('a photo of something else is not used', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(reply([
    { product_name: 'Tesco family pack irish ham', image_front_small_url: 'https://images.openfoodfacts.org/ham.jpg' },
    { product_name: '', image_front_small_url: 'https://images.openfoodfacts.org/blank.jpg' },
  ]));
  expect(await findProductImage('Family Crumble')).toBeNull();
});

test('namesMatch needs most of the words', () => {
  expect(namesMatch('Semi Skimmed Milk', 'Cravendale Semi-Skimmed Milk 2L')).toBe(true);
  expect(namesMatch('Unsweetened Soya Milk', 'Soya Unsweetened')).toBe(true);
  expect(namesMatch('Broccoli', 'Brócoli')).toBe(false);
  expect(namesMatch('Family Crumble', 'family pack irish ham')).toBe(false);
  expect(namesMatch('Family Crumble', 'Tesco family pack crumbled irish ham')).toBe(false);
  expect(namesMatch('Yorkshire Puddings', 'Aunt Bessie’s Yorkshire Puddings')).toBe(true);
});

test('nothing found, a bad answer or no signal → null', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(reply([]));
  expect(await findProductImage('Zzz')).toBeNull();
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('oops', { status: 503 }));
  expect(await findProductImage('Milk')).toBeNull();
  vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('offline'));
  expect(await findProductImage('Milk')).toBeNull();
});
