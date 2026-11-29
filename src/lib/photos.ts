import { supabase } from './supabase';

const BUCKET = 'kitchen-photos';
const MAX_EDGE = 800;

export async function shrink(file: File, maxEdge = MAX_EDGE): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Could not process photo'))), 'image/jpeg', 0.8));
}

export async function uploadItemPhoto(itemId: string, file: File): Promise<string> {
  const path = `${itemId}.jpg`;
  const blob = await shrink(file);
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
  if (error) throw new Error(error.message);
  return `storage:${path}`;
}

const cache = new Map<string, string>();

export async function resolvePhotoUrl(imageUrl: string | null): Promise<string | null> {
  if (!imageUrl) return null;
  if (!imageUrl.startsWith('storage:')) return imageUrl;
  const hit = cache.get(imageUrl);
  if (hit) return hit;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(imageUrl.slice(8), 3600);
  if (error || !data) return null;
  cache.set(imageUrl, data.signedUrl);
  return data.signedUrl;
}
