import add from '@material-symbols/svg-400/rounded/add.svg?raw';
import barcodescanner from '@material-symbols/svg-400/rounded/barcode_scanner.svg?raw';
import edit from '@material-symbols/svg-400/rounded/edit.svg?raw';
import home from '@material-symbols/svg-400/rounded/home.svg?raw';
import kitchen from '@material-symbols/svg-400/rounded/kitchen.svg?raw';
import photocamera from '@material-symbols/svg-400/rounded/photo_camera.svg?raw';
import restaurantmenu from '@material-symbols/svg-400/rounded/restaurant.svg?raw';
import settings from '@material-symbols/svg-400/rounded/settings.svg?raw';
import arrowupward from '@material-symbols/svg-400/rounded/arrow_upward.svg?raw';
import arrowdownward from '@material-symbols/svg-400/rounded/arrow_downward.svg?raw';
import checklist from '@material-symbols/svg-400/rounded/checklist.svg?raw';
import receiptlong from '@material-symbols/svg-400/rounded/receipt_long.svg?raw';
import grocery from '@material-symbols/svg-400/rounded/grocery.svg?raw';
import homeFill from '@material-symbols/svg-400/rounded/home-fill.svg?raw';
import kitchenFill from '@material-symbols/svg-400/rounded/kitchen-fill.svg?raw';
import restaurantmenuFill from '@material-symbols/svg-400/rounded/restaurant-fill.svg?raw';
import settingsFill from '@material-symbols/svg-400/rounded/settings-fill.svg?raw';

// Only the icons the app uses, bundled as tiny inline SVGs (no 5 MB icon font).
const ICONS: Record<string, string> = {
  add: add,
  barcode_scanner: barcodescanner,
  edit: edit,
  home: home,
  kitchen: kitchen,
  photo_camera: photocamera,
  restaurant_menu: restaurantmenu,
  settings: settings,
  arrow_upward: arrowupward,
  arrow_downward: arrowdownward,
  checklist: checklist,
  grocery: grocery,
  receipt_long: receiptlong,
  'home-fill': homeFill,
  'kitchen-fill': kitchenFill,
  'restaurant_menu-fill': restaurantmenuFill,
  'settings-fill': settingsFill,
};

export default function Icon({ name, filled }: { name: string; filled?: boolean }) {
  const svg = (filled && ICONS[`${name}-fill`]) || ICONS[name];
  if (!svg) return null;
  return <span className="icon" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />;
}
