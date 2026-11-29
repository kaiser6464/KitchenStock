import { vi, afterEach } from 'vitest';
import { canWriteNfc, writeSticker } from './nfc';

afterEach(() => { delete (window as any).NDEFReader; });

test('no Web NFC → cannot write', () => {
  expect(canWriteNfc()).toBe(false);
});

test('writes a single URL record', async () => {
  const write = vi.fn().mockResolvedValue(undefined);
  (window as any).NDEFReader = class { write = write; };
  expect(canWriteNfc()).toBe(true);
  await writeSticker('https://kaiser6464.github.io/KitchenStock/#/c/fridge');
  expect(write).toHaveBeenCalledWith({ records: [{ recordType: 'url', data: 'https://kaiser6464.github.io/KitchenStock/#/c/fridge' }] }, expect.anything());
});

test('an outside signal can cancel the write', async () => {
  let seen!: AbortSignal;
  (window as any).NDEFReader = class { write(_m: unknown, o: { signal: AbortSignal }) { seen = o.signal; return new Promise(() => {}); } };
  const ctrl = new AbortController();
  writeSticker('https://x', ctrl.signal);
  ctrl.abort();
  expect(seen.aborted).toBe(true);
});
