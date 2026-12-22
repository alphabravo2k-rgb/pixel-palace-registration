import React, { createContext, useContext, useEffect, useState } from 'react';

import { getSupabase } from '../services/api/adapters/SupabaseRepository';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('login'); // 'login' | 'register' | 'forgot'

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      setLoading(false);
      return;
    }

    sb.auth.getSession().then(({ data: { session: currentSession } }) => {
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const openAuthModal = (tab = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
  };

  const signIn = async ({ email, password }) => {
    const sb = getSupabase();
    if (!sb) throw new Error('Authentication service is temporarily unavailable. Please try again later.');
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const signUp = async ({ email, password, username }) => {
    const sb = getSupabase();
    if (!sb) throw new Error('Authentication service is temporarily unavailable. Please try again later.');
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
          display_name: username,
        },
      },
    });
    if (error) throw error;
    return data;
  };

  const resetPassword = async (email) => {
    const sb = getSupabase();
    if (!sb) throw new Error('Authentication service is temporarily unavailable. Please try again later.');
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/`,
    });
    if (error) throw error;
  };

  const signOut = async () => {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.auth.signOut();
    if (error) throw error;
  };

  const signInWithDiscord = async () => {
    const sb = getSupabase();
    if (!sb) throw new Error('Authentication service is temporarily unavailable. Please try again later.');
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'discord',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    if (error) throw error;
  };

  const signInWithProvider = async (provider) => {
    const sb = getSupabase();
    if (!sb) throw new Error('Authentication service is temporarily unavailable. Please try again later.');
    const { error } = await sb.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    if (error) throw error;
  };

  const signInWithSteam = () => {
    const returnTo = `${window.location.origin}/profile`;
    const params = new URLSearchParams({
      'openid.ns': 'http://specs.openid.net/auth/2.0',
      'openid.mode': 'checkid_setup',
      'openid.return_to': returnTo,
      'openid.realm': window.location.origin,
      'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
      'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select',
    });
    window.location.href = `https://steamcommunity.com/openid/login?${params.toString()}`;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        authModalOpen,
        authModalTab,
        setAuthModalTab,
        openAuthModal,
        closeAuthModal,
        signIn,
        signUp,
        resetPassword,
        signOut,
        signInWithDiscord,
        signInWithProvider,
        signInWithSteam,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
