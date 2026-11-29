// Web NFC (Chrome on Android). Writes a single URL record to a sticker.
export function canWriteNfc(): boolean {
  return typeof window !== 'undefined' && 'NDEFReader' in window;
}

export async function writeSticker(url: string, cancel?: AbortSignal, timeoutMs = 30_000): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Reader = (window as any).NDEFReader;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  cancel?.addEventListener('abort', () => ctrl.abort(), { once: true });
  try {
    await new Reader().write({ records: [{ recordType: 'url', data: url }] }, { signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}
