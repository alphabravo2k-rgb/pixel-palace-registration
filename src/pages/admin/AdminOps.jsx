import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Gift, History, Search, Trophy } from 'lucide-react';
import toast from 'react-hot-toast';
import { getSupabase } from '../../services/api/adapters/SupabaseRepository';
import { OwnerPlayerModal } from '../../components/modals/OwnerPlayerModal';

export const AdminOps = () => {
  const [payouts, setPayouts] = useState([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const payoutParam = searchParams.get('payouts');
  const payoutFilter = ['all', 'pending', 'paid'].includes(payoutParam) ? payoutParam : 'all';
  const setPayoutFilter = (nextFilter) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextFilter === 'all') next.delete('payouts');
      else next.set('payouts', nextFilter);
      return next;
    }, { replace: true });
  };
  const [entries, setEntries] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditSearch, setAuditSearch] = useState('');
  const [discordMembers, setDiscordMembers] = useState([]);
  const [discordSearch, setDiscordSearch] = useState('');
  const [discordFilter, setDiscordFilter] = useState('ALL'); // 'ALL' | 'LINKED' | 'UNLINKED'
  const [selectedDiscordMember, setSelectedDiscordMember] = useState(null);
  const [faceitPlayers, setFaceitPlayers] = useState([]);
  const [editingPlayer, setEditingPlayer] = useState(null);
  const [syncingPlayerId, setSyncingPlayerId] = useState(null);
  const [newCampaignTitle, setNewCampaignTitle] = useState('');
  const [loading, setLoading] = useState(true);

  const handleSyncSinglePlayer = async (p) => {
    const sb = getSupabase();
    if (!sb || !p?.id) return;
    setSyncingPlayerId(p.id);
    try {
      const { data: res } = await sb.functions.invoke('faceit-api', {
        body: {
          action: 'extract',
          url: p.faceit_url || `https://www.faceit.com/en/users/${p.faceit_id}`,
          playerId: p.faceit_id,
        },
      });
      const liveElo = res?.games?.cs2?.faceit_elo ?? res?.faceit_elo ?? res?.elo ?? null;
      const banStatus = res?.bans?.length ? 'banned' : 'clean';
      if (liveElo == null) {
        toast.error(`No live CS2 ELO returned for ${p.username || 'player'}.`);
        return;
      }
      const nowIso = new Date().toISOString();
      await sb
        .from('profiles')
        .update({
          faceit_elo: liveElo,
          faceit_ban_status: banStatus,
          faceit_synced_at: nowIso,
        })
        .eq('id', p.id);

      setFaceitPlayers((prev) =>
        prev.map((row) =>
          row.id === p.id
            ? { ...row, faceit_elo: liveElo, faceit_ban_status: banStatus, faceit_synced_at: nowIso }
            : row
        )
      );
      toast.success(`${p.username || 'Player'} synced: ${liveElo} ELO (${banStatus})`);
    } catch {
      toast.error(`Could not sync ${p.username || 'player'}.`);
    } finally {
      setSyncingPlayerId(null);
    }
  };

  const handleToggleWhitelist = async (p) => {
    const sb = getSupabase();
    if (!sb || !p?.id) return;
    const nextVal = !p.is_whitelisted;
    const { error } = await sb
      .from('profiles')
      .update({ is_whitelisted: nextVal })
      .eq('id', p.id);
    if (error) {
      toast.error('Could not update whitelist status.');
      return;
    }
    setFaceitPlayers((prev) =>
      prev.map((row) => (row.id === p.id ? { ...row, is_whitelisted: nextVal } : row))
    );
    toast.success(`${p.username || 'Player'} ${nextVal ? 'whitelisted' : 'removed from whitelist'}.`);
  };

  const handleOwnerAction = async (p, actionType) => {
    const sb = getSupabase();
    if (!sb || !p?.id) return;
    let patch = {};
    let label = '';
    if (actionType === 'ban') {
      const nextBan = !p.is_banned;
      const reason = nextBan ? window.prompt(`Ban reason for ${p.username || 'player'}:`) : null;
      if (nextBan && reason === null) return;
      patch = { is_banned: nextBan, ban_reason: nextBan ? reason : null };
      label = nextBan ? 'OWNER_BANNED_PLAYER' : 'OWNER_UNBANNED_PLAYER';
    } else if (actionType === 'delink_steam') {
      if (!window.confirm(`Delink Steam from ${p.username}?`)) return;
      patch = { steam_id: null };
      label = 'OWNER_DELINKED_STEAM';
    } else if (actionType === 'delink_discord') {
      if (!window.confirm(`Delink Discord from ${p.username}?`)) return;
      patch = { discord_handle: null, discord_in_server: false };
      label = 'OWNER_DELINKED_DISCORD';
    } else if (actionType === 'delink_faceit') {
      if (!window.confirm(`Delink FACEIT from ${p.username}?`)) return;
      patch = { faceit_id: null, faceit_url: null, faceit_elo: null, faceit_synced_at: null };
      label = 'OWNER_DELINKED_FACEIT';
    } else if (actionType === 'edit_profile') {
      const nextUsername = window.prompt('Username / IGN (leave as-is to keep):', p.username || '');
      if (nextUsername === null) return;
      const nextDiscord = window.prompt('Discord Handle:', p.discord_handle || '');
      if (nextDiscord === null) return;
      const nextSteam = window.prompt('Steam64 ID:', p.steam_id || '');
      if (nextSteam === null) return;
      const nextFaceit = window.prompt('FACEIT Profile URL:', p.faceit_url || '');
      if (nextFaceit === null) return;
      patch = {
        username: nextUsername.trim() || p.username,
        discord_handle: nextDiscord.trim() || null,
        steam_id: nextSteam.trim() || null,
        faceit_url: nextFaceit.trim() || null,
      };
      label = 'OWNER_EDITED_PROFILE';
    }

    const { error } = await sb.from('profiles').update(patch).eq('id', p.id);
    if (error) {
      toast.error('Owner action failed.');
      return;
    }
    await sb.from('tournament_audit_logs').insert({
      action: label,
      details: { target_user_id: p.id, target_username: p.username, ...patch },
    });
    setFaceitPlayers((prev) => prev.map((row) => (row.id === p.id ? { ...row, ...patch } : row)));
    toast.success(`${label.replace('OWNER_', '').replaceAll('_', ' ')} for ${p.username || 'player'}.`);
  };

  const loadData = async () => {
    setLoading(true);
    const sb = getSupabase();
    if (!sb) {
      setLoading(false);
      return;
    }

    const [{ data: pData }, { data: eData }, { data: aData }, { data: fData }, { data: privData }, { data: dData }] = await Promise.all([
      sb
        .from('tournament_payouts')
        .select('id, amount, status, payout_method, created_at')
        .order('created_at', { ascending: false })
        .limit(20),
      sb
        .from('campaign_registrations')
        .select('id, campaign_id, team_name, contact_email, status, created_at')
        .order('created_at', { ascending: false })
        .limit(30),
      sb
        .from('tournament_audit_logs')
        .select('id, tournament_id, team_id, actor_id, action, details, created_at')
        .order('created_at', { ascending: false })
        .limit(50),
      sb
        .from('profiles')
        .select('id, username, display_name, faceit_id, faceit_url, faceit_elo, faceit_ban_status, faceit_synced_at, steam_id, discord_id, discord_handle, discord_in_server, is_whitelisted, is_banned, ban_reason, timeout_until, deleted_at, purge_after')
        .order('created_at', { ascending: false })
        .limit(100),
      sb
        .from('profile_private')
        .select('user_id, email, whatsapp_number'),
      sb
        .from('discord_members')
        .select('discord_id, username, display_name, status, is_bot, joined_at, last_joined_at, invited_by, giveaways_won, giveaway_rerolls, giveaway_prizes, timeout_until')
        .eq('is_bot', false)
        .order('joined_at', { ascending: false })
        .limit(1000),
    ]);

    const privateByUser = new Map((privData || []).map((row) => [row.user_id, row]));
    const mergedPlayers = (fData || []).map((p) => ({
      ...p,
      email: privateByUser.get(p.id)?.email ?? null,
      whatsapp_number: privateByUser.get(p.id)?.whatsapp_number ?? null,
    }));

    setPayouts(pData || []);
    setAuditLogs(aData || []);
    setFaceitPlayers(mergedPlayers);
    setDiscordMembers(dData || []);
    setEntries(eData || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleMarkPaid = async (id) => {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('tournament_payouts').update({ status: 'paid' }).eq('id', id);
    if (error) return toast.error(error.message);
    setPayouts((prev) => prev.map((p) => (p.id === id ? { ...p, status: 'paid' } : p)));
    toast.success('Payout marked as paid.');
  };

  const handlePickWinner = async (id) => {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb
      .from('campaign_registrations')
      .update({ status: 'winner' })
      .eq('id', id);
    if (error) return toast.error(error.message);
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, status: 'winner' } : e)));
    toast.success('Giveaway winner selected!');
  };

  const handlePickRandomWinner = async () => {
    const pending = entries.filter((e) => e.status !== 'winner');
    if (pending.length === 0) return toast.error('No eligible entries left.');
    const chosen = pending[Math.floor(Math.random() * pending.length)];
    await handlePickWinner(chosen.id);
  };

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    if (!newCampaignTitle.trim()) return;
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('campaigns').insert({
      title: newCampaignTitle.trim(),
      status: 'active',
    });
    if (error) return toast.error(error.message);
    setNewCampaignTitle('');
    toast.success('Giveaway created!');
  };

  const pendingTotal = payouts
    .filter((p) => p.status !== 'paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const paidTotal = payouts
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const visiblePayouts = payouts.filter((p) =>
    payoutFilter === 'all' ? true : payoutFilter === 'paid' ? p.status === 'paid' : p.status !== 'paid'
  );

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 animate-in fade-in duration-500 relative z-10 font-mono space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Portal
        </Link>
        <div className="flex items-center gap-2">
          <Link
            to="/admin/drafts"
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
          >
            Drafts
          </Link>
          <Link
            to="/admin/match-center"
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
          >
            Match Overrides
          </Link>
        </div>
      </div>

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Pending Payouts</div>
          <div className="mt-1 text-xl font-bold text-amber-400">${pendingTotal}</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Paid Out</div>
          <div className="mt-1 text-xl font-bold text-emerald-400">${paidTotal}</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Giveaway Entries</div>
          <div className="mt-1 text-xl font-bold text-white">{entries.length}</div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-4 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Winners Picked</div>
          <div className="mt-1 text-xl font-bold text-esports-accent">
            {entries.filter((e) => e.status === 'winner').length}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-2xl space-y-3">
        <div>
          <h2 className="text-2xl font-heading font-bold uppercase tracking-wider text-white">
            Admin Ops · Payouts, Giveaways &amp; FACEIT Sync
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            Per-player FACEIT sync, moderation &amp; whitelist — <strong>{faceitPlayers.length}</strong> registered player(s) loaded.
          </p>
        </div>
        {faceitPlayers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1 pt-1">
            {faceitPlayers.map((fp) => (
              <div
                key={fp.id}
                className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/5 p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate flex items-center gap-1.5 flex-wrap">
                      <Link
                        to={fp.username ? `/player/${fp.username}` : '#'}
                        className="hover:text-cyan-300 transition"
                      >
                        {fp.display_name || fp.username || 'Player'}
                      </Link>
                      <span className="text-cyan-300 font-mono">({fp.faceit_elo ?? '—'} ELO)</span>
                      <span
                        className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border ${
                          fp.discord_in_server
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-white/5 border-white/10 text-zinc-400'
                        }`}
                      >
                        {fp.discord_in_server ? 'Discord ✓' : 'Discord Pending'}
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-400 mt-0.5">
                      {fp.email && <span className="text-emerald-300 mr-2">{fp.email}</span>}
                      {fp.faceit_ban_status || 'unknown'} ·{' '}
                      {fp.faceit_synced_at
                        ? `Synced ${new Date(fp.faceit_synced_at).toLocaleDateString()}`
                        : 'Never synced'}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleWhitelist(fp)}
                    className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase transition ${
                      fp.is_whitelisted
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-white/5 border-white/15 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    {fp.is_whitelisted ? 'Whitelisted ✓' : 'Whitelist'}
                  </button>
                  <button
                    type="button"
                    disabled={syncingPlayerId === fp.id}
                    onClick={() => handleSyncSinglePlayer(fp)}
                    className="rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1 text-[10px] font-black uppercase text-black hover:brightness-110 transition disabled:opacity-50"
                  >
                    {syncingPlayerId === fp.id ? 'Syncing...' : 'Sync'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOwnerAction(fp, 'ban')}
                    className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase transition ${
                      fp.is_banned
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/25'
                    }`}
                  >
                    {fp.is_banned ? 'Unban' : 'Ban'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/5 text-[9px]">
                  <button type="button" onClick={() => setEditingPlayer(fp)} className="px-2 py-0.5 rounded border border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/15 transition font-bold">Edit Profile</button>
                  <button type="button" onClick={() => handleOwnerAction(fp, 'delink_steam')} className="px-2 py-0.5 rounded border border-white/10 text-zinc-400 hover:text-rose-300 hover:border-rose-500/40 transition">Delink Steam</button>
                  <button type="button" onClick={() => handleOwnerAction(fp, 'delink_discord')} className="px-2 py-0.5 rounded border border-white/10 text-zinc-400 hover:text-rose-300 hover:border-rose-500/40 transition">Delink Discord</button>
                  <button type="button" onClick={() => handleOwnerAction(fp, 'delink_faceit')} className="px-2 py-0.5 rounded border border-white/10 text-zinc-400 hover:text-rose-300 hover:border-rose-500/40 transition">Delink FACEIT</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center text-sm text-gray-400">
          Loading admin operations...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <h3 className="flex items-center gap-2 text-sm font-heading font-bold uppercase tracking-wider text-white">
                <Trophy className="h-4 w-4 text-amber-400" />
                Tournament Payouts ({visiblePayouts.length})
              </h3>
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase">
                <span className="text-amber-400">${pendingTotal} Pending</span>
                <span className="text-gray-500">·</span>
                <span className="text-emerald-400">${paidTotal} Paid</span>
              </div>
            </div>
            <div className="flex gap-1.5">
              {['all', 'pending', 'paid'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setPayoutFilter(f)}
                  className={`rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase ${
                    payoutFilter === f ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black font-black' : 'bg-white/5 text-gray-400'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            {visiblePayouts.length === 0 ? (
              <p className="text-xs text-gray-400">No payouts recorded.</p>
            ) : (
              visiblePayouts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-white">${p.amount ?? 0}</span>
                    <span className="ml-2 text-gray-400 uppercase">
                      {p.payout_method || 'Standard'} · {p.status || 'pending'}
                    </span>
                  </div>
                  {p.status !== 'paid' && (
                    <button
                      type="button"
                      onClick={() => handleMarkPaid(p.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-300 hover:bg-emerald-500/30"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Mark Paid
                    </button>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="flex items-center gap-2 text-sm font-heading font-bold uppercase tracking-wider text-white">
                <Gift className="h-4 w-4 text-esports-accent" />
                Giveaway Entries ({entries.length})
              </h3>
              <button
                type="button"
                onClick={handlePickRandomWinner}
                className="rounded-lg bg-esports-accent/15 border border-esports-accent/40 px-2.5 py-1 text-[10px] font-bold uppercase text-esports-accent hover:bg-esports-accent/25"
              >
                Pick Random Winner
              </button>
            </div>
            <form onSubmit={handleCreateCampaign} className="flex gap-2">
              <input
                type="text"
                value={newCampaignTitle}
                onChange={(e) => setNewCampaignTitle(e.target.value)}
                placeholder="New giveaway title..."
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 text-[10px] font-black uppercase text-black shadow-[0_0_14px_rgba(0,240,255,0.25)]"
              >
                + Add
              </button>
            </form>
            {entries.length === 0 ? (
              <p className="text-xs text-gray-400">No giveaway entries yet.</p>
            ) : (
              entries.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{e.team_name || e.contact_email}</span>
                    <span className="ml-2 text-[10px] uppercase text-esports-accent">
                      {e.status || 'pending'}
                    </span>
                  </div>
                  {e.status !== 'winner' && (
                    <button
                      type="button"
                      onClick={() => handlePickWinner(e.id)}
                      className="rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-2.5 py-1 text-[10px] font-black uppercase text-black shadow-[0_0_12px_rgba(0,240,255,0.25)] hover:brightness-110"
                    >
                      Pick Winner
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Discord Server Members (Humans Only) */}
      {!loading && (
        <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-3 flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-heading font-bold uppercase tracking-wider text-white">
                Discord Server Members — Humans Only ({discordMembers.length})
              </h3>
              <p className="text-[11px] text-gray-500">
                Shows who is in <strong>2.0 Pixel Palace</strong> and whether they have linked a portal account (bots excluded).
              </p>
            </div>
            <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
              {discordMembers.filter((m) => !faceitPlayers.some((p) => p.discord_id === m.discord_id)).length} Unlinked
            </span>
          </div>

          {discordMembers.length === 0 ? (
            <p className="text-xs text-gray-400">
              No synced Discord members yet. Run the <strong>Pixel Palace Ops</strong> bot sync to populate human members from <strong>2.0 Pixel Palace</strong>.
            </p>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
                <div className="relative flex-1 max-w-xs">
                  <Search className="h-3.5 w-3.5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={discordSearch}
                    onChange={(e) => setDiscordSearch(e.target.value)}
                    placeholder="Search name, @username, or ID..."
                    className="w-full rounded-lg border border-white/10 bg-white/5 pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:border-cyan-400/50 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {['ALL', 'LINKED', 'UNLINKED'].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setDiscordFilter(f)}
                      className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase transition ${
                        discordFilter === f
                          ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black border-transparent font-black'
                          : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
                {discordMembers
                  .filter((m) => {
                    const q = discordSearch.trim().toLowerCase();
                    const isLinked = faceitPlayers.some((p) => p.discord_id === m.discord_id);
                    const matchesFilter =
                      discordFilter === 'ALL' ||
                      (discordFilter === 'LINKED' && isLinked) ||
                      (discordFilter === 'UNLINKED' && !isLinked);
                    const matchesSearch =
                      !q ||
                      (m.username || '').toLowerCase().includes(q) ||
                      (m.display_name || '').toLowerCase().includes(q) ||
                      (m.discord_id || '').includes(q);
                    return matchesFilter && matchesSearch;
                  })
                  .map((m) => {
                const isLinked = faceitPlayers.some((p) => p.discord_id === m.discord_id);
                const statusCls =
                  m.status === 'active'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : m.status === 'timed_out'
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                      : 'bg-rose-500/15 border-rose-500/30 text-rose-300';
                return (
                  <button
                    type="button"
                    key={m.discord_id}
                    onClick={() => setSelectedDiscordMember(m)}
                    className="w-full text-left flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/5 px-3 py-2 text-xs hover:border-cyan-400/50 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">
                        {m.display_name || m.username || m.discord_id}
                      </div>
                      <div className="text-[10px] text-gray-400 truncate">
                        @{m.username || 'unknown'} ·{' '}
                        <span className={isLinked ? 'text-emerald-300' : 'text-amber-300'}>
                          {isLinked ? 'Linked ✓' : 'Unlinked'}
                        </span>
                      </div>
                      <div className="text-[9px] text-zinc-500 truncate mt-0.5">
                        {m.joined_at ? `Joined ${new Date(m.joined_at).toLocaleDateString()}` : ''}
                        {m.invited_by ? ` · Ref: ${m.invited_by}` : ''}
                        {m.giveaways_won > 0 ? ` · 🎁 ${m.giveaways_won} won` : ''}
                        {m.giveaway_rerolls > 0 ? ` (${m.giveaway_rerolls} reroll)` : ''}
                      </div>
                    </div>
                    <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase ${statusCls}`}>
                      {m.status}
                    </span>
                  </button>
                );
              })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Immutable Tournament Audit Log Viewer */}
      {!loading && (
        <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-heading font-bold uppercase tracking-wider text-white">
                <History className="h-4 w-4 text-cyan-400" />
                Immutable Audit Log ({auditLogs.length})
              </h3>
              <p className="text-[11px] text-gray-500">
                Append-only record of registrations, withdrawals, approvals, rejections, and roster changes.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Filter action or team..."
                className="w-full rounded-lg border border-white/10 bg-white/5 pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:border-cyan-400/50 focus:outline-none"
              />
            </div>
          </div>

          {auditLogs.length === 0 ? (
            <p className="text-xs text-gray-400">
              No audit events recorded yet. Run the <code className="text-cyan-300">tournament_audit_logs</code> SQL in Supabase to activate immutable logging.
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {auditLogs
                .filter((log) => {
                  const q = auditSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (log.action || '').toLowerCase().includes(q) ||
                    JSON.stringify(log.details || {}).toLowerCase().includes(q)
                  );
                })
                .map((log) => {
                  const isNegative = /WITHDRAWN|DELETE|REJECT/i.test(log.action || '');
                  const isPositive = /SUBMITTED|APPROVED|CREATED/i.test(log.action || '');
                  const badgeCls = isNegative
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : isPositive
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300';
                  return (
                    <div
                      key={log.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/5 px-4 py-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeCls}`}>
                          {log.action}
                        </span>
                        <span className="text-white font-semibold truncate">
                          {log.details?.team_name || log.details?.to || 'System Event'}
                        </span>
                        {log.details?.from && log.details?.to && (
                          <span className="text-[10px] text-gray-400">
                            ({log.details.from} → {log.details.to})
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-gray-500 font-mono shrink-0">
                        {log.created_at ? new Date(log.created_at).toLocaleString() : ''}
                      </span>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}
      {selectedDiscordMember && (() => {
        const m = selectedDiscordMember;
        const linked = faceitPlayers.find((p) => p.discord_id === m.discord_id) || null;
        return (
          <div
            className="fixed inset-0 z-[220] bg-black/85 backdrop-blur-md p-4 flex items-center justify-center font-mono"
            onClick={() => setSelectedDiscordMember(null)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-cyan-500/30 bg-[#080b18] p-6 shadow-2xl space-y-4 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-base font-black text-white">{m.display_name || m.username}</h3>
                  <p className="text-[10px] text-zinc-400">@{m.username || 'unknown'} · ID: {m.discord_id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDiscordMember(null)}
                  className="text-zinc-500 hover:text-white text-sm font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-white/5 border border-white/5 p-2.5">
                  <div className="text-[9px] uppercase text-zinc-500">Server Status</div>
                  <div className="font-bold text-emerald-300 uppercase mt-0.5">{m.status}</div>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/5 p-2.5">
                  <div className="text-[9px] uppercase text-zinc-500">Portal Link</div>
                  <div className={`font-bold mt-0.5 ${linked ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {linked ? `@${linked.username}` : 'Unlinked'}
                  </div>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/5 p-2.5">
                  <div className="text-[9px] uppercase text-zinc-500">Joined</div>
                  <div className="text-white mt-0.5">{m.joined_at ? new Date(m.joined_at).toLocaleDateString() : '—'}</div>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/5 p-2.5">
                  <div className="text-[9px] uppercase text-zinc-500">Invited By / Ref</div>
                  <div className="text-white mt-0.5">{m.invited_by || 'Not recorded'}</div>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/5 p-2.5">
                  <div className="text-[9px] uppercase text-zinc-500">Giveaways Won</div>
                  <div className="text-white mt-0.5">{m.giveaways_won ?? 0}</div>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/5 p-2.5">
                  <div className="text-[9px] uppercase text-zinc-500">Rerolls</div>
                  <div className="text-white mt-0.5">{m.giveaway_rerolls ?? 0}</div>
                </div>
              </div>

              {Array.isArray(m.giveaway_prizes) && m.giveaway_prizes.length > 0 && (
                <div className="rounded-xl bg-white/5 border border-white/5 p-2.5">
                  <div className="text-[9px] uppercase text-zinc-500 mb-1">Prizes Won</div>
                  <div className="text-white">{m.giveaway_prizes.join(', ')}</div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                <a
                  href={`https://discord.com/users/${m.discord_id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-[#5865F2] px-3 py-2 text-[10px] font-bold uppercase text-white hover:brightness-110 transition"
                >
                  Open Discord →
                </a>
                {linked?.username && (
                  <Link
                    to={`/player/${linked.username}`}
                    onClick={() => setSelectedDiscordMember(null)}
                    className="rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-2 text-[10px] font-black uppercase text-black hover:brightness-110 transition"
                  >
                    Pixel Palace Profile →
                  </Link>
                )}
                {linked?.steam_id && (
                  <a
                    href={`https://steamcommunity.com/profiles/${linked.steam_id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-[10px] font-bold uppercase text-cyan-300 hover:bg-cyan-500/25 transition"
                  >
                    Steam →
                  </a>
                )}
                {linked?.faceit_url && (
                  <a
                    href={linked.faceit_url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-orange-500/40 bg-orange-500/15 px-3 py-2 text-[10px] font-bold uppercase text-orange-300 hover:bg-orange-500/25 transition"
                  >
                    FACEIT →
                  </a>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      <OwnerPlayerModal
        player={editingPlayer}
        onClose={() => setEditingPlayer(null)}
        onUpdated={(updated) => {
          setFaceitPlayers((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          setEditingPlayer(updated);
        }}
      />
    </div>
  );
};
