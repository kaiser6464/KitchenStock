import { useEffect, useRef, useState } from 'react';

type Detector = { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> };
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'];
const BROKEN = 'The barcode reader isn’t working on this phone right now. Use “Type it in instead” below.';

async function makeDetector(): Promise<Detector> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Native = (window as any).BarcodeDetector;
  if (Native) return new Native({ formats: FORMATS });
  const { BarcodeDetector } = await import('barcode-detector/pure');
  return new BarcodeDetector({ formats: FORMATS as never[] });
}

export default function BarcodeScanner({ onDetected }: { onDetected(code: string): void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: number | undefined;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        stream = s;
        if (stopped) { s.getTracks().forEach((t) => t.stop()); return; }
        video.current!.srcObject = stream;
        await video.current!.play();
        let detector: Detector;
        try { detector = await makeDetector(); } catch { setError(BROKEN); return; }
        let failures = 0;
        const tick = async () => {
          if (stopped || !video.current) return;
          try {
            const found = await detector.detect(video.current);
            if (found[0]?.rawValue) { stopped = true; navigator.vibrate?.(60); onDetected(found[0].rawValue); return; }
            failures = 0;
          } catch {
            if (++failures >= 20) { setError(BROKEN); return; }
          }
          timer = window.setTimeout(tick, 250);
        };
        tick();
      } catch {
        setError('Couldn’t open the camera. Allow camera access for this app in Chrome’s site settings.');
      }
    })();
    return () => { stopped = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [onDetected]);

  return (
    <div className="scanner">
      {error ? <p className="error">{error}</p> : <video ref={video} playsInline muted />}
      {!error && <div className="scanner-frame" aria-hidden />}
    </div>
  );
}
