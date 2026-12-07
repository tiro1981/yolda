// Supabase klienti: sessiya brauzerda (localStorage) saqlanadi va avtomatik yangilanadi.
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '../config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'faol.auth' },
});
