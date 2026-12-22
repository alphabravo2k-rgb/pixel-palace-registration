import { Bell, LogIn, LogOut, Search, Shield, Swords, Trophy, User, UserPlus, Users } from 'lucide-react';
import { GlobalSearchModal } from '../modals/GlobalSearchModal';
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useLocation } from 'react-router-dom';

import { useAuth } from '../../context/AuthContext';
import { getSupabase } from '../../services/api/adapters/SupabaseRepository';

export const AuthNavBar = () => {
  const { user, loading, openAuthModal, signOut } = useAuth();
  const [inviteCount, setInviteCount] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const [isAdmin, setIsAdmin] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    if (!user) {
      setInviteCount(0);
      setIsAdmin(false);
      return;
    }
    const sb = getSupabase();
    if (!sb) return;
    sb.from('team_invites')
      .select('id', { count: 'exact', head: true })
      .eq('invitee_id', user.id)
      .eq('status', 'pending')
      .then(({ count }) => {
        if (typeof count === 'number') setInviteCount(count);
      });

    sb.from('profiles')
      .select('role, clearance_level')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        const role = String(data?.role || '').toLowerCase();
        const clearance = Number(data?.clearance_level || 0);
        setIsAdmin(['admin', 'super_admin', 'moderator', 'ops', 'staff'].includes(role) || clearance >= 3);
      });
  }, [user]);

  const handleSignOut = async () => {
    try {
      await signOut();
      toast.success('Signed out.');
    } catch (err) {
      toast.error(err?.message || 'Failed to sign out.');
    }
  };

  const displayName =
    user?.user_metadata?.display_name ||
    user?.user_metadata?.username ||
    user?.email?.split('@')[0] ||
    'Player';

  const navItems = [
    { to: '/', label: 'Home', icon: Trophy },
    { to: '/play', label: 'Play', icon: Swords },
    { to: '/teams', label: 'Teams', icon: Users },
    { to: '/match-center', label: 'Match Center', icon: Shield },
    ...(isAdmin ? [{ to: '/admin/ops', label: 'Admin', icon: Shield }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-[#07080c]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-sm font-heading font-bold uppercase tracking-widest text-white hover:text-esports-accent transition"
          >
            <img
              src="/pixel-palace-2-logo.png"
              alt="Pixel Palace 2.0"
              className="h-9 w-9 object-contain"
            />
            <span className="whitespace-nowrap">Pixel Palace <span className="text-cyan-400">2.0</span></span>
          </Link>
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map(({ to, label, icon: Icon }) => {
              const active = to === '/' ? pathname === '/' : pathname.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                    active
                      ? 'bg-esports-accent/15 text-esports-accent border border-esports-accent/30'
                      : 'text-gray-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            title="Search players, teams & tournaments (Ctrl+K)"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-gray-300 hover:border-cyan-400/50 hover:text-white transition"
          >
            <Search className="h-4 w-4 text-cyan-400" />
          </button>
          {loading ? null : user ? (
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
              <Link
                to="/profile"
                title="Pending invites & notifications"
                className="relative flex h-6 w-6 items-center justify-center rounded-lg text-gray-300 hover:bg-white/10 hover:text-white transition"
              >
                <Bell className="h-3.5 w-3.5" />
                {inviteCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-esports-accent px-1 text-[9px] font-bold text-black">
                    {inviteCount}
                  </span>
                )}
              </Link>
              <Link
                to="/profile"
                className="flex items-center gap-2 text-xs font-bold text-white hover:text-esports-accent transition"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-esports-accent/20 text-esports-accent">
                  <User className="h-3.5 w-3.5" />
                </span>
                <span className="max-w-[120px] truncate">{displayName}</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                className="ml-1 flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-gray-300 hover:bg-white/10 hover:text-white transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            title="Search players, teams & tournaments (Ctrl+K)"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-gray-300 hover:border-cyan-400/50 hover:text-white transition"
          >
            <Search className="h-4 w-4 text-cyan-400" />
          </button>
              <Link
                to="/login"
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:border-esports-accent/60 hover:text-esports-accent transition"
              >
                <LogIn className="h-3.5 w-3.5" />
                Login
              </Link>
              <Link
                to="/register"
                className="flex items-center gap-1.5 rounded-xl bg-esports-accent px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Register
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile quick nav */}
      <nav className="flex md:hidden items-center justify-around border-t border-white/10 px-2 py-1.5">
        {navItems.map(({ to, label, icon: Icon }) => {
          const active = to === '/' ? pathname === '/' : pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${
                active ? 'text-esports-accent' : 'text-gray-400'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </Link>
          );
        })}
      </nav>
      <GlobalSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
};
