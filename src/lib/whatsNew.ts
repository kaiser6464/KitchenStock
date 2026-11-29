// Shown once after each update. Add an entry when you bump the version in package.json.
export const WEB_VERSION: string = __APP_VERSION__;

export const WHATS_NEW: Record<string, { icon: string; title: string; text: string }[]> = {
  '1.1.0': [
    { icon: 'receipt_long', title: 'Product photos for receipts', text: 'Receipt items now get a product photo where one can be found, or a food-type icon.' },
    { icon: 'kitchen', title: 'Kitchen Stock is an app', text: 'Install it from the download link — updates will tell you when they’re ready.' },
  ],
};
