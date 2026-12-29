import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { backend } from '../lib/backend';
import type { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  isSupabaseMode: boolean;
  signIn: (identifier: string, password: string, rememberMe?: boolean) => Promise<void>;
  signUp: (email: string, username: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<string>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    backend
      .getCurrentSession()
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (identifier: string, password: string, rememberMe = true) => {
    const profile = await backend.signIn({ identifier, password, rememberMe });
    setUser(profile);
  }, []);

  const signUp = useCallback(async (email: string, username: string, password: string) => {
    const profile = await backend.signUp({ email, username, password });
    setUser(profile);
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    return backend.requestPasswordReset(email);
  }, []);

  const signOut = useCallback(async () => {
    await backend.signOut();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isSupabaseMode: backend.isSupabaseMode,
        signIn,
        signUp,
        requestPasswordReset,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
