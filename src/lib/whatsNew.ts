// Shown once after each update. Add an entry when you bump the version in package.json.
export const WEB_VERSION: string = __APP_VERSION__;

export const WHATS_NEW: Record<string, { icon: string; title: string; text: string }[]> = {
  '1.5.0': [
    { icon: 'restaurant_menu', title: 'Cooking view', text: 'Tap any meal to see what you need, tick things off, then follow it one step per page. Swipe or use Next, and the screen stays on while you cook. The pencil still edits the meal.' },
  ],
  '1.4.0': [
    { icon: 'shopping_cart', title: 'Better shopping list', text: 'Quantities with − / +, tap an item to edit or delete it, and adding something already on the list just bumps the amount.' },
    { icon: 'add', title: 'Household essentials', text: 'Toilet roll, bin bags, washing-up liquid and more in one tap, kept in their own Household section.' },
  ],
  '1.3.0': [
    { icon: 'restaurant', title: 'Edit the meal plan', text: 'Breakfast, lunch, dinner and snacks for both of you. Tap any meal to change it, or + Add to fill a gap.' },
    { icon: 'star', title: 'Favourite meals', text: 'Tap ☆ on a meal to save it, then “Pick from favourites” when planning another week.' },
    { icon: 'shopping_cart', title: 'Shared shopping list', text: 'The new Shop tab updates on both phones instantly — tick things off as you go.' },
  ],
  '1.2.0': [
    { icon: 'photo_camera', title: 'Scan a cupboard', text: 'In a stock take, tap “Scan with photos”: snap up to 6 photos and it checks what’s there against your list, including use-by dates it can read.' },
    { icon: 'nfc', title: 'Easier sticker writing', text: 'Writing a sticker now shows a clear prompt where you’re looking, with Cancel and Try again.' },
  ],
  '1.1.0': [
    { icon: 'receipt_long', title: 'Product photos for receipts', text: 'Receipt items now get a product photo where one can be found, or a food-type icon.' },
    { icon: 'kitchen', title: 'Kitchen Stock is an app', text: 'Install it from the download link — updates will tell you when they’re ready.' },
  ],
};
