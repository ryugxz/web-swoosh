import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.DEV ? window.location.origin + '/__dev_db' : import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.DEV ? 'local-preview' : import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * Shared Supabase client. Database, Auth, and Storage operations belong in
 * repositories; React components must not import this module directly.
 */
export const supabase = createClient(supabaseUrl || 'https://placeholder.supabase.co', supabaseAnonKey || 'placeholder-anon-key', {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});
