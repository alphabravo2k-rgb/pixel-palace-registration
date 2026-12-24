import { CheckCircle2, Lock, ShieldCheck, Trophy, Users } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';

import { useAuth } from '../../context/AuthContext';
import { getSupabase } from '../../services/api/adapters/SupabaseRepository';

export const TeamBasedRegistration = ({ tournament }) => {
  const { user, loading: authLoading } = useAuth();
  const [teams, setTeams] = useState([]);
  const [membersByTeam, setMembersByTeam] = useState({});
  const [discordMap, setDiscordMap] = useState({});
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [agreeRules, setAgreeRules] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [loadingTeams, setLoadingTeams] = useState(true);
  const [existingRegs, setExistingRegs] = useState({});
  const [totalRegisteredCount, setTotalRegisteredCount] = useState(0);
  const [tournamentUuid, setTournamentUuid] = useState(null);
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  const requiredStarters = tournament.playersPerTeam || 2;
  const maxSubs = tournament.substitutes?.max ?? 1;
  const maxTeams = tournament.maxTeams || 32;
  const isWaitlist = totalRegisteredCount >= maxTeams;

  const logAuditEvent = async (sb, { tournamentId, teamId, action, details = {} }) => {
    try {
      await sb.from('tournament_audit_logs').insert({
        tournament_id: tournamentId,
        team_id: teamId,
        actor_id: user?.id || null,
        action,
        details,
      });
    } catch {
      // Non-blocking until the audit table is created in Supabase
    }
  };

  useEffect(() => {
    if (!user) {
      setLoadingTeams(false);
      return;
    }
    const sb = getSupabase();
    if (!sb) {
      setLoadingTeams(false);
      return;
    }

    sb.from('teams')
      .select('id, name, tag, region, country, logo_url, primary_color')
      .eq('captain_id', user.id)
      .neq('is_disbanded', true)
      .order('created_at', { ascending: false })
      .then(async ({ data }) => {
        const list = data || [];
        setTeams(list);
        if (list.length > 0) setSelectedTeamId(list[0].id);

        const ids = list.map((t) => t.id);
        if (ids.length > 0) {
          const { data: mems } = await sb
            .from('team_members')
            .select('id, team_id, user_id, role, username')
            .in('team_id', ids);
          const grouped = {};
          const userIds = new Set([user.id]);
          (mems || []).forEach((m) => {
            if (!grouped[m.team_id]) grouped[m.team_id] = [];
            grouped[m.team_id].push(m);
            if (m.user_id) userIds.add(m.user_id);
          });
          setMembersByTeam(grouped);

          const { data: profs } = await sb
            .from('profiles')
            .select('id, discord_in_server')
            .in('id', Array.from(userIds));
          const dMap = {};
          (profs || []).forEach((p) => {
            dMap[p.id] = Boolean(p.discord_in_server);
          });
          setDiscordMap(dMap);
        }

        const { data: tRow } = await sb
          .from('tournaments')
          .select('id')
          .eq('slug', tournament.slug)
          .maybeSingle();

        if (tRow?.id) {
          setTournamentUuid(tRow.id);
          const { count } = await sb
            .from('tournament_registrations')
            .select('id', { count: 'exact', head: true })
            .eq('tournament_id', tRow.id);
          setTotalRegisteredCount(count || 0);

          if (ids.length > 0) {
            const { data: myRegs } = await sb
              .from('tournament_registrations')
              .select('team_id, status')
              .eq('tournament_id', tRow.id)
              .in('team_id', ids);
            const regMap = {};
            (myRegs || []).forEach((r) => {
              regMap[r.team_id] = r.status || 'pending';
            });
            setExistingRegs(regMap);
          }
        }
        setLoadingTeams(false);
      });
  }, [user, tournament.slug]);

  const selectedTeam = teams.find((t) => t.id === selectedTeamId) || null;
  const selectedMembers = selectedTeam ? membersByTeam[selectedTeam.id] || [] : [];
  const startersCount = selectedMembers.filter((m) => m.role !== 'substitute').length;
  const subsCount = selectedMembers.filter((m) => m.role === 'substitute').length;
  const isEligible = startersCount >= requiredStarters;
  const missingDiscordPlayers = selectedMembers.filter((m) => m.user_id && !discordMap[m.user_id]);
  const captainInDiscord = Boolean(discordMap[user?.id]);
  const allInDiscord = captainInDiscord && missingDiscordPlayers.length === 0;
  const alreadyRegisteredStatus = selectedTeam ? existingRegs[selectedTeam.id] : null;

  const handleRegisterTeam = async (e) => {
    e.preventDefault();
    if (!selectedTeam) return toast.error('Select a team first.');
    if (!isEligible) return toast.error(`Need at least ${requiredStarters} starters for ${tournament.format}.`);
    if (!allInDiscord) return toast.error('All players on your roster must join discord.gg/pxpl before registering.');
    if (!agreeRules) return toast.error('Please agree to the Discord & tournament rules.');

    setSubmitting(true);
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Registration service unavailable.');

      let tId = tournamentUuid;
      if (!tId) {
        const { data: tRow, error: tErr } = await sb
          .from('tournaments')
          .select('id')
          .eq('slug', tournament.slug)
          .maybeSingle();
        if (tErr || !tRow?.id) throw new Error('NOT_FOUND');
        tId = tRow.id;
        setTournamentUuid(tId);
      }

      const nextStatus = isWaitlist ? 'waitlist' : 'pending';
      const { error } = await sb.from('tournament_registrations').insert({
        tournament_id: tId,
        team_id: selectedTeam.id,
        captain_id: user.id,
        status: nextStatus,
      });
      if (error) throw error;

      setExistingRegs((prev) => ({ ...prev, [selectedTeam.id]: nextStatus }));
      setTotalRegisteredCount((c) => c + 1);
      setConfirmingSubmit(false);
      setRegistered(true);
      await logAuditEvent(sb, {
        tournamentId: tId,
        teamId: selectedTeam.id,
        action: isWaitlist ? 'REGISTRATION_WAITLISTED' : 'REGISTRATION_SUBMITTED',
        details: {
          status: nextStatus,
          team_name: selectedTeam.name,
          roster_snapshot: selectedMembers.map((m) => ({ username: m.username, role: m.role })),
        },
      });
      toast.success(
        isWaitlist
          ? `${selectedTeam.name} added to the waitlist!`
          : `${selectedTeam.name} registered for ${tournament.name}!`
      );
    } catch (err) {
      if (err?.code === '23505') {
        toast.error('This team is already registered for this tournament.');
      } else if (err?.code === '42501') {
        toast.error('You do not have permission to register this team.');
      } else {
        toast.error('Could not complete registration. Please try again in a moment.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async () => {
    if (!selectedTeam || !tournamentUuid) return;
    const confirmed = window.confirm(
      `Withdraw ${selectedTeam.name} from ${tournament.name}? This action is permanently recorded in the tournament audit log.`
    );
    if (!confirmed) return;

    setWithdrawing(true);
    try {
      const sb = getSupabase();
      const prevStatus = existingRegs[selectedTeam.id];
      const { error } = await sb
        .from('tournament_registrations')
        .delete()
        .eq('tournament_id', tournamentUuid)
        .eq('team_id', selectedTeam.id);
      if (error) throw error;

      await logAuditEvent(sb, {
        tournamentId: tournamentUuid,
        teamId: selectedTeam.id,
        action: 'REGISTRATION_WITHDRAWN',
        details: {
          previous_status: prevStatus,
          team_name: selectedTeam.name,
        },
      });

      setExistingRegs((prev) => {
        const next = { ...prev };
        delete next[selectedTeam.id];
        return next;
      });
      setTotalRegisteredCount((c) => Math.max(0, c - 1));
      toast.success(`${selectedTeam.name} withdrawn from ${tournament.name}.`);
    } catch {
      toast.error('Could not withdraw registration. Contact an admin on Discord.');
    } finally {
      setWithdrawing(false);
    }
  };

  if (authLoading || loadingTeams) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center text-sm text-gray-400 font-mono">
        Loading your teams...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-8 sm:p-10 text-center font-mono space-y-4">
        <Lock className="mx-auto h-10 w-10 text-esports-accent" />
        <h3 className="text-xl font-heading font-bold uppercase text-white">
          Player Account Required
        </h3>
        <p className="text-xs text-gray-400 max-w-md mx-auto">
          Pixel Palace 2.0 uses verified player accounts and team rosters. Sign in or create an account to register your duo for <strong className="text-white">{tournament.name}</strong>.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            to="/login"
            className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
          >
            Login
          </Link>
          <Link
            to="/register"
            className="rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-black shadow-[0_0_16px_rgba(0,240,255,0.28)] hover:brightness-110 transition"
          >
            Create Account
          </Link>
        </div>
      </div>
    );
  }

  if (teams.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-8 sm:p-10 text-center font-mono space-y-4">
        <Users className="mx-auto h-10 w-10 text-esports-accent" />
        <h3 className="text-xl font-heading font-bold uppercase text-white">
          Create Your Team First
        </h3>
        <p className="text-xs text-gray-400 max-w-md mx-auto">
          Create your {tournament.format} roster ({requiredStarters} starters{maxSubs > 0 ? ` + up to ${maxSubs} sub` : ''}), invite your teammate, then come back here for one-click registration.
        </p>
        <Link
          to="/teams?modal=create"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-6 py-2.5 text-xs font-black uppercase tracking-wider text-black shadow-[0_0_16px_rgba(0,240,255,0.28)] hover:brightness-110 transition"
        >
          + Create Your Team
        </Link>
      </div>
    );
  }

  if (registered) {
    return (
      <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-8 sm:p-10 text-center font-mono space-y-4">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
        <h3 className="text-2xl font-heading font-bold uppercase text-white">
          Team Registered!
        </h3>
        <p className="text-xs text-gray-300">
          <strong className="text-white">{selectedTeam?.name}</strong> is submitted for{' '}
          <strong className="text-esports-accent">{tournament.name}</strong>. Make sure your whole duo joins{' '}
          <a href="https://discord.gg/pxpl" target="_blank" rel="noreferrer" className="text-[#5865F2] underline">
            discord.gg/pxpl
          </a>.
        </p>
        <Link
          to={`/team/${selectedTeam?.id}`}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
        >
          Manage Roster
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleRegisterTeam}
      className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 sm:p-8 shadow-2xl font-mono space-y-6"
    >
      <div className="flex items-center gap-3 border-b border-white/10 pb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-esports-accent/15 text-esports-accent">
          <Trophy className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-xl font-heading font-bold uppercase tracking-wider text-white">
            Team Registration · {tournament.format}
          </h3>
          <p className="text-xs text-gray-400">
            Select your verified Pixel Palace 2.0 team ({requiredStarters} starters{maxSubs > 0 ? ` + up to ${maxSubs} sub` : ''}).
          </p>
        </div>
      </div>

      <div>
        <label className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
          Select Your Team
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {teams.map((t) => {
            const mems = membersByTeam[t.id] || [];
            const starts = mems.filter((m) => m.role !== 'substitute').length;
            const ready = starts >= requiredStarters;
            const active = selectedTeamId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTeamId(t.id)}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-esports-accent bg-esports-accent/10'
                    : 'border-white/10 bg-white/5 hover:border-white/25'
                }`}
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#141720] text-xs font-bold text-esports-accent">
                  {t.logo_url ? (
                    <img src={t.logo_url} alt={t.name} className="h-full w-full object-cover" />
                  ) : (
                    (t.tag || t.name || 'PP').slice(0, 3).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-white">
                    {t.tag ? `[${t.tag}] ` : ''}
                    {t.name}
                  </div>
                  <div className={`text-[10px] font-bold uppercase ${ready ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {ready ? `✓ Eligible (${starts} starters)` : `Need ${requiredStarters - starts} more starter(s)`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {selectedTeam && (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase text-gray-300">Roster Snapshot</span>
            <Link to={`/team/${selectedTeam.id}?tab=invites`} className="text-esports-accent hover:underline">
              + Invite Teammate
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {selectedMembers.length === 0 ? (
              <span className="text-xs text-gray-500">No members added yet.</span>
            ) : (
              selectedMembers.map((m) => (
                <span
                  key={m.id}
                  className="rounded-lg border border-white/10 bg-black/30 px-2.5 py-1 text-xs text-white"
                >
                  {m.username || 'Player'} <span className="text-[10px] text-esports-accent uppercase">({m.role})</span>
                </span>
              ))
            )}
          </div>
          {subsCount > maxSubs && (
            <p className="text-[11px] text-amber-400">
              Note: This tournament allows up to {maxSubs} substitute(s).
            </p>
          )}
          {!isEligible && (
            <div className="pt-1 flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[11px] text-amber-400">
                Add {requiredStarters - startersCount} more starter(s) to unlock registration.
              </span>
              <Link
                to={`/team/${selectedTeam.id}?tab=invites`}
                className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 hover:bg-amber-500/25 transition"
              >
                Manage Roster / Invite Teammate →
              </Link>
            </div>
          )}
        </div>
      )}

      {selectedTeam && !allInDiscord && !alreadyRegisteredStatus && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5 text-rose-200">
            <div className="font-bold uppercase tracking-wider text-rose-300">
              Discord Server Membership Required
            </div>
            <div>
              {!captainInDiscord
                ? 'You are not verified in the Pixel Palace 2.0 Discord server yet.'
                : `Not verified in Discord: ${missingDiscordPlayers.map((m) => m.username || 'Player').join(', ')}`}
            </div>
          </div>
          <a
            href="https://discord.gg/pxpl"
            target="_blank"
            rel="noreferrer"
            className="shrink-0 rounded-lg bg-[#5865F2] px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-white hover:brightness-110 transition text-center"
          >
            Join Discord Server →
          </a>
        </div>
      )}

      {alreadyRegisteredStatus && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 text-xs text-emerald-300 font-bold">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              {selectedTeam?.name} is already registered ({alreadyRegisteredStatus.toUpperCase()}).
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to={`/team/${selectedTeam?.id}`}
              className="text-[11px] font-bold text-white underline hover:text-emerald-300 transition"
            >
              View Team →
            </Link>
            {['pending', 'waitlist'].includes(alreadyRegisteredStatus.toLowerCase()) && (
              <button
                type="button"
                onClick={handleWithdraw}
                disabled={withdrawing}
                className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-300 hover:bg-rose-500/25 transition disabled:opacity-50"
              >
                {withdrawing ? 'Withdrawing...' : 'Withdraw'}
              </button>
            )}
          </div>
        </div>
      )}

      {!alreadyRegisteredStatus && isWaitlist && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-300">
          All {maxTeams} primary slots are currently full. Submitting now will place <strong>{selectedTeam?.name}</strong> on the official <strong>Waitlist</strong>.
        </div>
      )}

      <label className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs text-gray-300 cursor-pointer">
        <input
          type="checkbox"
          checked={agreeRules}
          onChange={(e) => setAgreeRules(e.target.checked)}
          className="mt-0.5 rounded border-white/20 bg-transparent text-esports-accent focus:ring-0"
        />
        <span>
          All players on our roster have joined{' '}
          <a href="https://discord.gg/pxpl" target="_blank" rel="noreferrer" className="text-[#5865F2] underline">
            discord.gg/pxpl
          </a>
          , installed{' '}
          <a
            href={tournament.antiCheatUrl || 'https://ac.fluxcs.app/download/fluxac.exe'}
            target="_blank"
            rel="noreferrer"
            className="text-emerald-400 underline"
          >
            {tournament.antiCheat || 'FluxAC'}
          </a>
          , will use Pixel Voice Channels during matches, and agree to the official Pixel Palace 2.0 rules.
        </span>
      </label>

      <div className="flex flex-col sm:flex-row gap-3">
        <a
          href={tournament.antiCheatUrl || 'https://ac.fluxcs.app/download/fluxac.exe'}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-5 py-3 text-xs font-bold uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/25 transition"
        >
          <ShieldCheck className="h-4 w-4" />
          Download {tournament.antiCheat || 'FluxAC'}
        </a>
        <button
          type="submit"
          disabled={submitting || !isEligible || !allInDiscord || !agreeRules || Boolean(alreadyRegisteredStatus)}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-3 text-xs font-black uppercase tracking-wider text-black shadow-[0_0_18px_rgba(0,240,255,0.3)] hover:brightness-110 transition disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4" />
          {alreadyRegisteredStatus
            ? `Already Registered (${alreadyRegisteredStatus.toUpperCase()})`
            : submitting
              ? 'Submitting...'
              : isWaitlist
                ? `Join Waitlist (${selectedTeam?.name || 'Team'})`
                : `Register ${selectedTeam?.name || 'Team'}`}
        </button>
      </div>
    </form>
  );
};
