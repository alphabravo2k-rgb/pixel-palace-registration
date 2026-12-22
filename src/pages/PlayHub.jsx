import { ArrowLeft, Copy, ExternalLink, Plus, RefreshCw, Server, Swords, UserPlus, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import { getSupabase } from '../services/api/adapters/SupabaseRepository';

export const PlayHub = () => {
  const { user, openAuthModal } = useAuth();
  const [servers, setServers] = useState([]);
  const [lobbies, setLobbies] = useState([]);
  const [playersByLobby, setPlayersByLobby] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const setParam = (key, value) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (!value) next.delete(key);
      else next.set(key, value);
      return next;
    }, { replace: true });
  };
  const regionFilter = searchParams.get('region') || '';
  const modeFilter = searchParams.get('mode') || '';
  const setRegionFilter = (v) => setParam('region', v);
  const setModeFilter = (v) => setParam('mode', v);
  const [joinCode, setJoinCode] = useState('');
  const hostOpen = searchParams.get('modal') === 'host';
  const setHostOpen = (open) => setParam('modal', open ? 'host' : '');

  const [lobbyName, setLobbyName] = useState('');
  const [lobbyMap, setLobbyMap] = useState('de_mirage');
  const [lobbyFormat, setLobbyFormat] = useState('5v5');
  const [isPrivate, setIsPrivate] = useState(false);
  const [creatingLobby, setCreatingLobby] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const sb = getSupabase();
    if (!sb) {
      setLoading(false);
      return;
    }

    const [{ data: serverData }, { data: lobbyData }] = await Promise.all([
      sb
        .from('servers')
        .select('id, ip_address, port, tv_port, region, is_active, status, provider')
        .eq('is_active', true)
        .order('created_at', { ascending: false }),
      sb
        .from('lobbies')
        .select(
          'id, owner_id, name, lobby_type, lobby_mode, lobby_format, lobby_code, status, max_players, selected_map_name, is_private'
        )
        .eq('is_private', false)
        .neq('status', 'closed')
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    setServers(serverData || []);
    setLobbies(lobbyData || []);

    const lobbyIds = (lobbyData || []).map((l) => l.id);
    if (lobbyIds.length > 0) {
      const { data: lpData } = await sb
        .from('lobby_players')
        .select('id, lobby_id, user_id, status')
        .in('lobby_id', lobbyIds);
      const grouped = {};
      (lpData || []).forEach((lp) => {
        if (!grouped[lp.lobby_id]) grouped[lp.lobby_id] = [];
        grouped[lp.lobby_id].push(lp);
      });
      setPlayersByLobby(grouped);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    const sb = getSupabase();
    if (!sb) return;

    const channel = sb
      .channel('public:lobbies-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lobbies' }, () => {
        loadData();
      })
      .subscribe();

    return () => {
      sb.removeChannel(channel);
    };
  }, []);

  const copyConnect = (ip, port) => {
    const cmd = `connect ${ip}:${port}`;
    navigator.clipboard.writeText(cmd);
    toast.success(`Copied: ${cmd}`);
  };

  const handleCreateLobby = async (e) => {
    e.preventDefault();
    if (!user) return openAuthModal('login');
    if (!lobbyName.trim()) return toast.error('Enter a lobby name.');
    setCreatingLobby(true);
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Service unavailable.');
      const code = Math.random().toString(36).substring(2, 8).toUpperCase();
      const maxPlayers = lobbyFormat === '2v2' ? 4 : lobbyFormat === 'DM' ? 16 : 10;

      const { data: created, error } = await sb
        .from('lobbies')
        .insert({
          owner_id: user.id,
          name: lobbyName.trim(),
          selected_map_name: lobbyMap,
          lobby_format: lobbyFormat,
          lobby_mode: lobbyFormat,
          lobby_type: 'scrim',
          lobby_code: code,
          max_players: maxPlayers,
          is_private: isPrivate,
          status: 'open',
        })
        .select(
          'id, owner_id, name, lobby_type, lobby_mode, lobby_format, lobby_code, status, max_players, selected_map_name, is_private'
        )
        .single();
      if (error) throw error;

      setLobbyName('');
      setHostOpen(false);
      if (!isPrivate && created) setLobbies((prev) => [created, ...prev]);
      toast.success(`Lobby created! Code: ${code}`);
    } catch (err) {
      toast.error(err?.message || 'Failed to create lobby.');
    } finally {
      setCreatingLobby(false);
    }
  };

  const handleJoinLobby = async (lobby) => {
    if (!user) return openAuthModal('login');
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Service unavailable.');
      const { error } = await sb.from('lobby_players').insert({
        lobby_id: lobby.id,
        user_id: user.id,
      });
      if (error) throw error;
      toast.success(`Joined ${lobby.name || 'lobby'}!`);
      loadData();
    } catch (err) {
      toast.error(err?.message || 'Could not join lobby.');
    }
  };

  const handleToggleReady = async (myEntry) => {
    const nextStatus = myEntry.status === 'ready' ? 'joined' : 'ready';
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('lobby_players').update({ status: nextStatus }).eq('id', myEntry.id);
    if (error) return toast.error(error.message);
    toast.success(nextStatus === 'ready' ? 'Marked Ready!' : 'Marked Not Ready.');
    loadData();
  };

  const handleLeaveLobby = async (myEntry) => {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('lobby_players').delete().eq('id', myEntry.id);
    if (error) return toast.error(error.message);
    toast.success('Left lobby.');
    loadData();
  };

  const handleJoinByCode = async () => {
    if (!user) return openAuthModal('login');
    const code = joinCode.trim().toUpperCase();
    if (!code) return toast.error('Enter a lobby code first.');
    const sb = getSupabase();
    if (!sb) return;
    const { data: target, error: findErr } = await sb
      .from('lobbies')
      .select('id, name')
      .eq('lobby_code', code)
      .neq('status', 'closed')
      .maybeSingle();
    if (findErr || !target) return toast.error('Lobby not found or closed.');
    const { error } = await sb.from('lobby_players').insert({ lobby_id: target.id, user_id: user.id });
    if (error) return toast.error(error.message);
    setJoinCode('');
    toast.success(`Joined ${target.name || 'lobby'}!`);
    loadData();
  };

  const handleCloseLobby = async (lobbyId) => {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('lobbies').update({ status: 'closed' }).eq('id', lobbyId);
    if (error) return toast.error(error.message);
    toast.success('Lobby closed.');
    loadData();
  };

  const visibleLobbies = lobbies.filter(
    (l) => !modeFilter || (l.lobby_format || l.lobby_mode) === modeFilter
  );
  const visibleServers = servers.filter(
    (s) => !regionFilter || (s.region || '').toLowerCase() === regionFilter.toLowerCase()
  );

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 animate-in fade-in duration-500 relative z-10 font-mono space-y-6">
      {/* Top Command Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0d0f14] p-5 shadow-2xl">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400 hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Portal
          </Link>
          <h1 className="mt-1 text-2xl font-heading font-bold uppercase tracking-wider text-white">
            Scrims &amp; Deathmatch Hub
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value)}
            placeholder="Private lobby code..."
            className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
          />
          <a
            href="https://ac.fluxcs.app/download/fluxac.exe"
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/25 transition"
          >
            FluxAC
          </a>
          <button
            type="button"
            onClick={handleJoinByCode}
            className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
          >
            Join Code
          </button>
          <button
            type="button"
            onClick={() => (user ? setHostOpen(true) : openAuthModal('login'))}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 text-xs font-black uppercase tracking-wider text-black shadow-[0_0_16px_rgba(0,240,255,0.28)] hover:brightness-110 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Host Lobby
          </button>
          <button
            type="button"
            onClick={loadData}
            title="Refresh"
            className="rounded-xl border border-white/15 bg-white/5 p-2 text-gray-200 hover:bg-white/10 transition"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Two-Column Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left (65%): Open Lobbies */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-heading font-bold uppercase tracking-wider text-white">
              <Swords className="h-4 w-4 text-esports-accent" />
              Open Lobbies ({visibleLobbies.length})
            </h2>
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#0d0f14] px-3 py-1.5 text-xs font-bold text-white focus:border-esports-accent focus:outline-none"
            >
              <option value="">All Modes</option>
              <option value="5v5">5v5</option>
              <option value="2v2">2v2</option>
              <option value="DM">DM</option>
              <option value="Retakes">Retakes</option>
            </select>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-8 text-center text-xs text-gray-400">
              Loading lobbies...
            </div>
          ) : visibleLobbies.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-8 text-center text-xs text-gray-400">
              No open scrim lobbies right now. Click <span className="text-white font-bold">Host Lobby</span> to create one.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleLobbies.map((l) => {
                const lpList = playersByLobby[l.id] || [];
                const myEntry = user ? lpList.find((p) => p.user_id === user.id) : null;
                const readyCount = lpList.filter((p) => p.status === 'ready').length;
                const assignedServer = servers[0];
                return (
                  <div
                    key={l.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0d0f14] p-5 shadow-lg"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{l.name || 'Scrim Lobby'}</span>
                        <span className="rounded-md bg-esports-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase text-esports-accent">
                          {l.lobby_format || l.lobby_mode || '5v5'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-gray-400">
                        {l.selected_map_name || 'Map TBD'} · {lpList.length}/{l.max_players || 10} players ({readyCount} ready)
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {l.owner_id === user?.id && (
                        <button
                          type="button"
                          onClick={() => handleCloseLobby(l.id)}
                          className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-bold uppercase text-red-300 hover:bg-red-500/20"
                        >
                          Close
                        </button>
                      )}
                      {myEntry ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleReady(myEntry)}
                            className={`rounded-xl px-3 py-1.5 text-xs font-bold uppercase transition ${
                              myEntry.status === 'ready'
                                ? 'bg-emerald-500 text-black'
                                : 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {myEntry.status === 'ready' ? 'Ready ✓' : 'Ready Up'}
                          </button>
                          {myEntry.status === 'ready' && assignedServer && (
                            <button
                              type="button"
                              onClick={() => copyConnect(assignedServer.ip_address, assignedServer.port)}
                              className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 text-xs font-black uppercase text-black shadow-[0_0_14px_rgba(0,240,255,0.25)]"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Connect IP
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleLeaveLobby(myEntry)}
                            className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-bold uppercase text-red-300"
                          >
                            Leave
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleJoinLobby(l)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3.5 py-1.5 text-xs font-black uppercase text-black shadow-[0_0_14px_rgba(0,240,255,0.25)] hover:brightness-110 transition"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Join
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right (35%): Live Servers */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-heading font-bold uppercase tracking-wider text-white">
              <Server className="h-4 w-4 text-emerald-400" />
              Live Servers ({visibleServers.length})
            </h2>
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#0d0f14] px-3 py-1.5 text-xs font-bold text-white focus:border-esports-accent focus:outline-none"
            >
              <option value="">All Regions</option>
              {[...new Set(servers.map((s) => s.region).filter(Boolean))].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-8 text-center text-xs text-gray-400">
              Scanning servers...
            </div>
          ) : visibleServers.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-8 text-center text-xs text-gray-400">
              No active servers online right now.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleServers.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border border-white/10 bg-[#0d0f14] p-4 shadow-lg space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      <span className="font-mono text-xs font-bold text-white">
                        {s.ip_address}:{s.port}
                      </span>
                    </div>
                    {s.region && (
                      <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-300">
                        {s.region}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyConnect(s.ip_address, s.port)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold uppercase text-white hover:bg-white/10"
                    >
                      <Copy className="h-3 w-3" />
                      Copy IP
                    </button>
                    {s.tv_port && (
                      <a
                        href={`steam://connect/${s.ip_address}:${s.tv_port}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold uppercase text-gray-200 hover:bg-white/10"
                      >
                        GOTV
                      </a>
                    )}
                    <a
                      href={`steam://connect/${s.ip_address}:${s.port}`}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 text-[11px] font-black uppercase text-black shadow-[0_0_14px_rgba(0,240,255,0.25)] hover:brightness-110"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Connect
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Host Lobby Modal */}
      {hostOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] overflow-y-auto bg-black/80 backdrop-blur-sm p-4 flex items-center justify-center"
            onClick={() => setHostOpen(false)}
          >
            <form
              onSubmit={handleCreateLobby}
              onClick={(e) => e.stopPropagation()}
              className="relative my-auto w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-2xl space-y-4"
            >
            <button
              type="button"
              onClick={() => setHostOpen(false)}
              className="absolute right-4 top-4 text-gray-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-lg font-heading font-bold uppercase text-white">Host Scrim / DM Lobby</h3>
            <input
              type="text"
              required
              value={lobbyName}
              onChange={(e) => setLobbyName(e.target.value)}
              placeholder="Lobby Name"
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={lobbyMap}
                onChange={(e) => setLobbyMap(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#141720] px-3 py-2.5 text-xs font-bold text-white"
              >
                <option value="de_mirage">Mirage</option>
                <option value="de_inferno">Inferno</option>
                <option value="de_dust2">Dust 2</option>
                <option value="de_ancient">Ancient</option>
                <option value="de_anubis">Anubis</option>
                <option value="de_nuke">Nuke</option>
              </select>
              <select
                value={lobbyFormat}
                onChange={(e) => setLobbyFormat(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#141720] px-3 py-2.5 text-xs font-bold text-white"
              >
                <option value="5v5">5v5 Scrim</option>
                <option value="2v2">2v2 Wingman</option>
                <option value="DM">Deathmatch</option>
                <option value="Retakes">Retakes</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="rounded border-white/20 bg-transparent text-esports-accent focus:ring-0"
              />
              Private Lobby (Invite Code Only)
            </label>
            <button
              type="submit"
              disabled={creatingLobby}
              className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-2.5 text-xs font-black uppercase tracking-wider text-black shadow-[0_0_18px_rgba(0,240,255,0.3)] hover:brightness-110 transition disabled:opacity-50"
            >
              {creatingLobby ? 'Creating...' : 'Create Lobby'}
            </button>
          </form>
        </div>,
          document.body
        )}
    </div>
  );
};
