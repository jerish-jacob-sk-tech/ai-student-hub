import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchMyProfile, updateMyProfile } from '../lib/api';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

function formatAuthError(error) {
  if (!error) return 'An unexpected authentication error occurred.';
  const message = error.message || String(error);
  if (message.toLowerCase().includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (message.toLowerCase().includes('email not confirmed')) {
    return 'Please confirm your email address before signing in.';
  }
  if (message.toLowerCase().includes('user already registered')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  return message;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const loadProfile = useCallback(async (activeSession) => {
    if (!activeSession?.access_token || !activeSession?.user) {
      setProfile(null);
      return null;
    }

    try {
      const backendProfile = await fetchMyProfile(activeSession.access_token);
      setProfile(backendProfile);
      return backendProfile;
    } catch {
      // Fallback to direct RLS-protected Supabase query if backend is offline
      if (!supabase) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, department, college, avatar_url, created_at')
        .eq('id', activeSession.user.id)
        .maybeSingle();

      if (!error && data) {
        setProfile(data);
        return data;
      }
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setAuthError(formatAuthError(error));
        }
        const currentSession = data?.session ?? null;
        setSession(currentSession);
        setUser(currentSession?.user ?? null);
        if (currentSession) {
          await loadProfile(currentSession);
        }
        if (mounted) setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession) {
        await loadProfile(nextSession);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signUp = useCallback(async ({ email, password, fullName, department, college }) => {
    if (!supabase) {
      const msg = 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env.';
      setAuthError(msg);
      return { error: msg };
    }

    setAuthError('');
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          department,
          college,
        },
      },
    });

    if (error) {
      const msg = formatAuthError(error);
      setAuthError(msg);
      return { error: msg };
    }

    return { data, needsEmailConfirmation: !data.session };
  }, []);

  const signIn = useCallback(async ({ email, password }) => {
    if (!supabase) {
      const msg = 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env.';
      setAuthError(msg);
      return { error: msg };
    }

    setAuthError('');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      const msg = formatAuthError(error);
      setAuthError(msg);
      return { error: msg };
    }

    return { data };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    setAuthError('');
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(formatAuthError(error));
    }
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  const saveProfile = useCallback(
    async (updates) => {
      if (!session?.access_token || !user) {
        throw new Error('You must be signed in to update your profile.');
      }
      try {
        const updated = await updateMyProfile(session.access_token, updates);
        setProfile(updated);
        return updated;
      } catch {
        if (!supabase) throw new Error('Unable to update profile.');
        const { data, error } = await supabase
          .from('profiles')
          .update(updates)
          .eq('id', user.id)
          .select('id, full_name, email, department, college, avatar_url, created_at')
          .single();

        if (error) throw new Error(error.message);
        setProfile(data);
        return data;
      }
    },
    [session, user]
  );

  const clearError = useCallback(() => setAuthError(''), []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        authError,
        isConfigured: isSupabaseConfigured,
        signUp,
        signIn,
        signOut,
        saveProfile,
        refreshProfile: () => loadProfile(session),
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
