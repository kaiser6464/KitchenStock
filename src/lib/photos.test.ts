import { vi } from 'vitest';
const createSignedUrl = vi.fn().mockResolvedValue({ data: { signedUrl: 'https://signed/abc' }, error: null });
vi.mock('./supabase', () => ({ supabase: { storage: { from: () => ({ createSignedUrl }) } } }));
import { resolvePhotoUrl } from './photos';

test('http URLs pass through unchanged', async () => {
  expect(await resolvePhotoUrl('https://ocado.com/x.jpg')).toBe('https://ocado.com/x.jpg');
});
test('storage paths become a 1-hour signed URL', async () => {
  expect(await resolvePhotoUrl('storage:abc.jpg')).toBe('https://signed/abc');
  expect(createSignedUrl).toHaveBeenCalledWith('abc.jpg', 3600);
});
test('null stays null', async () => {
  expect(await resolvePhotoUrl(null)).toBeNull();
});
