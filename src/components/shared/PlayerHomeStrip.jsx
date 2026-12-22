import { ArrowRight, Gift, Swords, Trophy, User, Users } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';

import { tournaments } from '../../config/tournaments';
import { useAuth } from '../../context/AuthContext';
import { getSupabase } from '../../services/api/adapters/SupabaseRepository';

export const PlayerHomeStrip = () => {
  const { user, openAuthModal } = useAuth();
  const [elo, setElo] = useState(null);
  const [teamName, setTeamName] = useState(null);
  const [discordHandle, setDiscordHandle] = useState(null);
  const [discordInServer, setDiscordInServer] = useState(false);
  const [faceitSyncedAt, setFaceitSyncedAt] = useState(null);
  const [isBanned, setIsBanned] = useState(false);
  const [banReason, setBanReason] = useState('');
  const [timeoutUntil, setTimeoutUntil] = useState(null);
  const [steamId, setSteamId] = useState(null);
  const [username, setUsername] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [enteredIds, setEnteredIds] = useState(new Set());
  const [payouts, setPayouts] = useState([]);
  const [serverCount, setServerCount] = useState(null);
  const [topPlayers, setTopPlayers] = useState([]);
  const [registeredCount, setRegisteredCount] = useState(null);
  const [heroCountdown, setHeroCountdown] = useState('');

  const activeTournament =
    tournaments.find((t) => t.status === 'LIVE') ||
    tournaments.find((t) => t.status === 'UPCOMING') ||
    null;

  useEffect(() => {
    const targetMs = new Date(activeTournament?.registrationClosesAt || '2027-01-25T23:59:00+05:00').getTime();
    const tick = () => {
      const diff = Math.max(0, targetMs - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      setHeroCountdown(diff === 0 ? 'CLOSED' : `${d}d ${h}h left`);
    };
    tick();
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, [activeTournament?.registrationClosesAt]);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;

    sb.from('campaigns')
      .select('id, title, status')
      .limit(3)
      .then(({ data }) => {
        if (data) setCampaigns(data);
      });

    sb.from('tournament_payouts')
      .select('id, amount, status')
      .order('created_at', { ascending: false })
      .limit(3)
      .then(({ data }) => {
        if (data) setPayouts(data);
      });

    sb.from('servers')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true)
      .then(({ count }) => {
        if (typeof count === 'number') setServerCount(count);
      });

    sb.from('profiles')
      .select('id, username, display_name, faceit_elo')
      .eq('is_private', false)
      .not('faceit_elo', 'is', null)
      .order('faceit_elo', { ascending: false })
      .limit(3)
      .then(({ data }) => {
        if (data) setTopPlayers(data);
      });

    if (activeTournament?.slug) {
      sb.from('tournaments')
        .select('id')
        .eq('slug', activeTournament.slug)
        .maybeSingle()
        .then(({ data: tRow }) => {
          if (!tRow?.id) return;
          sb.from('tournament_registrations')
            .select('id', { count: 'exact', head: true })
            .eq('tournament_id', tRow.id)
            .then(({ count }) => {
              if (typeof count === 'number') setRegisteredCount(count);
            });
        });
    }

    if (!user) {
      setEnteredIds(new Set());
      return;
    }

    if (user.email) {
      sb.from('campaign_registrations')
        .select('campaign_id')
        .eq('contact_email', user.email)
        .then(({ data }) => {
          if (data) setEnteredIds(new Set(data.map((r) => r.campaign_id)));
        });
    }
    sb.from('profiles')
      .select('faceit_elo, discord_handle, discord_in_server, steam_id, username, faceit_id, faceit_url, faceit_synced_at, is_banned, ban_reason, timeout_until')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        if (data.faceit_elo != null) setElo(data.faceit_elo);
        if (data.discord_handle) setDiscordHandle(data.discord_handle);
        setDiscordInServer(Boolean(data.discord_in_server));
        if (data.faceit_synced_at) setFaceitSyncedAt(data.faceit_synced_at);
        setIsBanned(Boolean(data.is_banned));
        setBanReason(data.ban_reason || '');
        setTimeoutUntil(data.timeout_until || null);
        if (data.steam_id) setSteamId(data.steam_id);
        if (data.username) setUsername(data.username);

        // Silent 24h per-player FACEIT auto-sync (rate-limit safe)
        if (data.faceit_id) {
          const lastSyncMs = data.faceit_synced_at ? new Date(data.faceit_synced_at).getTime() : 0;
          const isStale = Date.now() - lastSyncMs > 24 * 60 * 60 * 1000;
          if (isStale) {
            sb.functions
              .invoke('faceit-api', {
                body: {
                  action: 'extract',
                  url: data.faceit_url || `https://www.faceit.com/en/users/${data.faceit_id}`,
                  playerId: data.faceit_id,
                },
              })
              .then(({ data: res }) => {
                const liveElo = res?.games?.cs2?.faceit_elo ?? res?.faceit_elo ?? res?.elo ?? null;
                if (liveElo != null) {
                  setElo(liveElo);
                  sb.from('profiles')
                    .update({
                      faceit_elo: liveElo,
                      faceit_ban_status: res?.bans?.length ? 'banned' : 'clean',
                      faceit_synced_at: new Date().toISOString(),
                    })
                    .eq('id', user.id);
                }
              })
              .catch(() => {});
          }
        }
      });

    sb.from('team_members')
      .select('team:team_id(name, tag)')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.team?.name) {
          setTeamName(data.team.tag ? `[${data.team.tag}] ${data.team.name}` : data.team.name);
        }
      });
  }, [user]);

  const handleEnterGiveaway = async (campaign) => {
    if (!user) return openAuthModal('login');
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('campaign_registrations').insert({
      campaign_id: campaign.id,
      team_name: teamName || user.user_metadata?.display_name || user.user_metadata?.username || user.email,
      contact_email: user.email,
      discord_handle: discordHandle || user.user_metadata?.discord_handle || null,
      status: 'pending',
    });
    if (error) return toast.error(error.message);
    setEnteredIds((prev) => new Set([...prev, campaign.id]));
    toast.success(`Entered ${campaign.title || 'giveaway'}!`);
  };

  return (
    <section className="w-full max-w-6xl mx-auto px-4 sm:px-6 mb-8 space-y-4">
      {/* Split Hero: Flagship Tournament + Quick Play */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-gradient-to-br from-esports-accent/15 via-[#0d0f14] to-[#0d0f14] p-6 shadow-2xl flex flex-col sm:flex-row justify-between gap-5">
          <div className="flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-esports-accent/30 bg-esports-accent/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-esports-accent">
                {activeTournament?.status === 'LIVE' ? '● Live Circuit' : 'Upcoming Circuit'}
              </span>
              <h2 className="mt-3 text-2xl sm:text-3xl font-heading font-bold uppercase tracking-tight text-white">
                {activeTournament?.name || 'Pixel Palace 2.0'}
              </h2>
              {activeTournament?.slogan && (
                <p className="mt-1 text-sm font-bold text-esports-accent">
                  {activeTournament.slogan}
                </p>
              )}
              <p className="mt-1.5 text-xs text-gray-400">
                {activeTournament?.description ||
                  `${activeTournament?.gameMode || 'CS2 Wingman'} · Official Brackets, Verified ELO & Prize Payouts`}
              </p>
              <p className="mt-2 text-[11px] font-bold text-gray-300">
                {activeTournament?.prizePool} · {activeTournament?.displayDate} ({activeTournament?.displayYear}) · {activeTournament?.maxTeams} Teams
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {activeTournament && (
                <Link
                  to={`/register/${activeTournament.slug}#register`}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-black shadow-[0_0_20px_rgba(0,240,255,0.35)] hover:brightness-110 transition"
                >
                  Register Team
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              <Link
                to="/match-center"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
              >
                Match Center
              </Link>
              {registeredCount !== null && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  {registeredCount} / {activeTournament?.maxTeams || 32} Duos
                </span>
              )}
              {heroCountdown && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  {heroCountdown}
                </span>
              )}
            </div>
          </div>
          {(activeTournament?.poster || activeTournament?.thumbnail) && (
            <img
              src={activeTournament.poster || activeTournament.thumbnail}
              alt={activeTournament.name}
              className="hidden sm:block h-56 w-40 shrink-0 rounded-xl border border-white/15 object-cover shadow-lg"
            />
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-2xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-heading font-bold uppercase tracking-wider text-white">
                Quick Play
              </span>
              {serverCount !== null && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-400 border border-emerald-500/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {serverCount} Online
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-gray-400">
              Jump into regional Deathmatch servers or host an open 5v5 scrim lobby.
            </p>
          </div>
          <div className="mt-5 flex flex-col gap-2">
            <Link
              to="/play"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 border border-white/15 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:border-esports-accent/60 hover:text-esports-accent transition"
            >
              <Swords className="h-4 w-4 text-esports-accent" />
              Browse Scrims &amp; DM
            </Link>
            <Link
              to="/teams"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-bold uppercase tracking-wider text-gray-300 hover:text-white transition"
            >
              <Users className="h-3.5 w-3.5" />
              Teams &amp; LFT Scouting
            </Link>
          </div>
        </div>
      </div>

      {!user && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0d0f14]/90 px-5 py-4 shadow-xl">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-heading font-bold uppercase tracking-wider text-white">
                Join Pixel Palace Competitive Hub
              </span>
              {serverCount !== null && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-400 border border-emerald-500/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {serverCount} Servers Online
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400">
              Create your player profile to play scrims, track ELO, and register for tournaments.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/play"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
            >
              <Swords className="h-3.5 w-3.5 text-esports-accent" />
              Browse Scrims
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3.5 py-2 text-xs font-black uppercase tracking-wider text-black hover:brightness-110 transition"
            >
              Create Account
            </Link>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0d0f14]/80 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-white">
              <User className="h-4 w-4 text-esports-accent" />
              Top ELO Players
            </div>
            {topPlayers.length === 0 ? (
              <p className="text-xs text-gray-400">No ranked players yet.</p>
            ) : (
              <div className="space-y-1.5">
                {topPlayers.map((pl, idx) => (
                  <Link
                    key={pl.id}
                    to={pl.username ? `/player/${pl.username}` : '#'}
                    className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs text-white hover:bg-white/10 transition"
                  >
                    <span>
                      <span className="text-gray-500 mr-1.5">#{idx + 1}</span>
                      {pl.display_name || pl.username || 'Player'}
                    </span>
                    <span className="font-mono font-bold text-esports-accent">{pl.faceit_elo}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {user && (isBanned || (timeoutUntil && new Date(timeoutUntil).getTime() > Date.now())) && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-5 py-3.5 text-xs font-mono text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="font-black uppercase tracking-wider text-rose-300">
              {isBanned ? 'Account Suspended' : 'Account Timed Out'}
            </span>
            <span className="ml-2 text-rose-200/80">
              {isBanned
                ? banReason || 'Contact an admin on Discord for review.'
                : `Active until ${new Date(timeoutUntil).toLocaleString()}`}
            </span>
          </div>
          <a
            href="https://discord.gg/pxpl"
            target="_blank"
            rel="noreferrer"
            className="shrink-0 rounded-lg border border-rose-500/40 bg-rose-500/20 px-3 py-1 text-[10px] font-bold uppercase text-rose-200 hover:bg-rose-500/30 transition"
          >
            Appeal on Discord →
          </a>
        </div>
      )}

      {user && (!username || !steamId || elo == null || !discordHandle) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-5 py-3.5 text-xs font-mono">
          <div className="space-y-0.5">
            <div className="font-bold uppercase tracking-wider text-amber-300">
              Complete Your Player Profile ({[username, steamId, elo != null, discordHandle].filter(Boolean).length}/4)
            </div>
            <div className="text-[11px] text-zinc-300">
              Missing:{' '}
              {[
                !username && 'IGN',
                !steamId && 'Steam',
                elo == null && 'FACEIT URL',
                !discordHandle && 'Discord',
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
          <Link
            to="/profile"
            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 text-[11px] font-black uppercase tracking-wider text-black hover:brightness-110 transition"
          >
            Complete Profile →
          </Link>
        </div>
      )}

      {user && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-esports-accent/30 bg-[#0d0f14]/90 px-5 py-4 shadow-xl">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="font-heading font-bold uppercase tracking-wider text-white">
              {user.user_metadata?.display_name || user.user_metadata?.username || user.email}
            </span>
            <span
              title={
                faceitSyncedAt
                  ? `Last synced ${new Date(faceitSyncedAt).toLocaleString()} · Auto-updates every 24h`
                  : 'Auto-updates every 24h'
              }
              className="rounded-lg bg-esports-accent/15 px-2.5 py-1 font-bold text-esports-accent cursor-help"
            >
              ELO: {elo ?? '—'}
            </span>
            {discordInServer ? (
              <span className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-300">
                Discord Verified ✓
              </span>
            ) : (
              <a
                href="https://discord.gg/pxpl"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-[10px] font-bold uppercase text-amber-300 hover:bg-amber-500/25 transition"
              >
                Join Discord →
              </a>
            )}
            <span className="rounded-lg bg-white/5 px-2.5 py-1 font-semibold text-gray-300 border border-white/10">
              Team: {teamName || 'Free Agent'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/play"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-black shadow-[0_0_16px_rgba(0,240,255,0.28)] hover:brightness-110 transition"
            >
              <Swords className="h-3.5 w-3.5" />
              Play
            </Link>
            <Link
              to="/teams"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
            >
              <Users className="h-3.5 w-3.5" />
              Teams
            </Link>
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
            >
              <User className="h-3.5 w-3.5" />
              Profile
            </Link>
            {activeTournament && (
              <Link
                to={`/register/${activeTournament.slug}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/25 transition"
              >
                Register Your Team
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      )}

      {(campaigns.length > 0 || payouts.length > 0 || topPlayers.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-white/10 bg-[#0d0f14]/80 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-white">
              <Gift className="h-4 w-4 text-esports-accent" />
              Active Giveaways & Campaigns
            </div>
            {campaigns.length === 0 ? (
              <p className="text-xs text-gray-400">No active giveaways right now.</p>
            ) : (
              <div className="space-y-1.5">
                {campaigns.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-2 text-xs text-white"
                  >
                    <span>{c.title || 'Community Giveaway'}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase text-esports-accent">
                        {c.status || 'Live'}
                      </span>
                      <button
                        type="button"
                        disabled={enteredIds.has(c.id)}
                        onClick={() => handleEnterGiveaway(c)}
                        className="rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-2.5 py-1 text-[10px] font-black uppercase text-black shadow-[0_0_12px_rgba(0,240,255,0.25)] hover:brightness-110 transition disabled:opacity-50"
                      >
                        {enteredIds.has(c.id) ? 'Entered' : 'Enter Giveaway'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d0f14]/80 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-white">
              <Trophy className="h-4 w-4 text-amber-400" />
              Prize Pool & Payouts
            </div>
            {payouts.length === 0 ? (
              <p className="text-xs text-gray-400">No recent payouts recorded.</p>
            ) : (
              <div className="space-y-1.5">
                {payouts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs text-white"
                  >
                    <span className="font-mono font-bold">
                      ${p.amount ?? 0}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-emerald-400">
                      {p.status || 'Processed'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0d0f14]/80 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-heading font-bold uppercase tracking-wider text-white">
              <User className="h-4 w-4 text-esports-accent" />
              Top ELO Players
            </div>
            {topPlayers.length === 0 ? (
              <p className="text-xs text-gray-400">No ranked players yet.</p>
            ) : (
              <div className="space-y-1.5">
                {topPlayers.map((pl, idx) => (
                  <Link
                    key={pl.id}
                    to={pl.username ? `/player/${pl.username}` : '#'}
                    className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs text-white hover:bg-white/10 transition"
                  >
                    <span>
                      <span className="text-gray-500 mr-1.5">#{idx + 1}</span>
                      {pl.display_name || pl.username || 'Player'}
                    </span>
                    <span className="font-mono font-bold text-esports-accent">{pl.faceit_elo}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
