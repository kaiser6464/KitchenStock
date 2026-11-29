// Find a product photo by name from Open Food Facts' search service (free, no key).
// Returns null unless a result with a photo has a name that clearly matches.
const STOP = new Set(['and', 'the', 'of', 'with', 'in', 'a', '&']);
const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w && !STOP.has(w));

export function namesMatch(query: string, productName: string): boolean {
  const q = words(query);
  const p = words(productName);
  if (!q.length || !p.length) return false;
  const same = (a: string, b: string) => b.startsWith(a) || (b.length >= 4 && a.startsWith(b));
  const queryCovered = q.filter((w) => p.some((x) => same(w, x))).length / q.length;
  // The product's own name must be mostly about the same thing too (allowing for a brand or two).
  const productCovered = p.filter((x) => q.some((w) => same(w, x))).length / p.length;
  return queryCovered >= 0.6 && productCovered >= 0.35;
}

export async function findProductImage(query: string, timeoutMs = 6000): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const url = `https://search.openfoodfacts.org/search?page_size=10&fields=product_name,image_front_small_url&q=${encodeURIComponent(query.trim())}`;
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const json = await res.json();
    const hit = (json.hits ?? []).find(
      (p: { product_name?: string; image_front_small_url?: string }) => p.image_front_small_url && namesMatch(query, p.product_name ?? ''),
    );
    return hit?.image_front_small_url ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
