import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Copy, Eye, Lock, Shield, ShieldCheck, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { getSupabase } from '../../services/api/adapters/SupabaseRepository';

const FLUXAC_URL = 'https://ac.fluxcs.app/download/fluxac.exe';

export function CaptainCheckInModal({ isOpen, onClose, match }) {
  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkins, setCheckins] = useState({ A: null, B: null });
  const [recentEvents, setRecentEvents] = useState([]);
  const [fluxacConfirmed, setFluxacConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [autoCheckedSide, setAutoCheckedSide] = useState(null);

  const matchKey = match?.id ? String(match.id) : '';
  const teamAName = match?.teamA?.name || match?.team1_name || match?.team1 || 'Team A';
  const teamBName = match?.teamB?.name || match?.team2_name || match?.team2 || 'Team B';

  useEffect(() => {
    if (!isOpen || !matchKey) return;
    if (!user) {
      setLoading(false);
      return;
    }

    let active = true;
    let channel = null;
    const sb = getSupabase();
    if (!sb) {
      setLoading(false);
      return;
    }

    const loadRoom = async () => {
      try {
        const [{ data: profile }, { data: rows }, { data: events }] = await Promise.all([
          sb.from('profiles').select('role, clearance_level').eq('id', user.id).maybeSingle(),
          sb.from('match_checkins').select('*').eq('match_key', matchKey),
          sb
            .from('tournament_audit_logs')
            .select('id, action, details, created_at')
            .contains('details', { match_key: matchKey })
            .order('created_at', { ascending: false })
            .limit(5),
        ]);
        if (active && events) setRecentEvents(events);

        const role = String(profile?.role || '').toLowerCase();
        const admin =
          ['admin', 'super_admin', 'moderator', 'ops', 'staff'].includes(role) ||
          Number(profile?.clearance_level || 0) >= 3;
        if (active) setIsAdmin(admin);

        const map = { A: null, B: null };
        (rows || []).forEach((r) => {
          map[r.team_side] = r;
        });
        if (active) setCheckins(map);

        // If user already checked in on either side, sync their FluxAC toggle
        if (map.A?.user_id === user.id) {
          setAutoCheckedSide('A');
          setFluxacConfirmed(Boolean(map.A.fluxac_confirmed));
        } else if (map.B?.user_id === user.id) {
          setAutoCheckedSide('B');
          setFluxacConfirmed(Boolean(map.B.fluxac_confirmed));
        } else if (!admin) {
          // Auto check-in on visit for non-admin participants if a side matches their team
          const { data: myTeams } = await sb
            .from('teams')
            .select('name')
            .eq('captain_id', user.id);
          const myNames = (myTeams || []).map((t) => (t.name || '').toLowerCase().trim());
          const matchSide = myNames.includes(teamAName.toLowerCase().trim())
            ? 'A'
            : myNames.includes(teamBName.toLowerCase().trim())
              ? 'B'
              : null;

          if (matchSide) {
            const teamName = matchSide === 'A' ? teamAName : teamBName;
            await sb.from('match_checkins').upsert(
              {
                match_key: matchKey,
                team_side: matchSide,
                team_name: teamName,
                user_id: user.id,
                checked_in_at: new Date().toISOString(),
              },
              { onConflict: 'match_key,team_side' }
            );
            await sb.from('tournament_audit_logs').insert({
              actor_id: user.id,
              action: 'MATCH_ROOM_AUTO_CHECKIN',
              details: { match_key: matchKey, team_side: matchSide, team_name: teamName },
            });
            if (active) setAutoCheckedSide(matchSide);
          }
        }

        if (!channel) {
          channel = sb
            .channel(`match-room-${matchKey}`)
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'match_checkins', filter: `match_key=eq.${matchKey}` },
              () => loadRoom()
            )
            .subscribe();
        }
      } catch {
        // Non-blocking
      } finally {
        if (active) setLoading(false);
      }
    };

    loadRoom();
    return () => {
      active = false;
      if (channel) sb.removeChannel(channel);
    };
  }, [isOpen, matchKey, user, teamAName, teamBName]);

  const handleFluxacConfirm = async (checked) => {
    setFluxacConfirmed(checked);
    if (!autoCheckedSide || !user) return;
    const sb = getSupabase();
    if (!sb) return;
    await sb
      .from('match_checkins')
      .update({ fluxac_confirmed: checked })
      .eq('match_key', matchKey)
      .eq('team_side', autoCheckedSide);
    await sb.from('tournament_audit_logs').insert({
      actor_id: user.id,
      action: checked ? 'FLUXAC_CONFIRMED' : 'FLUXAC_UNCHECKED',
      details: { match_key: matchKey, team_side: autoCheckedSide },
    });
    toast.success(checked ? 'FluxAC status confirmed.' : 'FluxAC status updated.');
  };

  const handleCopyServer = async () => {
    const serverIp = match?.server_ip || match?.serverIp || '';
    if (!serverIp) {
      toast('Server IP will unlock 15 minutes before match start.');
      return;
    }
    await navigator.clipboard?.writeText(`connect ${serverIp}`);
    toast.success('Connect command copied!');
    if (autoCheckedSide && user) {
      const sb = getSupabase();
      if (sb) {
        await sb
          .from('match_checkins')
          .update({ ip_copied_at: new Date().toISOString() })
          .eq('match_key', matchKey)
          .eq('team_side', autoCheckedSide);
        await sb.from('tournament_audit_logs').insert({
          actor_id: user.id,
          action: 'COPY_SERVER_IP',
          details: { match_key: matchKey, team_side: autoCheckedSide },
        });
      }
    }
  };

  if (!isOpen || !match) return null;

  const canViewRoom = Boolean(user && (isAdmin || autoCheckedSide));

  return (
    <div className="fixed inset-0 z-[180] flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="absolute inset-0 bg-black/85 backdrop-blur-md" onClick={onClose} />

      <div className="relative w-full max-w-xl bg-[#080b18] border border-cyan-500/30 rounded-2xl p-6 shadow-[0_0_80px_rgba(0,0,0,0.9)] font-mono z-10 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-sm font-black text-white uppercase tracking-wider">
                Match Room — #{match.id}
              </h2>
              <p className="text-[10px] text-zinc-400">Pixel Palace 2.0 • Official Match Room</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/40 px-2.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                <Eye className="w-3 h-3" /> Admin Spectate
              </span>
            )}
            <button onClick={onClose} className="text-zinc-500 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-zinc-400">Syncing Match Room...</div>
        ) : !user ? (
          <div className="py-8 text-center space-y-4">
            <Lock className="w-10 h-10 text-cyan-400 mx-auto" />
            <h3 className="text-base font-black text-white uppercase">Login Required</h3>
            <p className="text-xs text-zinc-400 max-w-sm mx-auto">
              This match room is private to participating teams and admins. Sign in to auto check-in.
            </p>
            <Link
              to="/login"
              className="inline-block rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-6 py-2.5 text-xs font-black uppercase text-black"
            >
              Sign In
            </Link>
          </div>
        ) : !canViewRoom ? (
          <div className="py-8 text-center space-y-3">
            <Lock className="w-10 h-10 text-amber-400 mx-auto" />
            <h3 className="text-base font-black text-white uppercase">Private Match Room</h3>
            <p className="text-xs text-zinc-400 max-w-sm mx-auto">
              Only captains of <strong>{teamAName}</strong>, <strong>{teamBName}</strong>, or tournament admins can access this room.
            </p>
          </div>
        ) : (
          <>
            {/* Live Team Check-In Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { side: 'A', name: teamAName, data: checkins.A },
                { side: 'B', name: teamBName, data: checkins.B },
              ].map(({ side, name, data }) => {
                const isBye = String(name || '').trim().toUpperCase() === 'BYE';
                const checkedIn = Boolean(data);
                return (
                  <div
                    key={side}
                    className={`rounded-xl border p-4 space-y-2 ${
                      checkedIn
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : isBye
                          ? 'border-white/5 bg-white/[0.02] opacity-60'
                          : 'border-white/10 bg-black/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Team {side}</span>
                      <span
                        className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                          isBye
                            ? 'bg-white/5 border-white/10 text-zinc-500'
                            : checkedIn
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                        }`}
                      >
                        {isBye ? 'BYE' : checkedIn ? 'CHECKED IN' : 'WAITING'}
                      </span>
                    </div>
                    <div className="text-sm font-black text-white truncate">{name}</div>
                    <div className="text-[10px] text-zinc-400 flex items-center gap-1.5">
                      {isBye ? (
                        <span>Auto-advanced — no check-in needed</span>
                      ) : checkedIn ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span>
                            {data.fluxac_confirmed ? 'FluxAC Confirmed' : 'FluxAC Pending'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5 text-zinc-500" />
                          <span>Awaiting captain visit</span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* FluxAC Readiness Gate */}
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>FluxAC Anti-Cheat Required</span>
                </div>
                <a
                  href={FLUXAC_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[10px] font-bold uppercase px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/30 transition text-center"
                >
                  Download FluxAC
                </a>
              </div>
              {autoCheckedSide && (
                <label className="flex items-center gap-2 text-[11px] text-zinc-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fluxacConfirmed}
                    onChange={(e) => handleFluxacConfirm(e.target.checked)}
                    className="rounded border-white/20 bg-transparent text-emerald-400"
                  />
                  I confirm FluxAC is installed and running before joining the match server.
                </label>
              )}
            </div>

            {/* Server Connect Bar */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyServer}
                disabled={Boolean(autoCheckedSide && !fluxacConfirmed)}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-2.5 text-xs font-black uppercase tracking-wider text-black hover:brightness-110 transition disabled:opacity-40"
              >
                <Copy className="w-4 h-4" />
                Copy Connect Command
              </button>
            </div>
            <p className="text-[10px] text-center text-zinc-500">
              All room visits, FluxAC confirmations, and server-copy events are permanently logged in the audit trail.
            </p>

            {/* Live Audit Mini-Feed */}
            {recentEvents.length > 0 && (
              <div className="border-t border-white/10 pt-3 space-y-1.5">
                <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">
                  Recent Room Activity
                </div>
                {recentEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-black/40 border border-white/5 px-3 py-1.5 text-[10px]"
                  >
                    <span className="text-cyan-300 font-bold">{ev.action}</span>
                    <span className="text-zinc-500">
                      {ev.created_at ? new Date(ev.created_at).toLocaleTimeString() : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
