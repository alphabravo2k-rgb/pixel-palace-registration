import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, Swords, Trophy, User, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getSupabase } from '../services/api/adapters/SupabaseRepository';

export const AuthPage = ({ defaultTab = 'login' }) => {
  const navigate = useNavigate();
  const { user, signIn, signUp, resetPassword, signInWithDiscord, signInWithProvider, signInWithSteam } =
    useAuth();

  const [tab, setTab] = useState(defaultTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState(null); // null | 'checking' | 'available' | 'taken'
  const [region, setRegion] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [lastProvider, setLastProvider] = useState(() => localStorage.getItem('pp_last_provider') || '');
  const [resetCooldown, setResetCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setTab(defaultTab);
    setFeedback(null);
  }, [defaultTab]);

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const t = setTimeout(() => setResetCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [resetCooldown]);

  useEffect(() => {
    if (user) navigate('/profile', { replace: true });
  }, [user, navigate]);

  useEffect(() => {
    if (tab !== 'register') return;
    const candidate = username.trim();
    if (!candidate || candidate.length < 3) {
      setUsernameStatus(null);
      return;
    }
    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      const sb = getSupabase();
      if (!sb) return setUsernameStatus(null);
      const { data } = await sb.from('profiles').select('id').ilike('username', candidate).maybeSingle();
      setUsernameStatus(data ? 'taken' : 'available');
    }, 400);
    return () => clearTimeout(timer);
  }, [username, tab]);

  const passwordStrength =
    password.length === 0
      ? null
      : password.length >= 10 && /[A-Z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)
      ? 'Strong'
      : password.length >= 8 && (/[0-9]/.test(password) || /[A-Z]/.test(password))
      ? 'Fair'
      : 'Weak';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      if (tab === 'login') {
        await signIn({ email: email.trim(), password });
        toast.success('Welcome back to Pixel Palace!');
        navigate('/profile');
      } else if (tab === 'register') {
        if (!username.trim() || username.trim().length < 2) {
          setFeedback({ type: 'error', message: 'Please enter a player IGN (at least 2 characters).' });
          setSubmitting(false);
          return;
        }
        if (password.length < 8) {
          setFeedback({ type: 'error', message: 'Password must be at least 8 characters.' });
          setSubmitting(false);
          return;
        }
        if (password !== confirmPassword) {
          setFeedback({ type: 'error', message: 'Passwords do not match.' });
          setSubmitting(false);
          return;
        }
        if (!agreeTerms) {
          setFeedback({ type: 'error', message: 'Please agree to the Pixel Palace Rules & Fair-Play Policy.' });
          setSubmitting(false);
          return;
        }
        const domain = email.trim().split('@')[1]?.toLowerCase();
        const typoMap = {
          'gmial.com': 'gmail.com',
          'gmal.com': 'gmail.com',
          'yaho.com': 'yahoo.com',
          'hotmal.com': 'hotmail.com',
          'outlok.com': 'outlook.com',
        };
        if (domain && typoMap[domain]) {
          setFeedback({ type: 'error', message: `Did you mean @${typoMap[domain]}?` });
          setSubmitting(false);
          return;
        }

        const signUpRes = await signUp({ email: email.trim(), password, username: username.trim() });
        const newUserId = signUpRes?.user?.id;
        const sb = getSupabase();
        if (sb && newUserId) {
          if (region) {
            await sb.from('profiles').upsert({ id: newUserId, country: region, username: username.trim(), display_name: username.trim() });
          }
          if (inviteCode.trim()) {
            const { data: pin } = await sb
              .from('team_pins')
              .select('id, team_id, is_active, assigned_to')
              .eq('pin_hash', inviteCode.trim())
              .eq('is_active', true)
              .maybeSingle();
            if (pin && !pin.assigned_to) {
              await sb.from('team_members').insert({
                team_id: pin.team_id,
                user_id: newUserId,
                role: 'member',
                username: username.trim(),
                status: 'active',
              });
              await sb
                .from('team_pins')
                .update({ assigned_to: newUserId, claimed_at: new Date().toISOString() })
                .eq('id', pin.id);
            }
          }
        }
        setFeedback({ type: 'success', message: 'Account created! Check your email to verify.' });
      } else {
        if (resetCooldown > 0) {
          setSubmitting(false);
          return;
        }
        const domain = email.trim().split('@')[1]?.toLowerCase();
        const typoMap = {
          'gmial.com': 'gmail.com',
          'gmal.com': 'gmail.com',
          'yaho.com': 'yahoo.com',
          'hotmal.com': 'hotmail.com',
          'outlok.com': 'outlook.com',
        };
        if (domain && typoMap[domain]) {
          setFeedback({ type: 'error', message: `Did you mean @${typoMap[domain]}?` });
          setSubmitting(false);
          return;
        }
        await resetPassword(email.trim());
        setResetCooldown(60);
        setFeedback({
          type: 'success',
          message: 'Password reset link sent! Check your inbox (and spam/junk folder).',
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Authentication failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuth = async (fn, label) => {
    setFeedback(null);
    try {
      localStorage.setItem('pp_last_provider', label);
      setLastProvider(label);
      await fn();
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || `${label} login failed.` });
    }
  };

  const handleMagicLink = async () => {
    if (!email.trim()) {
      setFeedback({ type: 'error', message: 'Enter your email address first.' });
      return;
    }
    setFeedback(null);
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Authentication service is temporarily unavailable.');
      const { error } = await sb.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/profile` },
      });
      if (error) throw error;
      setFeedback({ type: 'success', message: 'Magic login link sent! Check your inbox.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err?.message || 'Could not send magic link.' });
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 py-10 sm:py-14 font-mono">
      <div className="grid grid-cols-1 lg:grid-cols-2 overflow-hidden rounded-3xl border border-white/10 bg-[#0d0f14] shadow-2xl">
        {/* Left: Competitive Platform Showcase */}
        <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-cyan-500/15 via-[#111520] to-[#0d0f14] p-10 border-r border-white/10">
          <div>
            <div className="flex items-center gap-3">
              <img
                src="/pixel-palace-2-logo.png"
                alt="Pixel Palace 2.0"
                className="h-14 w-14 object-contain drop-shadow-[0_0_20px_rgba(0,240,255,0.45)]"
              />
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-cyan-300">
                Pixel Palace 2.0
              </span>
            </div>
            <h2 className="mt-5 text-3xl font-heading font-bold uppercase tracking-tight text-white leading-tight">
              Compete. Track. <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
                Dominate the Circuit.
              </span>
            </h2>
            <p className="mt-3 text-xs text-gray-400 leading-relaxed">
              Your unified competitive identity for CS2 Wingman &amp; 5v5 tournaments, FluxAC-verified matches, live FACEIT ELO sync, and <a href="https://discord.gg/pxpl" target="_blank" rel="noreferrer" className="text-cyan-300 hover:underline">discord.gg/pxpl</a>.
            </p>
          </div>

          <div className="space-y-3 my-8">
            {[
              { icon: Swords, title: 'Scrims & DM Servers', desc: 'One-click connect to live regional servers & open lobbies.' },
              { icon: Users, title: 'Teams & LFT Scouting', desc: 'Build rosters, generate invite codes, or scout free agents.' },
              { icon: Trophy, title: 'Double Trouble — $600 USD', desc: 'Register your 2v2 duo before January 25, 2027.' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/30 p-3.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-white">{title}</div>
                  <div className="text-[11px] text-gray-400 mt-0.5">{desc}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="text-[10px] uppercase tracking-widest text-gray-500">
            Protected by Supabase Auth &amp; FluxAC Security
          </div>
        </div>

        {/* Right: Auth Card */}
        <div className="p-7 sm:p-10 text-white">
        <div className="mb-6 flex items-center gap-3">
          <img
            src="/pixel-palace-2-logo.png"
            alt="Pixel Palace 2.0"
            className="h-11 w-11 object-contain drop-shadow-[0_0_16px_rgba(0,240,255,0.4)]"
          />
          <div>
            <h1 className="text-xl font-heading font-bold uppercase tracking-wider">
              {tab === 'login' && 'Player Login'}
              {tab === 'register' && 'Create Player Account'}
              {tab === 'forgot' && 'Reset Password'}
            </h1>
            <p className="text-xs text-gray-400">Pixel Palace 2.0 Competitive Identity</p>
          </div>
        </div>

        {tab !== 'forgot' && (
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-white/5 p-1 border border-white/10">
            <Link
              to="/login"
              className={`rounded-lg py-2 text-center text-xs font-bold uppercase tracking-wider transition ${
                tab === 'login' ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black font-black shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              Login
            </Link>
            <Link
              to="/register"
              className={`rounded-lg py-2 text-center text-xs font-bold uppercase tracking-wider transition ${
                tab === 'register' ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black font-black shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              Register
            </Link>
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

          {tab === 'register' && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-300">
                  Player IGN / Username
                </label>
                <span className="text-[10px] text-gray-500">{username.length}/24</span>
              </div>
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
              {usernameStatus === 'checking' && <p className="mt-1 text-[11px] text-gray-400">Checking availability...</p>}
              {usernameStatus === 'available' && <p className="mt-1 text-[11px] text-emerald-400">IGN is available</p>}
              {usernameStatus === 'taken' && <p className="mt-1 text-[11px] text-red-400">IGN is already taken</p>}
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
                onBlur={() => setEmail((prev) => prev.trim().toLowerCase())}
                placeholder="player@pixelpalace.gg"
                className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
              />
            </div>
          </div>

          {tab !== 'forgot' && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-300">Password</label>
                {tab === 'login' && (
                  <Link to="/forgot-password" className="text-xs text-esports-accent hover:underline">
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-10 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {capsLock && (
                <p className="mt-1 text-[11px] text-amber-400">Caps Lock is on</p>
              )}
              {tab === 'register' && passwordStrength && (
                <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                  <div className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        passwordStrength === 'Strong'
                          ? 'w-full bg-emerald-400'
                          : passwordStrength === 'Fair'
                          ? 'w-2/3 bg-amber-400'
                          : 'w-1/3 bg-red-400'
                      }`}
                    />
                  </div>
                  <span
                    className={
                      passwordStrength === 'Strong'
                        ? 'text-emerald-400'
                        : passwordStrength === 'Fair'
                        ? 'text-amber-400'
                        : 'text-red-400'
                    }
                  >
                    {passwordStrength}
                  </span>
                </div>
              )}
            </div>
          )}

          {tab === 'register' && (
            <>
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
                {confirmPassword.length > 0 && (
                  <p className={`mt-1 text-[11px] ${password === confirmPassword ? 'text-emerald-400' : 'text-red-400'}`}>
                    {password === confirmPassword ? 'Passwords match ✓' : 'Passwords do not match'}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#141720] px-3.5 py-2.5 text-xs font-bold text-white focus:border-esports-accent focus:outline-none"
                >
                  <option value="">Primary Region (Optional)</option>
                  <option value="PAK">PAK</option>
                  <option value="IND">IND</option>
                  <option value="UAE">UAE / Middle East</option>
                  <option value="SEA">SEA</option>
                  <option value="EU">EU</option>
                </select>
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="Team Invite Code (Optional)"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="mt-0.5 rounded border-white/20 bg-transparent text-esports-accent focus:ring-0"
                />
                <span>I agree to the Pixel Palace Rules &amp; Fair-Play Policy.</span>
              </label>
            </>
          )}

          <button
            type="submit"
            disabled={submitting || (tab === 'forgot' && resetCooldown > 0)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-2.5 text-sm font-black uppercase tracking-wider text-black hover:brightness-110 transition disabled:opacity-50"
          >
            {submitting
              ? 'Processing...'
              : tab === 'login'
              ? 'Sign In'
              : tab === 'register'
              ? 'Create Account'
              : resetCooldown > 0
              ? `Resend in ${resetCooldown}s`
              : 'Send Reset Link'}
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </button>

          {tab === 'login' && (
            <button
              type="button"
              onClick={handleMagicLink}
              className="w-full text-center text-xs text-gray-400 hover:text-esports-accent transition"
            >
              Email me a one-time magic login link
            </button>
          )}

          {tab === 'forgot' && (
            <Link to="/login" className="block w-full text-center text-xs text-gray-400 hover:text-white">
              Back to Login
            </Link>
          )}
        </form>

        {tab !== 'forgot' && (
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
                onClick={() => handleOAuth(signInWithDiscord, 'Discord')}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#5865F2]/40 bg-[#5865F2]/15 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#5865F2]/25 transition"
              >
                <svg className="h-4 w-4 fill-current text-[#5865F2]" viewBox="0 0 24 24">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.23 10.23 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z" />
                </svg>
                Discord {lastProvider === 'Discord' && <span className="text-[9px] text-esports-accent">· Last</span>}
              </button>
              <button
                type="button"
                onClick={signInWithSteam}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
              >
                <svg className="h-4 w-4 fill-current text-gray-200" viewBox="0 0 24 24">
                  <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 12.004-5.373 12.004-12S18.606 0 11.979 0z" />
                </svg>
                Steam
              </button>
              <button
                type="button"
                onClick={() => handleOAuth(() => signInWithProvider('google'), 'Google')}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                Google
              </button>
              <button
                type="button"
                onClick={() => handleOAuth(() => signInWithProvider('twitch'), 'Twitch')}
                className="flex items-center justify-center gap-2 rounded-xl border border-purple-500/30 bg-purple-500/15 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-purple-500/25 transition"
              >
                <svg className="h-4 w-4 fill-current text-purple-400" viewBox="0 0 24 24">
                  <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                </svg>
                Twitch
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
