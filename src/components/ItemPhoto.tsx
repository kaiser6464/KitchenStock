import { useEffect, useState } from 'react';
import { resolvePhotoUrl } from '../lib/photos';
import Icon from './Icon';

export default function ItemPhoto({ src, size = 48 }: { src: string | null; size?: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    resolvePhotoUrl(src).then((u) => live && setUrl(u));
    return () => { live = false; };
  }, [src]);
  return url ? (
    <img className="photo" src={url} alt="" width={size} height={size} style={{ width: size, height: size }} />
  ) : (
    <div className="photo placeholder" style={{ width: size, height: size }} aria-hidden><Icon name="grocery" /></div>
  );
}
