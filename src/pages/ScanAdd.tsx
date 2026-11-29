import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import BarcodeScanner from '../components/BarcodeScanner';
import { lookupBarcode } from '../lib/barcode';

export default function ScanAdd() {
  const nav = useNavigate();
  const { search } = useLocation();
  const [looking, setLooking] = useState<string | null>(null);

  const onDetected = useCallback(async (code: string) => {
    setLooking(code);
    const p = await lookupBarcode(code);
    nav(`/item/new${search}`, {
      replace: true,
      state: p
        ? { prefill: { name: p.name, quantity: p.quantity, unit: p.unit, image_url: p.image_url, barcode: code } }
        : { prefill: { barcode: code }, newProduct: true },
    });
  }, [nav, search]);

  return (
    <section className="stack">
      <h1>Scan barcode</h1>
      {looking ? <p className="muted">Looking up {looking}…</p> : <BarcodeScanner onDetected={onDetected} />}
      <p className="muted small">Point the camera at the barcode. Hold steady about a hand’s width away.</p>
      <Link className="button" to={`/item/new${search}`}>Type it in instead</Link>
    </section>
  );
}
