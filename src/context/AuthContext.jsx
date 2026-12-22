import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authService } from '../services/authService';
import { userService } from '../services/userService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const signingIn = useRef(false);
  const sessionVersion = useRef(0);
  const invalidateSession = useCallback(() => { sessionVersion.current++; }, []);
  const applySession = useCallback(async (session) => {
    const version = ++sessionVersion.current;
    const nextUser = session?.user ?? null;
    let nextProfile = null;
    try {
      if (nextUser) nextProfile = await userService.getProfile(nextUser.id);
    } catch (profileError) {
      if (version === sessionVersion.current) setError(profileError);
    }
    if (version !== sessionVersion.current) return;
    if (nextUser && (nextProfile?.id !== nextUser.id || nextProfile.role !== 'admin' || nextProfile.status !== 'active')) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      await authService.logout('local');
      return false;
    }
    setUser(nextUser);
    setProfile(nextProfile);
    setLoading(false);
    return Boolean(nextUser);
  }, []);

  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const session = await authService.getCurrentSession();
        if (active) await applySession(session);
      } catch (sessionError) {
        if (active) {
          setError(sessionError);
          setLoading(false);
        }
      }
    };
    void restore();

    const { data: { subscription } } = authService.onAuthStateChange((_event, session) => {
      if (_event === 'INITIAL_SESSION' || (_event === 'SIGNED_IN' && signingIn.current)) return;
      window.setTimeout(() => { if (active) void applySession(session); }, 0);
    });
    return () => {
      active = false;
      invalidateSession();
      subscription?.unsubscribe();
    };
  }, [applySession, invalidateSession]);

  const runAction = useCallback(async (action) => {
    setError(null);
    try { return await action(); } catch (actionError) { setError(actionError); throw actionError; }
  }, []);

  const login = useCallback(async (email, password) => runAction(async () => {
    signingIn.current = true;
    try {
      const data = await authService.login(email, password);
      if (!await applySession(data.session)) throw new Error('Admin access only');
      return data.user;
    } finally {
      signingIn.current = false;
    }
  }), [applySession, runAction]);


  const logout = useCallback(async () => runAction(async () => {
    await authService.logout();
    sessionVersion.current++;
    setUser(null);
    setProfile(null);
    setError(null);
    setLoading(false);
  }), [runAction]);

  const forgotPassword = useCallback((email) => runAction(() => authService.forgotPassword(email)), [runAction]);
  const resetPassword = useCallback((password) => runAction(() => authService.resetPassword(password)), [runAction]);
  const updatePassword = useCallback((password) => runAction(() => authService.updatePassword(password)), [runAction]);

  const updateProfile = useCallback((changes) => runAction(async () => {
    if (!user) throw new Error('Please sign in to update your profile.');
    const nextProfile = await userService.updateProfile(user.id, changes);
    setProfile(nextProfile);
    return nextProfile;
  }), [runAction, user]);

  const refreshSession = useCallback(() => runAction(async () => {
    const session = await authService.refreshSession();
    await applySession(session);
    return session;
  }), [applySession, runAction]);

  const getCurrentSession = useCallback(() => runAction(() => authService.getCurrentSession()), [runAction]);

  const value = useMemo(() => ({
    user,
    profile,
    loading,
    error,
    isAuthenticated: Boolean(user),
    isAdmin: profile?.id === user?.id && profile?.role === 'admin' && profile.status === 'active',
    login,
    logout,
    forgotPassword,
    resetPassword,
    updatePassword,
    updateProfile,
    refreshSession,
    getCurrentSession,
  }), [error, forgotPassword, loading, login, logout, profile, refreshSession, resetPassword, updatePassword, updateProfile, user, getCurrentSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}

