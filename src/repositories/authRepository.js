import { supabase } from '../lib/supabase';

export const authRepository = {
  signInWithPassword: (credentials) => supabase.auth.signInWithPassword(credentials),
  signUp: (credentials) => supabase.auth.signUp(credentials),
  signOut: (scope) => supabase.auth.signOut({ scope }),
  resetPasswordForEmail: (email, options) => supabase.auth.resetPasswordForEmail(email, options),
  updateUser: (attributes) => supabase.auth.updateUser(attributes),
  resend: (payload) => supabase.auth.resend(payload),
  getUser: () => supabase.auth.getUser(),
  getSession: () => supabase.auth.getSession(),
  refreshSession: () => supabase.auth.refreshSession(),
  onAuthStateChange: (callback) => supabase.auth.onAuthStateChange(callback),
};
