import { ArrowLeft, Copy, KeyRound, Save, Settings, Shield, Trophy, UserPlus, Users } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { tournaments } from '../config/tournaments';
import { useAuth } from '../context/AuthContext';
import { getSupabase } from '../services/api/adapters/SupabaseRepository';

export const TeamDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab = ['roster', 'invites', 'settings'].includes(tabParam) ? tabParam : 'roster';
  const setActiveTab = (nextTab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextTab === 'roster') next.delete('tab');
      else next.set('tab', nextTab);
      return next;
    }, { replace: true });
  };

  const [team, setTeam] = useState(null);
  const [members, setMembers] = useState([]);
  const [pins, setPins] = useState([]);
  const [requests, setRequests] = useState([]);
  const [inviteIgn, setInviteIgn] = useState('');
  const [inviteSuggestions, setInviteSuggestions] = useState([]);

  useEffect(() => {
    const q = inviteIgn.trim();
    if (q.length < 2) {
      setInviteSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      const sb = getSupabase();
      if (!sb) return;
      const { data } = await sb
        .from('profiles')
        .select('id, username, display_name, faceit_elo, steam_id, faceit_id, faceit_url, discord_handle')
        .or(
          `username.ilike.%${q}%,display_name.ilike.%${q}%,steam_id.ilike.%${q}%,faceit_id.ilike.%${q}%,faceit_url.ilike.%${q}%,discord_handle.ilike.%${q}%`
        )
        .limit(8);
      setInviteSuggestions(data || []);
    }, 200);
    return () => clearTimeout(timer);
  }, [inviteIgn]);
  const [loading, setLoading] = useState(true);
  const [requested, setRequested] = useState(false);

  const [editDesc, setEditDesc] = useState('');
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [editColor, setEditColor] = useState('#00f0ff');
  const [editStatus, setEditStatus] = useState('active');
  const [editVisibility, setEditVisibility] = useState('public');
  const [saving, setSaving] = useState(false);

  const liveTournaments = tournaments.filter((t) => t.status === 'LIVE' || t.status === 'UPCOMING');
  const isCaptain = Boolean(user && team && team.captain_id === user.id);
  const myMemberRow = user ? members.find((m) => m.user_id === user.id) : null;

  const startersCount = members.filter((m) => m.role !== 'substitute').length;
  const subsCount = members.filter((m) => m.role === 'substitute').length;
  const wingmanReady = startersCount >= 2;
  const fiveVFiveReady = startersCount >= 5;

  const eloValues = members.map((m) => m.faceit_elo).filter((e) => typeof e === 'number');
  const avgElo =
    eloValues.length > 0 ? Math.round(eloValues.reduce((a, b) => a + b, 0) / eloValues.length) : null;

  const loadTeam = async () => {
    setLoading(true);
    const sb = getSupabase();
    if (!sb || !id) {
      setLoading(false);
      return;
    }

    const { data: teamData } = await sb
      .from('teams')
      .select(
        'id, name, tag, region, country, logo_url, description, primary_color, status, visibility, captain_id, wins, losses'
      )
      .eq('id', id)
      .maybeSingle();

    setTeam(teamData || null);

    if (teamData) {
      setEditDesc(teamData.description || '');
      setEditLogoUrl(teamData.logo_url || '');
      setEditColor(teamData.primary_color || '#00f0ff');
      setEditStatus(teamData.status || 'active');
      setEditVisibility(teamData.visibility || 'public');

      const { data: memberData } = await sb
        .from('team_members')
        .select('id, user_id, role, username, faceit_elo')
        .eq('team_id', teamData.id);
      setMembers(memberData || []);

      if (user && teamData.captain_id === user.id) {
        const [{ data: pinData }, { data: reqData }] = await Promise.all([
          sb
            .from('team_pins')
            .select('id, pin_hash, pin_code, is_active, assigned_to')
            .eq('team_id', teamData.id)
            .eq('is_active', true),
          sb
            .from('team_invites')
            .select('id, inviter_id, role, status')
            .eq('team_id', teamData.id)
            .eq('status', 'requested'),
        ]);
        setPins(pinData || []);
        const rawReqs = reqData || [];
        const inviterIds = [...new Set(rawReqs.map((r) => r.inviter_id).filter(Boolean))];
        if (inviterIds.length > 0) {
          const { data: profs } = await sb
            .from('profiles')
            .select('id, username, display_name')
            .in('id', inviterIds);
          const profMap = Object.fromEntries((profs || []).map((p) => [p.id, p]));
          setRequests(rawReqs.map((r) => ({ ...r, requester: profMap[r.inviter_id] || null })));
        } else {
          setRequests(rawReqs);
        }
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadTeam();
    const sb = getSupabase();
    if (!sb || !id) return;
    const ch = sb
      .channel(`team_detail:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_members', filter: `team_id=eq.${id}` }, () => loadTeam())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'team_invites', filter: `team_id=eq.${id}` }, () => loadTeam())
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [id, user]);

  const handleGeneratePin = async () => {
    if (!team) return;
    const sb = getSupabase();
    if (!sb) return;
    const code = `PP-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const { data, error } = await sb
      .from('team_pins')
      .insert({
        team_id: team.id,
        pin_type: 'invite',
        pin_hash: code,
        pin_code: code,
        is_active: true,
      })
      .select('id, pin_hash, pin_code, is_active, assigned_to')
      .single();
    if (error) return toast.error(error.message);
    setPins((prev) => [...prev, data]);
    navigator.clipboard.writeText(code);
    toast.success(`Invite code generated & copied: ${code}`);
  };

  const handleRequestJoin = async () => {
    if (!user) return openAuthModal('login');
    if (!team) return;
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('team_invites').insert({
      team_id: team.id,
      inviter_id: user.id,
      invitee_id: team.captain_id,
      status: 'requested',
      role: 'member',
    });
    if (error) return toast.error(error.message);
    setRequested(true);
    toast.success(`Join request sent to ${team.name}!`);
  };

  const handleRespondRequest = async (reqItem, action) => {
    const sb = getSupabase();
    if (!sb || !team) return;
    const { error } = await sb
      .from('team_invites')
      .update({ status: action, responded_at: new Date().toISOString() })
      .eq('id', reqItem.id);
    if (error) return toast.error(error.message);

    if (action === 'accepted') {
      await sb.from('team_members').insert({
        team_id: team.id,
        user_id: reqItem.inviter_id,
        role: reqItem.role || 'member',
        status: 'active',
      });
      loadTeam();
    }
    setRequests((prev) => prev.filter((r) => r.id !== reqItem.id));
    toast.success(action === 'accepted' ? 'Player approved!' : 'Request declined.');
  };

  const handleInviteByIgn = async (e) => {
    e.preventDefault();
    const q = inviteIgn.trim();
    if (!q || !team || !user) return;
    const sb = getSupabase();
    if (!sb) return;
    const { data: target } = await sb
      .from('profiles')
      .select('id, username, display_name')
      .ilike('username', q)
      .maybeSingle();
    if (!target) return toast.error(`No player found with IGN "${q}".`);
    if (members.some((m) => m.user_id === target.id)) return toast.error('Player is already on the team.');
    const { error } = await sb.from('team_invites').insert({
      team_id: team.id,
      inviter_id: user.id,
      invitee_id: target.id,
      status: 'pending',
      role: 'member',
    });
    if (error) return toast.error(error.message);
    setInviteIgn('');
    toast.success(`Invite sent to ${target.display_name || target.username}!`);
  };

  const handleSetRole = async (member, nextRole) => {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('team_members').update({ role: nextRole }).eq('id', member.id);
    if (error) return toast.error(error.message);
    setMembers((prev) => prev.map((m) => (m.id === member.id ? { ...m, role: nextRole } : m)));
    toast.success(`Updated role to ${nextRole}.`);
  };

  const handleTransferCaptain = async (member) => {
    if (!team || !user) return;
    if (!window.confirm(`Transfer captaincy to ${member.username || 'this player'}?`)) return;
    const sb = getSupabase();
    if (!sb) return;
    const { error: tErr } = await sb.from('teams').update({ captain_id: member.user_id }).eq('id', team.id);
    if (tErr) return toast.error(tErr.message);
    await sb.from('team_members').update({ role: 'captain' }).eq('id', member.id);
    await sb.from('team_members').update({ role: 'co-captain' }).eq('team_id', team.id).eq('user_id', user.id);
    toast.success('Captaincy transferred!');
    loadTeam();
  };

  const handleToggleRole = async (member) => {
    const nextRole = member.role === 'co-captain' ? 'member' : 'co-captain';
    await handleSetRole(member, nextRole);
  };

  const handleRemoveMember = async (memberId, isSelf = false) => {
    if (isSelf && !window.confirm('Are you sure you want to leave this team?')) return;
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('team_members').delete().eq('id', memberId);
    if (error) return toast.error(error.message);
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
    toast.success(isSelf ? 'You left the team.' : 'Member removed.');
  };

  const handleAddSelfAsCaptain = async () => {
    if (!team || !user) return;
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('team_members').insert({
      team_id: team.id,
      user_id: user.id,
      role: 'captain',
      username: user.user_metadata?.username || user.user_metadata?.display_name || null,
      status: 'active',
    });
    if (error) return toast.error(error.message);
    toast.success('Added you to the roster as Captain!');
    loadTeam();
  };

  const handleLogoUpload = async (file) => {
    if (!file || !user || !team) return;
    if (!file.type.startsWith('image/')) return toast.error('Please select a valid image file.');
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be smaller than 5MB.');
    setUploadingLogo(true);
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Storage service unavailable.');
      const ext = file.name.split('.').pop() || 'png';
      const filePath = `teams/${user.id}-${Date.now()}.${ext}`;
      const { error: uploadErr } = await sb.storage.from('avatars').upload(filePath, file, { upsert: true });
      if (uploadErr) throw uploadErr;
      const { data: urlData } = sb.storage.from('avatars').getPublicUrl(filePath);
      if (urlData?.publicUrl) {
        setEditLogoUrl(urlData.publicUrl);
        toast.success('Logo uploaded! Click Save Settings to apply.');
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to upload logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!team) return;
    setSaving(true);
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Service unavailable.');
      const { error } = await sb
        .from('teams')
        .update({
          description: editDesc.trim() || null,
          logo_url: editLogoUrl.trim() || null,
          primary_color: editColor || null,
          status: editStatus,
          visibility: editVisibility,
        })
        .eq('id', team.id);
      if (error) throw error;
      setTeam((prev) => ({
        ...prev,
        description: editDesc.trim() || null,
        logo_url: editLogoUrl.trim() || null,
        primary_color: editColor || null,
        status: editStatus,
        visibility: editVisibility,
      }));
      toast.success('Team settings saved!');
    } catch (err) {
      toast.error(err?.message || 'Failed to update team.');
    } finally {
      setSaving(false);
    }
  };

  const handleDisband = async () => {
    if (!team) return;
    const typed = window.prompt(`Type "${team.name}" to permanently disband this team:`);
    if (typed !== team.name) {
      if (typed !== null) toast.error('Team name did not match. Disband cancelled.');
      return;
    }
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb
      .from('teams')
      .update({ is_disbanded: true, disbanded_at: new Date().toISOString() })
      .eq('id', team.id);
    if (error) return toast.error(error.message);
    toast.success('Team disbanded.');
    navigate('/teams');
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 animate-in fade-in duration-500 relative z-10 font-mono space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/teams"
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Teams
        </Link>
        {team && (
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              toast.success('Team link copied!');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-gray-200 hover:bg-white/10 transition"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Link
          </button>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center text-sm text-gray-400">
          Loading team dossier...
        </div>
      ) : !team ? (
        <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center">
          <Users className="mx-auto mb-3 h-10 w-10 text-gray-500" />
          <h2 className="text-xl font-heading font-bold uppercase text-white">Team Not Found</h2>
          <p className="mt-1 text-xs text-gray-400">This team may have been disbanded or removed.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Branded Hero Banner */}
          <div
            className="overflow-hidden rounded-2xl p-[1.5px] shadow-2xl"
            style={{ background: team.primary_color || 'rgba(255,255,255,0.1)' }}
          >
            <div className="overflow-hidden rounded-[14px] bg-[#0d0f14]">
              <div
                className="h-24 w-full opacity-25"
                style={{ background: team.primary_color || 'linear-gradient(135deg, #00f0ff, #0d0f14)' }}
              />
              <div className="px-6 pb-6">
                <div className="-mt-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="flex items-end gap-4">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-[#0d0f14] bg-[#141720] text-esports-accent font-bold text-xl shadow-lg">
                      {team.logo_url ? (
                        <img src={team.logo_url} alt={team.name} className="h-full w-full object-cover" />
                      ) : (
                        (team.tag || team.name || 'PP').slice(0, 3).toUpperCase()
                      )}
                    </div>
                    <div className="pb-1">
                      <h1 className="text-2xl font-heading font-bold uppercase tracking-wider text-white">
                        {team.tag ? `[${team.tag}] ` : ''}
                        {team.name}
                      </h1>
                      <p className="text-xs text-gray-400">
                        {team.region || 'Global'}
                        {team.country ? ` · ${team.country}` : ''} ·{' '}
                        <span className={team.status === 'active' ? 'text-emerald-400 uppercase' : 'text-gray-400 uppercase'}>
                          {team.status || 'active'}
                        </span>{' '}
                        · <span className="uppercase">{team.visibility || 'public'}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Avg ELO</div>
                      <div className="text-sm font-bold text-esports-accent">{avgElo ?? '—'}</div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Roster</div>
                      <div className="text-sm font-bold text-white">
                        {startersCount} Start{subsCount > 0 ? ` · ${subsCount} Sub` : ''}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Record</div>
                      <div className="text-sm font-bold text-emerald-400">
                        {team.wins ?? 0}W - {team.losses ?? 0}L
                      </div>
                    </div>
                  </div>
                </div>

                {team.description && (
                  <p className="mt-4 border-t border-white/10 pt-4 text-sm text-gray-300">
                    {team.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase border ${
                      wingmanReady
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/10 bg-white/5 text-gray-400'
                    }`}
                  >
                    {wingmanReady ? '✓ Wingman Ready (2v2)' : `Wingman: ${startersCount}/2`}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase border ${
                      fiveVFiveReady
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/10 bg-white/5 text-gray-400'
                    }`}
                  >
                    {fiveVFiveReady ? '✓ 5v5 Comp Ready' : `5v5 Comp: ${startersCount}/5`}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {isCaptain && liveTournaments.length > 0 && (
                    <Link
                      to={`/register/${liveTournaments[0].slug}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition"
                    >
                      <Trophy className="h-3.5 w-3.5" />
                      Register for Tournament
                    </Link>
                  )}
                  {!isCaptain && !myMemberRow && team.status === 'active' && (
                    <button
                      type="button"
                      disabled={requested}
                      onClick={handleRequestJoin}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition disabled:opacity-50"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      {requested ? 'Requested ✓' : 'Request to Join'}
                    </button>
                  )}
                  {!isCaptain && myMemberRow && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(myMemberRow.id, true)}
                      className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-red-300 hover:bg-red-500/20 transition"
                    >
                      Leave Team
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Tab Bar */}
          <div className={`grid rounded-2xl border border-white/10 bg-[#0d0f14] p-1.5 shadow-lg ${isCaptain ? 'grid-cols-3' : 'grid-cols-1'}`}>
            <button
              type="button"
              onClick={() => setActiveTab('roster')}
              className={`rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                activeTab === 'roster' ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              Roster ({members.length})
            </button>
            {isCaptain && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('invites')}
                  className={`rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                    activeTab === 'invites' ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black shadow' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Invites ({requests.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                    activeTab === 'settings' ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black shadow' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Settings
                </button>
              </>
            )}
          </div>

          {/* Tab Content */}
          {activeTab === 'roster' && (
            <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="flex items-center gap-2 text-sm font-heading font-bold uppercase tracking-wider text-white">
                  <Shield className="h-4 w-4 text-esports-accent" />
                  Active Roster
                </h2>
                {isCaptain && !myMemberRow && (
                  <button
                    type="button"
                    onClick={handleAddSelfAsCaptain}
                    className="rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-black hover:brightness-110 transition"
                  >
                    + Add Myself as Captain
                  </button>
                )}
              </div>
              {members.length === 0 ? (
                <p className="text-xs text-gray-400">No members listed yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs"
                    >
                      <div>
                        {m.username ? (
                          <Link
                            to={`/player/${m.username}`}
                            className="font-bold text-white hover:text-esports-accent transition"
                          >
                            {m.username}
                          </Link>
                        ) : (
                          <span className="font-bold text-white">Player</span>
                        )}
                        {m.faceit_elo != null && (
                          <span className="ml-2 text-gray-400">ELO: {m.faceit_elo}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-gradient-to-r from-cyan-400 to-emerald-400/15 px-2 py-0.5 text-[10px] font-bold uppercase text-esports-accent">
                          {m.role || 'member'}
                        </span>
                        {isCaptain && m.user_id !== user?.id && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleRole(m)}
                              className="text-[10px] font-bold text-esports-accent hover:underline"
                            >
                              {m.role === 'co-captain' ? 'Demote' : 'Promote'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSetRole(m, m.role === 'substitute' ? 'member' : 'substitute')}
                              className="text-[10px] font-bold text-amber-300 hover:underline"
                            >
                              {m.role === 'substitute' ? 'Starter' : 'Sub'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTransferCaptain(m)}
                              className="text-[10px] font-bold text-purple-300 hover:underline"
                            >
                              Make Capt
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(m.id)}
                              className="text-[10px] font-bold text-red-400 hover:underline"
                            >
                              Remove
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {isCaptain && activeTab === 'invites' && (
            <div className="space-y-6">
              <form
                onSubmit={handleInviteByIgn}
                className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-3"
              >
                <h2 className="border-b border-white/10 pb-3 text-sm font-heading font-bold uppercase tracking-wider text-white">
                  Invite Player by IGN
                </h2>
                <div className="relative flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={inviteIgn}
                      onChange={(e) => setInviteIgn(e.target.value)}
                      placeholder="Search by IGN, username, Steam ID, Discord, FACEIT ID or URL..."
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-white placeholder-gray-500 focus:border-cyan-400 focus:outline-none"
                    />
                    {inviteSuggestions.length > 0 && (
                      <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-xl border border-white/15 bg-[#0a0d16] shadow-2xl overflow-hidden divide-y divide-white/5">
                        {inviteSuggestions.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-white/5 transition"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setInviteIgn(s.username || s.display_name || '');
                                setInviteSuggestions([]);
                              }}
                              className="flex-1 text-left min-w-0"
                            >
                              <span className="font-bold text-white">{s.display_name || s.username}</span>
                              {s.username && <span className="ml-1.5 text-zinc-400">@{s.username}</span>}
                              <span className="ml-2 text-[10px] font-mono text-cyan-300">
                                {s.faceit_elo ?? '—'} ELO
                              </span>
                            </button>
                            {s.username && (
                              <Link
                                to={`/player/${s.username}`}
                                className="shrink-0 text-[10px] font-bold uppercase text-cyan-400 hover:underline"
                              >
                                View →
                              </Link>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="shrink-0 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 text-xs font-black uppercase tracking-wider text-black hover:brightness-110 transition"
                  >
                    Send Invite
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h2 className="text-sm font-heading font-bold uppercase tracking-wider text-white">
                    Invite Codes
                  </h2>
                  <button
                    type="button"
                    onClick={handleGeneratePin}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Generate Code
                  </button>
                </div>
                {pins.length === 0 ? (
                  <p className="text-xs text-gray-400">No active invite codes yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {pins.map((p) => {
                      const code = p.pin_hash || p.pin_code;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(code);
                            toast.success(`Copied ${code}`);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-mono text-gray-200 hover:border-esports-accent/50 transition"
                        >
                          <Copy className="h-3 w-3 text-esports-accent" />
                          {code}
                          {p.assigned_to && <span className="text-[10px] text-gray-500">(Claimed)</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-3">
                <h2 className="border-b border-white/10 pb-3 text-sm font-heading font-bold uppercase tracking-wider text-amber-400">
                  Join Requests ({requests.length})
                </h2>
                {requests.length === 0 ? (
                  <p className="text-xs text-gray-400">No pending join requests.</p>
                ) : (
                  requests.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs"
                    >
                      {r.requester?.username ? (
                        <Link
                          to={`/player/${r.requester.username}`}
                          className="font-bold text-white hover:text-esports-accent transition"
                        >
                          {r.requester.display_name || r.requester.username}
                          <span className="ml-2 text-gray-400 font-normal uppercase">{r.role || 'member'}</span>
                        </Link>
                      ) : (
                        <span className="font-mono text-gray-200">
                          {r.requester?.display_name || 'Player request'} · {r.role || 'member'}
                        </span>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(r, 'accepted')}
                          className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-300"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(r, 'declined')}
                          className="rounded-lg bg-red-500/15 px-2.5 py-1 text-[10px] font-bold uppercase text-red-300"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {isCaptain && activeTab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-4"
            >
              <h2 className="flex items-center gap-2 border-b border-white/10 pb-3 text-sm font-heading font-bold uppercase tracking-wider text-white">
                <Settings className="h-4 w-4 text-esports-accent" />
                Team Settings
              </h2>
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                  Short Bio / Recruiting Note
                </label>
                <textarea
                  rows={3}
                  maxLength={200}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white focus:border-esports-accent focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                    Team Logo
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#141720] text-xs font-bold text-esports-accent">
                      {editLogoUrl ? (
                        <img src={editLogoUrl} alt="Team logo" className="h-full w-full object-cover" />
                      ) : (
                        (team.tag || team.name || 'PP').slice(0, 3).toUpperCase()
                      )}
                    </div>
                    <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold uppercase text-white hover:bg-white/10 transition">
                      {uploadingLogo ? 'Uploading...' : editLogoUrl ? 'Change Logo' : 'Upload Logo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingLogo}
                        onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                      />
                    </label>
                    {editLogoUrl && (
                      <button
                        type="button"
                        onClick={() => setEditLogoUrl('')}
                        className="text-xs font-bold text-red-400 hover:text-red-300"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                    Brand Color / Fade
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editColor}
                      onChange={(e) => setEditColor(e.target.value)}
                      placeholder="#00f0ff or linear-gradient(...)"
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-mono text-white focus:border-esports-accent focus:outline-none"
                    />
                    <span
                      className="h-9 w-9 shrink-0 rounded-xl border border-white/20"
                      style={{ background: editColor || '#00f0ff' }}
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#141720] px-3 py-2.5 text-xs font-bold text-white"
                  >
                    <option value="active">Open / Active</option>
                    <option value="inactive">Inactive / Closed</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                    Visibility
                  </label>
                  <select
                    value={editVisibility}
                    onChange={(e) => setEditVisibility(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#141720] px-3 py-2.5 text-xs font-bold text-white"
                  >
                    <option value="public">Public Listing</option>
                    <option value="private">Private Team</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Settings'}
                </button>
                <button
                  type="button"
                  onClick={handleDisband}
                  className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-red-300 hover:bg-red-500/20 transition"
                >
                  Disband Team
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
