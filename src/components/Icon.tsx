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
import download from '@material-symbols/svg-400/rounded/download.svg?raw';
import nfcI from '@material-symbols/svg-400/rounded/nfc.svg?raw';
import checkI from '@material-symbols/svg-400/rounded/check_circle.svg?raw';
import errorI from '@material-symbols/svg-400/rounded/error.svg?raw';
import starI from '@material-symbols/svg-400/rounded/star.svg?raw';
import starFillI from '@material-symbols/svg-400/rounded/star-fill.svg?raw';
import chevL from '@material-symbols/svg-400/rounded/chevron_left.svg?raw';
import chevR from '@material-symbols/svg-400/rounded/chevron_right.svg?raw';
import cartI from '@material-symbols/svg-400/rounded/shopping_cart.svg?raw';
import cartFillI from '@material-symbols/svg-400/rounded/shopping_cart-fill.svg?raw';
import grocery from '@material-symbols/svg-400/rounded/grocery.svg?raw';
import homeFill from '@material-symbols/svg-400/rounded/home-fill.svg?raw';
import kitchenFill from '@material-symbols/svg-400/rounded/kitchen-fill.svg?raw';
import restaurantmenuFill from '@material-symbols/svg-400/rounded/restaurant-fill.svg?raw';
import timerI from '@material-symbols/svg-400/rounded/timer.svg?raw';
import closeI from '@material-symbols/svg-400/rounded/close.svg?raw';
import scheduleI from '@material-symbols/svg-400/rounded/schedule.svg?raw';
import lightbulbI from '@material-symbols/svg-400/rounded/lightbulb.svg?raw';
import arrowBackI from '@material-symbols/svg-400/rounded/arrow_back.svg?raw';
import arrowFwdI from '@material-symbols/svg-400/rounded/arrow_forward.svg?raw';
import settingsFill from '@material-symbols/svg-400/rounded/settings-fill.svg?raw';

import i_ac_unit from '@material-symbols/svg-400/rounded/ac_unit.svg?raw';
import i_bakery_dining from '@material-symbols/svg-400/rounded/bakery_dining.svg?raw';
import i_breakfast_dining from '@material-symbols/svg-400/rounded/breakfast_dining.svg?raw';
import i_cookie from '@material-symbols/svg-400/rounded/cookie.svg?raw';
import i_eco from '@material-symbols/svg-400/rounded/eco.svg?raw';
import i_egg from '@material-symbols/svg-400/rounded/egg.svg?raw';
import i_icecream from '@material-symbols/svg-400/rounded/icecream.svg?raw';
import i_kebab_dining from '@material-symbols/svg-400/rounded/kebab_dining.svg?raw';
import i_local_drink from '@material-symbols/svg-400/rounded/local_drink.svg?raw';
import i_lunch_dining from '@material-symbols/svg-400/rounded/lunch_dining.svg?raw';
import i_nutrition from '@material-symbols/svg-400/rounded/nutrition.svg?raw';
import i_rice_bowl from '@material-symbols/svg-400/rounded/rice_bowl.svg?raw';
import i_set_meal from '@material-symbols/svg-400/rounded/set_meal.svg?raw';
import i_skillet from '@material-symbols/svg-400/rounded/skillet.svg?raw';
import i_soup_kitchen from '@material-symbols/svg-400/rounded/soup_kitchen.svg?raw';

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
  star: starI,
  'star-fill': starFillI,
  chevron_left: chevL,
  chevron_right: chevR,
  shopping_cart: cartI,
  'shopping_cart-fill': cartFillI,
  nfc: nfcI,
  check: checkI,
  error: errorI,
  download: download,
  close: closeI,
  timer: timerI,
  schedule: scheduleI,
  lightbulb: lightbulbI,
  arrow_back: arrowBackI,
  arrow_forward: arrowFwdI,
  receipt_long: receiptlong,
  ac_unit: i_ac_unit,
  bakery_dining: i_bakery_dining,
  breakfast_dining: i_breakfast_dining,
  cookie: i_cookie,
  eco: i_eco,
  egg: i_egg,
  icecream: i_icecream,
  kebab_dining: i_kebab_dining,
  local_drink: i_local_drink,
  lunch_dining: i_lunch_dining,
  nutrition: i_nutrition,
  rice_bowl: i_rice_bowl,
  set_meal: i_set_meal,
  skillet: i_skillet,
  soup_kitchen: i_soup_kitchen,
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
