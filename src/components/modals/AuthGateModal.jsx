import { ArrowRight, KeyRound, Lock, Mail, ShieldCheck,User, X } from 'lucide-react';
import React, { useEffect,useState } from 'react';
import toast from 'react-hot-toast';

import { useAuth } from '../../context/AuthContext';

export const AuthGateModal = () => {
  const {
    authModalOpen,
    authModalTab,
    setAuthModalTab,
    closeAuthModal,
    signIn,
    signUp,
    resetPassword,
    signInWithDiscord,
    signInWithProvider,
    signInWithSteam,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'error' | 'success', message: string }

  useEffect(() => {
    if (!authModalOpen) {
      setPassword('');
      setConfirmPassword('');
      setFeedback(null);
    }
  }, [authModalOpen]);

  useEffect(() => {
    setFeedback(null);
  }, [authModalTab]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      if (authModalTab === 'login') {
        await signIn({ email: email.trim(), password });
        toast.success('Welcome back to Pixel Palace!');
        closeAuthModal();
      } else if (authModalTab === 'register') {
        if (!username.trim() || username.trim().length < 2) {
          const msg = 'Please enter a player IGN (at least 2 characters).';
          setFeedback({ type: 'error', message: msg });
          toast.error(msg);
          setSubmitting(false);
          return;
        }
        if (password.length < 6) {
          const msg = 'Password must be at least 6 characters.';
          setFeedback({ type: 'error', message: msg });
          toast.error(msg);
          setSubmitting(false);
          return;
        }
        if (password !== confirmPassword) {
          const msg = 'Passwords do not match.';
          setFeedback({ type: 'error', message: msg });
          toast.error(msg);
          setSubmitting(false);
          return;
        }
        await signUp({
          email: email.trim(),
          password,
          username: username.trim(),
        });
        const msg = 'Account created! Check your email to verify your account.';
        setFeedback({ type: 'success', message: msg });
        toast.success(msg);
      } else if (authModalTab === 'forgot') {
        await resetPassword(email.trim());
        const msg = 'Password reset link sent! Check your inbox.';
        setFeedback({ type: 'success', message: msg });
        toast.success(msg);
      }
    } catch (err) {
      const msg = err?.message || 'Authentication failed. Please try again.';
      setFeedback({ type: 'error', message: msg });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={closeAuthModal}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-2xl text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close authentication modal"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white transition"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-esports-accent/15 border border-esports-accent/30 text-esports-accent">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-heading font-bold uppercase tracking-wider">
              {authModalTab === 'login' && 'Player Login'}
              {authModalTab === 'register' && 'Create Player Account'}
              {authModalTab === 'forgot' && 'Reset Password'}
            </h2>
            <p className="text-xs text-gray-400">
              {authModalTab === 'login' && 'Sign in to access scrims, stats & tournaments'}
              {authModalTab === 'register' && 'Join Pixel Palace as an individual competitor'}
              {authModalTab === 'forgot' && 'We will send a recovery link to your email'}
            </p>
          </div>
        </div>

        {authModalTab !== 'forgot' && (
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-white/5 p-1 border border-white/10">
            <button
              type="button"
              onClick={() => setAuthModalTab('login')}
              className={`rounded-lg py-2 text-xs font-bold uppercase tracking-wider transition ${
                authModalTab === 'login'
                  ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black font-black shadow'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setAuthModalTab('register')}
              className={`rounded-lg py-2 text-xs font-bold uppercase tracking-wider transition ${
                authModalTab === 'register'
                  ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black font-black shadow'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Register
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {feedback && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                feedback.type === 'error'
                  ? 'border-red-500/40 bg-red-500/10 text-red-300'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {feedback.message}
            </div>
          )}
          {authModalTab === 'register' && (
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-300">
                Player IGN / Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. s1mple"
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-300">
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="player@pixelpalace.gg"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
              />
            </div>
          </div>

          {authModalTab !== 'forgot' && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-300">
                  Password
                </label>
                {authModalTab === 'login' && (
                  <button
                    type="button"
                    onClick={() => setAuthModalTab('forgot')}
                    className="text-xs text-esports-accent hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                />
              </div>
            </div>
          )}

          {authModalTab === 'register' && (
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-300">
                Confirm Password
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-2.5 text-sm font-black uppercase tracking-wider text-black transition hover:brightness-110 disabled:opacity-50"
          >
            {submitting
              ? 'Processing...'
              : authModalTab === 'login'
              ? 'Sign In'
              : authModalTab === 'register'
              ? 'Create Account'
              : 'Send Reset Link'}
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </button>

          {authModalTab === 'forgot' && (
            <button
              type="button"
              onClick={() => setAuthModalTab('login')}
              className="w-full text-center text-xs text-gray-400 hover:text-white transition"
            >
              Back to Login
            </button>
          )}
        </form>

        {authModalTab !== 'forgot' && (
          <div className="mt-5">
            <div className="relative mb-4 flex items-center justify-center">
              <div className="border-t border-white/10 w-full" />
              <span className="bg-[#0d0f14] px-3 text-[10px] font-bold uppercase tracking-widest text-gray-500">
                Or continue with
              </span>
              <div className="border-t border-white/10 w-full" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setFeedback(null);
                  try {
                    await signInWithDiscord();
                  } catch (err) {
                    const msg = err?.message || 'Discord login failed.';
                    setFeedback({ type: 'error', message: msg });
                    toast.error(msg);
                  }
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#5865F2]/40 bg-[#5865F2]/15 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#5865F2]/25 transition disabled:opacity-50"
              >
                Discord
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={signInWithSteam}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition disabled:opacity-50"
              >
                Steam
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setFeedback(null);
                  try {
                    await signInWithProvider('google');
                  } catch (err) {
                    const msg = err?.message || 'Google login failed.';
                    setFeedback({ type: 'error', message: msg });
                    toast.error(msg);
                  }
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition disabled:opacity-50"
              >
                Google
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setFeedback(null);
                  try {
                    await signInWithProvider('twitch');
                  } catch (err) {
                    const msg = err?.message || 'Twitch login failed.';
                    setFeedback({ type: 'error', message: msg });
                    toast.error(msg);
                  }
                }}
                className="flex items-center justify-center gap-2 rounded-xl border border-purple-500/30 bg-purple-500/15 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-purple-500/25 transition disabled:opacity-50"
              >
                Twitch
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
