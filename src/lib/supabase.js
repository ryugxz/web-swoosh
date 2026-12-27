import { createClient } from '@supabase/supabase-js';

const mode = import.meta.env.DEV && import.meta.env.VITE_DEV_ONLY_BACKEND;
const targets = {
  staging: 'https://sfchwssxxhxhaiccmxtk.supabase.co',
  local: 'http://127.0.0.1:54321',
};
export const previewDatabase = import.meta.env.DEV && !mode;
const supabaseUrl = !import.meta.env.DEV ? import.meta.env.VITE_SUPABASE_URL
  : previewDatabase ? window.location.origin + '/__dev_db' : targets[mode];
const supabaseAnonKey = !import.meta.env.DEV ? import.meta.env.VITE_SUPABASE_ANON_KEY
  : previewDatabase ? 'local-preview' : import.meta.env.VITE_DEV_ONLY_PUBLIC_KEY;
if (mode && (!Object.hasOwn(targets, mode) || !supabaseAnonKey || supabaseAnonKey.startsWith('sb_secret_'))) {
  throw new Error('Invalid development backend or missing public key');
}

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
