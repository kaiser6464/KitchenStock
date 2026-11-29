import { useEffect, useState } from 'react';
import { resolvePhotoUrl } from '../lib/photos';
import Icon from './Icon';

export const CATEGORY_ICON: Record<string, string> = {
  dairy: 'egg',
  meat: 'kebab_dining',
  fish: 'set_meal',
  veg: 'eco',
  fruit: 'nutrition',
  bakery: 'bakery_dining',
  frozen: 'ac_unit',
  tins: 'soup_kitchen',
  dry_goods: 'rice_bowl',
  snacks: 'cookie',
  desserts: 'icecream',
  drinks: 'local_drink',
  ready_meals: 'lunch_dining',
  sauces_spices: 'skillet',
  breakfast: 'breakfast_dining',
  other: 'grocery',
};

export default function ItemPhoto({ src, size = 48, category, alt = '' }: { src: string | null; size?: number; category?: string | null; alt?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    let live = true;
    setBroken(false);
    resolvePhotoUrl(src).then((u) => live && setUrl(u));
    return () => { live = false; };
  }, [src]);
  if (url && !broken)
    return <img className="photo" src={url} alt={alt} width={size} height={size} style={{ width: size, height: size }} onError={() => setBroken(true)} />;
  const cat = category && CATEGORY_ICON[category] ? category : 'other';
  return (
    <div className={`photo placeholder cat-${cat}`} style={{ width: size, height: size }} aria-hidden>
      <Icon name={CATEGORY_ICON[cat]} />
    </div>
  );
}
