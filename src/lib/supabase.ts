import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  { db: { schema: 'kitchen' } },
);

export const NFC_BASE = 'https://kaiser6464.github.io/KitchenStock/#/c/';
