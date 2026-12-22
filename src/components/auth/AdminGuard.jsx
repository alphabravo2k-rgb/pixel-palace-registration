import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getSupabase } from '../../services/api/adapters/SupabaseRepository';

const ADMIN_ROLES = new Set(['admin', 'super_admin', 'moderator', 'ops', 'staff']);

export const AdminGuard = ({ children }) => {
  const { user, loading, openAuthModal } = useAuth();
  const [checking, setChecking] = useState(true);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (loading) return;
      if (!user) {
        if (active) {
          setAllowed(false);
          setChecking(false);
        }
        return;
      }

      const sb = getSupabase();
      if (!sb) {
        if (active) {
          setAllowed(false);
          setChecking(false);
        }
        return;
      }

      const { data } = await sb
        .from('profiles')
        .select('role, clearance_level')
        .eq('id', user.id)
        .maybeSingle();

      const role = String(data?.role || '').toLowerCase();
      const clearance = Number(data?.clearance_level || 0);
      const isAuthorized = ADMIN_ROLES.has(role) || clearance >= 3;

      if (active) {
        setAllowed(isAuthorized);
        setChecking(false);
      }
    };

    verify();
    return () => {
      active = false;
    };
  }, [user, loading]);

  if (loading || checking) {
    return (
      <div className="w-full max-w-md mx-auto my-20 rounded-2xl border border-white/10 bg-[#0d0f14] p-8 text-center text-sm text-gray-400 font-mono">
        Verifying clearance...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="w-full max-w-md mx-auto my-20 rounded-2xl border border-white/10 bg-[#0d0f14] p-8 text-center font-mono">
        <Lock className="mx-auto mb-3 h-10 w-10 text-esports-accent" />
        <h2 className="text-lg font-heading font-bold uppercase text-white">
          Admin Clearance Required
        </h2>
        <p className="mt-1 text-xs text-gray-400">
          Sign in with an authorized staff account to access this area.
        </p>
        <button
          type="button"
          onClick={() => openAuthModal('login')}
          className="mt-5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-black hover:brightness-110 transition"
        >
          Sign In
        </button>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="w-full max-w-md mx-auto my-20 rounded-2xl border border-red-500/30 bg-[#0d0f14] p-8 text-center font-mono">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-red-400" />
        <h2 className="text-lg font-heading font-bold uppercase text-white">
          Access Denied
        </h2>
        <p className="mt-1 text-xs text-gray-400">
          Your account does not have sufficient clearance for Admin & Ops tools.
        </p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
        >
          Return Home
        </Link>
      </div>
    );
  }

  return children;
};
