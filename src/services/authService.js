import { authRepository } from '../repositories/authRepository';
import { handleSupabaseError } from '../utils/errors';

class AuthService {
  onAuthStateChange(callback) {
    return authRepository.onAuthStateChange(callback);
  }

  async getCurrentSession() {
    try {
      const { data, error } = await authRepository.getSession();
      if (error) throw error;
      return data?.session ?? null;
    } catch (error) {
      handleSupabaseError(error, 'Failed to get session');
    }
  }

  async refreshSession() {
    try {
      const { data, error } = await authRepository.refreshSession();
      if (error) throw error;
      return data?.session ?? null;
    } catch (error) {
      handleSupabaseError(error, 'Failed to refresh session');
    }
  }

  async register(email, password, details = {}) {
    try {
      const { data, error } = await authRepository.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: window.location.origin + '/login',
          data: {
            username: details.username.trim(),
            display_name: (details.displayName || details.display_name || '').trim(),
          }
        }
      });

      if (error) throw error;

      return {
        user: data.user,
        session: data.session,
        requiresEmailVerification: !data.session && Boolean(data.user)
      };
    } catch (error) {
      // Keep the Auth error code for the form without logging the submitted email.
      const failure = new Error('Registration failed');
      failure.code = error.code || error.error_code;
      if (!failure.code && /^Email address .*is invalid/i.test(error.message)) {
        failure.code = 'email_address_invalid';
      }
      throw failure;
    }
  }

  async login(email, password) {
    const { data, error } = await authRepository.signInWithPassword({
      email: email.trim(),
      password
    });

    if (error) throw error;

    return data;
  }

  async logout(scope = 'global') {
    try {
      const { error } = await authRepository.signOut(scope);
      if (error) throw error;
      return true;
    } catch (error) {
      handleSupabaseError(error, 'Logout failed');
    }
  }

  async forgotPassword(email) {
    try {
      const { data, error } = await authRepository.resetPasswordForEmail(email, {
        redirectTo: new URL('/reset-password', window.location.origin).href,
      });
      if (error) throw error;
      return data;
    } catch (error) {
      handleSupabaseError(error, 'Password reset email failed');
    }
  }

  async resetPassword(newPassword) {
    try {
      const { data, error } = await authRepository.updateUser({ password: newPassword });
      if (error) throw error;
      return data;
    } catch (error) {
      handleSupabaseError(error, 'Password reset failed');
    }
  }

  async updatePassword(newPassword) {
    try {
      const { data, error } = await authRepository.updateUser({ password: newPassword });
      if (error) throw error;
      return data;
    } catch (error) {
      handleSupabaseError(error, 'Password update failed');
    }
  }

  async resendVerificationEmail(email) {
    const { data, error } = await authRepository.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin + '/login' }
    });
    if (error) throw error;
    return data;
  }
}

export const authService = new AuthService();
