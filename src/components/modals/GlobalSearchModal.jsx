import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, Trophy, User, Users, X, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { tournaments } from '../../config/tournaments';
import { getSupabase } from '../../services/api/adapters/SupabaseRepository';

const QUICK_PAGES = [
  { label: 'Double Trouble — Register', to: '/register/pp2-wingman-1#register', section: 'Pages' },
  { label: 'Play Hub (Scrims & DM)', to: '/play', section: 'Pages' },
  { label: 'Teams & LFT Scouting', to: '/teams?tab=scouting', section: 'Pages' },
  { label: 'Match Center', to: '/match-center', section: 'Pages' },
  { label: 'My Profile & Settings', to: '/profile', section: 'Pages' },
  { label: 'Admin Ops', to: '/admin/ops', section: 'Pages' },
];

export const GlobalSearchModal = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [players, setPlayers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const q = query.trim();
    if (q.length < 2) {
      setPlayers([]);
      setTeams([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const sb = getSupabase();
        if (!sb) return;
        const [{ data: pData }, { data: tData }] = await Promise.all([
          sb
            .from('profiles')
            .select('id, username, display_name, faceit_elo')
            .or(
              `username.ilike.%${q}%,display_name.ilike.%${q}%,steam_id.ilike.%${q}%,faceit_id.ilike.%${q}%,faceit_url.ilike.%${q}%,discord_handle.ilike.%${q}%`
            )
            .limit(6),
          sb
            .from('teams')
            .select('id, name, tag, region')
            .neq('is_disbanded', true)
            .or(`name.ilike.%${q}%,tag.ilike.%${q}%`)
            .limit(5),
        ]);
        setPlayers(pData || []);
        setTeams(tData || []);
      } catch {
        // Non-blocking
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query, isOpen]);

  if (!isOpen) return null;

  const qLower = query.trim().toLowerCase();
  const matchedTournaments = qLower
    ? tournaments
        .filter((t) => (t.name || '').toLowerCase().includes(qLower) || (t.slug || '').toLowerCase().includes(qLower))
        .slice(0, 4)
    : tournaments.slice(0, 3);
  const matchedPages = qLower
    ? QUICK_PAGES.filter((p) => p.label.toLowerCase().includes(qLower))
    : QUICK_PAGES.slice(0, 4);

  return createPortal(
    <div
      className="fixed inset-0 z-[220] bg-black/80 backdrop-blur-md p-4 flex items-start justify-center pt-20 font-mono"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-cyan-500/30 bg-[#080b18] shadow-[0_0_80px_rgba(0,0,0,0.9)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
          <Search className="h-4 w-4 text-cyan-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search players (IGN, Steam, Discord, FACEIT), teams, tournaments..."
            className="w-full bg-transparent text-sm text-white placeholder-zinc-500 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-500 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-4">
          {loading && (
            <div className="text-center text-xs text-zinc-500 py-2">Searching Pixel Palace...</div>
          )}

          {/* Players */}
          {players.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-cyan-400">
                <User className="h-3.5 w-3.5" /> Players ({players.length})
              </div>
              {players.map((p) => (
                <Link
                  key={p.id}
                  to={p.username ? `/player/${p.username}` : '#'}
                  onClick={onClose}
                  className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-3.5 py-2 text-xs hover:border-cyan-400/40 transition"
                >
                  <div>
                    <span className="font-bold text-white">{p.display_name || p.username}</span>
                    {p.username && <span className="ml-1.5 text-zinc-400">@{p.username}</span>}
                  </div>
                  <span className="font-mono font-bold text-cyan-300">{p.faceit_elo ?? '—'} ELO</span>
                </Link>
              ))}
            </div>
          )}

          {/* Teams */}
          {teams.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                <Users className="h-3.5 w-3.5" /> Teams ({teams.length})
              </div>
              {teams.map((t) => (
                <Link
                  key={t.id}
                  to={`/team/${t.id}`}
                  onClick={onClose}
                  className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-3.5 py-2 text-xs hover:border-emerald-400/40 transition"
                >
                  <span className="font-bold text-white">
                    {t.tag ? `[${t.tag}] ` : ''}{t.name}
                  </span>
                  <span className="text-[10px] text-zinc-400 uppercase">{t.region || 'Global'}</span>
                </Link>
              ))}
            </div>
          )}

          {/* Tournaments */}
          {matchedTournaments.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-400">
                <Trophy className="h-3.5 w-3.5" /> Tournaments
              </div>
              {matchedTournaments.map((t) => (
                <Link
                  key={t.id}
                  to={`/register/${t.slug}`}
                  onClick={onClose}
                  className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-3.5 py-2 text-xs hover:border-amber-400/40 transition"
                >
                  <span className="font-bold text-white">{t.name}</span>
                  <span className="text-[10px] text-zinc-400 uppercase">{t.status}</span>
                </Link>
              ))}
            </div>
          )}

          {/* Quick Pages */}
          {matchedPages.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                Quick Navigation
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {matchedPages.map((p) => (
                  <Link
                    key={p.to}
                    to={p.to}
                    onClick={onClose}
                    className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/10 transition"
                  >
                    <span>{p.label}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
