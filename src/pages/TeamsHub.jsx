import { ArrowLeft, Copy, KeyRound, Plus, Search, Trophy, UserPlus, Users, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import { tournaments } from '../config/tournaments';
import { getSupabase } from '../services/api/adapters/SupabaseRepository';

const REGION_COUNTRIES = {
  'South Asia': ['Pakistan', 'India', 'Bangladesh', 'Sri Lanka', 'Nepal', 'Maldives', 'Bhutan'],
  MENA: ['United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Kuwait', 'Bahrain', 'Oman', 'Egypt', 'Jordan', 'Morocco'],
  SEA: ['Singapore', 'Malaysia', 'Indonesia', 'Philippines', 'Thailand', 'Vietnam'],
  EU: ['United Kingdom', 'Germany', 'France', 'Sweden', 'Denmark', 'Poland', 'Finland', 'Netherlands', 'Spain'],
  NA: ['United States', 'Canada', 'Mexico'],
};

const ALL_COUNTRIES = [...new Set(Object.values(REGION_COUNTRIES).flat())];

const COUNTRY_FLAGS = {
  Pakistan: '🇵🇰',
  India: '🇮🇳',
  Bangladesh: '🇧🇩',
  'Sri Lanka': '🇱🇰',
  Nepal: '🇳🇵',
  Maldives: '🇲🇻',
  Bhutan: '🇧🇹',
  'United Arab Emirates': '🇦🇪',
  'Saudi Arabia': '🇸🇦',
  Qatar: '🇶🇦',
  Kuwait: '🇰🇼',
  Bahrain: '🇧🇭',
  Oman: '🇴🇲',
  Egypt: '🇪🇬',
  Jordan: '🇯🇴',
  Morocco: '🇲🇦',
  Singapore: '🇸🇬',
  Malaysia: '🇲🇾',
  Indonesia: '🇮🇩',
  Philippines: '🇵🇭',
  Thailand: '🇹🇭',
  Vietnam: '🇻🇳',
  'United Kingdom': '🇬🇧',
  Germany: '🇩🇪',
  France: '🇫🇷',
  Sweden: '🇸🇪',
  Denmark: '🇩🇰',
  Poland: '🇵🇱',
  Finland: '🇫🇮',
  Netherlands: '🇳🇱',
  Spain: '🇪🇸',
  'United States': '🇺🇸',
  Canada: '🇨🇦',
  Mexico: '🇲🇽',
};

const BRAND_PRESETS = [
  { label: 'Cyan', value: '#00f0ff' },
  { label: 'Crimson', value: '#ff4655' },
  { label: 'Emerald', value: '#10b981' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Cyber Fade', value: 'linear-gradient(135deg, #00f0ff, #a855f7)' },
  { label: 'Sunset Fade', value: 'linear-gradient(135deg, #ff4655, #f59e0b)' },
  { label: 'Emerald Fade', value: 'linear-gradient(135deg, #10b981, #00f0ff)' },
  { label: 'Holo Prism', value: 'linear-gradient(135deg, #00f0ff, #a855f7, #ff4655, #f59e0b)' },
  { label: 'Holo Chrome', value: 'linear-gradient(135deg, #ffffff, #38bdf8, #c084fc, #ffffff)' },
  { label: 'Stealth', value: 'linear-gradient(135deg, #ffffff, #64748b)' },
];

const COUNTRY_CODE_MAP = {
  PK: 'Pakistan',
  IN: 'India',
  UAE: 'United Arab Emirates',
  SA: 'Saudi Arabia',
  SG: 'Singapore',
  UK: 'United Kingdom',
  GB: 'United Kingdom',
  DE: 'Germany',
  US: 'United States',
};

export const TeamsHub = () => {
  const { user, openAuthModal } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = ['teams', 'open_teams', 'scouting'].includes(tabParam) ? tabParam : 'teams';
  const setTab = (nextTab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextTab === 'teams') next.delete('tab');
      else next.set('tab', nextTab);
      return next;
    }, { replace: true });
  };
  const [myTeams, setMyTeams] = useState([]);
  const [membersByTeam, setMembersByTeam] = useState({});
  const [requestsByTeam, setRequestsByTeam] = useState({});
  const [openTeams, setOpenTeams] = useState([]);
  const [pinsByTeam, setPinsByTeam] = useState({});
  const [freeAgents, setFreeAgents] = useState([]);
  const roleFilter = searchParams.get('role') || '';
  const minElo = searchParams.get('minElo') || '';
  const searchQuery = searchParams.get('q') || '';
  const openTeamSearch = searchParams.get('teamQ') || '';
  const setParam = (key, value) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (!value) next.delete(key);
      else next.set(key, value);
      return next;
    }, { replace: true });
  };
  const setRoleFilter = (v) => setParam('role', v);
  const setMinElo = (v) => setParam('minElo', v);
  const setSearchQuery = (v) => setParam('q', v);
  const setOpenTeamSearch = (v) => setParam('teamQ', v);
  const [requestedTeamIds, setRequestedTeamIds] = useState(new Set());
  const [invitedPlayerIds, setInvitedPlayerIds] = useState(new Set());
  const [inviteTeamId, setInviteTeamId] = useState('');

  const [teamName, setTeamName] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp_team_create_draft') || '{}').teamName || ''; } catch { return ''; }
  });
  const [teamTag, setTeamTag] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp_team_create_draft') || '{}').teamTag || ''; } catch { return ''; }
  });
  const [teamRegion, setTeamRegion] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp_team_create_draft') || '{}').teamRegion || ''; } catch { return ''; }
  });
  const [teamRegionOther, setTeamRegionOther] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp_team_create_draft') || '{}').teamRegionOther || ''; } catch { return ''; }
  });
  const [teamCountry, setTeamCountry] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp_team_create_draft') || '{}').teamCountry || ''; } catch { return ''; }
  });
  const [teamCountryOther, setTeamCountryOther] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp_team_create_draft') || '{}').teamCountryOther || ''; } catch { return ''; }
  });
  const [teamLogoUrl, setTeamLogoUrl] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp_team_create_draft') || '{}').teamLogoUrl || ''; } catch { return ''; }
  });
  const [teamDescription, setTeamDescription] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp_team_create_draft') || '{}').teamDescription || ''; } catch { return ''; }
  });
  const [teamStatus, setTeamStatus] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp_team_create_draft') || '{}').teamStatus || 'active'; } catch { return 'active'; }
  });
  const [teamVisibility, setTeamVisibility] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp_team_create_draft') || '{}').teamVisibility || 'public'; } catch { return 'public'; }
  });
  const [teamColor, setTeamColor] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pp_team_create_draft') || '{}').teamColor || '#00f0ff'; } catch { return '#00f0ff'; }
  });
  const [customShade1, setCustomShade1] = useState('#00f0ff');
  const [customShade2, setCustomShade2] = useState('#a855f7');
  const [useFade, setUseFade] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [teamNameStatus, setTeamNameStatus] = useState(null); // null | 'checking' | 'available' | 'taken'
  const [teamTagStatus, setTeamTagStatus] = useState(null); // null | 'checking' | 'available' | 'taken'
  const createStep = searchParams.get('step') === '2' ? 2 : 1;
  const setCreateStep = (nextStep) => setParam('step', nextStep === 2 ? '2' : '');
  const [agreeTeamTerms, setAgreeTeamTerms] = useState(false);
  const [creating, setCreating] = useState(false);
  const createOpen = searchParams.get('modal') === 'create';
  const setCreateOpen = (open) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (open) {
        next.set('modal', 'create');
      } else {
        next.delete('modal');
        next.delete('step');
      }
      return next;
    }, { replace: true });
  };
  const liveTournaments = tournaments.filter((t) => t.status === 'LIVE' || t.status === 'UPCOMING');

  const loadMyTeams = async () => {
    if (!user) return;
    const sb = getSupabase();
    if (!sb) return;
    const { data } = await sb
      .from('teams')
      .select('id, name, tag, region, status, captain_id')
      .eq('captain_id', user.id)
      .neq('is_disbanded', true)
      .order('created_at', { ascending: false });
    if (data) {
      setMyTeams(data);
      const ids = data.map((t) => t.id);
      if (ids.length > 0) {
        const { data: pins } = await sb
          .from('team_pins')
          .select('id, team_id, pin_hash, is_active, assigned_to')
          .in('team_id', ids)
          .eq('is_active', true);
        const grouped = {};
        (pins || []).forEach((p) => {
          if (!grouped[p.team_id]) grouped[p.team_id] = [];
          grouped[p.team_id].push(p);
        });
        setPinsByTeam(grouped);

        const { data: members } = await sb
          .from('team_members')
          .select('id, team_id, user_id, role, username, faceit_elo')
          .in('team_id', ids);
        const mGrouped = {};
        (members || []).forEach((m) => {
          if (!mGrouped[m.team_id]) mGrouped[m.team_id] = [];
          mGrouped[m.team_id].push(m);
        });
        setMembersByTeam(mGrouped);

        const { data: reqs } = await sb
          .from('team_invites')
          .select('id, team_id, inviter_id, role, status')
          .in('team_id', ids)
          .eq('status', 'requested');
        const rGrouped = {};
        (reqs || []).forEach((r) => {
          if (!rGrouped[r.team_id]) rGrouped[r.team_id] = [];
          rGrouped[r.team_id].push(r);
        });
        setRequestsByTeam(rGrouped);
      }
    }
  };

  const loadOpenTeams = async () => {
    const sb = getSupabase();
    if (!sb) return;
    const { data } = await sb
      .from('teams')
      .select('id, name, tag, region, status, captain_id')
      .eq('status', 'active')
      .neq('is_disbanded', true)
      .order('created_at', { ascending: false })
      .limit(30);
    if (data) setOpenTeams(data);
  };

  const loadFreeAgents = async () => {
    const sb = getSupabase();
    if (!sb) return;
    const { data } = await sb
      .from('profiles')
      .select('id, username, display_name, country, faceit_elo, avatar_url, preferences')
      .eq('is_private', false)
      .order('faceit_elo', { ascending: false, nullsFirst: false })
      .limit(50);

    const lftPlayers = (data || []).filter((p) => p.preferences?.lft_status === true);
    setFreeAgents(lftPlayers);
  };

  useEffect(() => {
    loadMyTeams();
    loadOpenTeams();
    loadFreeAgents();
  }, [user]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'pp_team_create_draft',
        JSON.stringify({
          teamName,
          teamTag,
          teamRegion,
          teamRegionOther,
          teamCountry,
          teamCountryOther,
          teamLogoUrl,
          teamDescription,
          teamStatus,
          teamVisibility,
          teamColor,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    teamName,
    teamTag,
    teamRegion,
    teamRegionOther,
    teamCountry,
    teamCountryOther,
    teamLogoUrl,
    teamDescription,
    teamStatus,
    teamVisibility,
    teamColor,
  ]);

  useEffect(() => {
    if (!createOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setCreateOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createOpen]);

  useEffect(() => {
    if (!createOpen || !user || teamCountry || teamRegion) return;
    const sb = getSupabase();
    if (!sb) return;
    sb.from('profiles')
      .select('country')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        const raw = data?.country?.trim();
        if (!raw) return;
        const resolved = COUNTRY_CODE_MAP[raw.toUpperCase()] || raw;
        const matchedRegion = Object.entries(REGION_COUNTRIES).find(([, list]) =>
          list.some((c) => c.toLowerCase() === resolved.toLowerCase())
        );
        if (matchedRegion) {
          setTeamRegion(matchedRegion[0]);
          const exactCountry = matchedRegion[1].find((c) => c.toLowerCase() === resolved.toLowerCase());
          if (exactCountry) setTeamCountry(exactCountry);
        }
      });
  }, [createOpen, user]);

  useEffect(() => {
    if (!createOpen) return;
    const candidate = teamName.trim();
    if (!candidate || candidate.length < 2) {
      setTeamNameStatus(null);
      return;
    }
    setTeamNameStatus('checking');
    const timer = setTimeout(async () => {
      const sb = getSupabase();
      if (!sb) return setTeamNameStatus(null);
      const { data } = await sb
        .from('teams')
        .select('id')
        .ilike('name', candidate)
        .neq('is_disbanded', true)
        .maybeSingle();
      setTeamNameStatus(data ? 'taken' : 'available');
    }, 400);
    return () => clearTimeout(timer);
  }, [teamName, createOpen]);

  useEffect(() => {
    if (!createOpen) return;
    const candidate = teamTag.trim();
    if (!candidate || candidate.length < 2) {
      setTeamTagStatus(null);
      return;
    }
    setTeamTagStatus('checking');
    const timer = setTimeout(async () => {
      const sb = getSupabase();
      if (!sb) return setTeamTagStatus(null);
      const { data } = await sb
        .from('teams')
        .select('id')
        .ilike('tag', candidate)
        .neq('is_disbanded', true)
        .maybeSingle();
      setTeamTagStatus(data ? 'taken' : 'available');
    }, 400);
    return () => clearTimeout(timer);
  }, [teamTag, createOpen]);

  const handleLogoUpload = async (file) => {
    if (!file || !user) return;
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
        setTeamLogoUrl(urlData.publicUrl);
        toast.success('Team logo uploaded!');
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to upload logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    if (!user) return openAuthModal('login');
    if (!teamName.trim()) return toast.error('Enter a team name.');
    setCreating(true);
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Service unavailable.');

      const { data: team, error: teamErr } = await sb
        .from('teams')
        .insert({
          name: teamName.trim(),
          tag: teamTag.trim().toUpperCase() || null,
          region: (teamRegion === 'Other' ? teamRegionOther : teamRegion).trim() || null,
          country: (teamCountry === 'Other' ? teamCountryOther : teamCountry).trim() || null,
          logo_url: teamLogoUrl.trim() || null,
          description: teamDescription.trim() || null,
          primary_color: teamColor || null,
          captain_id: user.id,
          status: teamStatus,
          visibility: teamVisibility,
        })
        .select('id, name, tag, region, status, captain_id')
        .single();
      if (teamErr) throw teamErr;

      const { error: capErr } = await sb.from('team_members').insert({
        team_id: team.id,
        user_id: user.id,
        role: 'captain',
        username: user.user_metadata?.username || user.user_metadata?.display_name || null,
        status: 'active',
      });
      if (capErr) throw capErr;

      setTeamName('');
      setTeamTag('');
      setTeamRegion('');
      setTeamRegionOther('');
      setTeamCountry('');
      setTeamCountryOther('');
      setTeamLogoUrl('');
      setTeamDescription('');
      setTeamStatus('active');
      setTeamVisibility('public');
      setTeamColor('#00f0ff');
      setTeamNameStatus(null);
      setTeamTagStatus(null);
      setAgreeTeamTerms(false);
      try { localStorage.removeItem('pp_team_create_draft'); } catch {}
      setCreateOpen(false);
      toast.success(`Team "${team.name}" created!`);
      loadMyTeams();
    } catch (err) {
      toast.error(err?.message || 'Failed to create team.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleRecruiting = async (team) => {
    const nextStatus = team.status === 'active' ? 'inactive' : 'active';
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('teams').update({ status: nextStatus }).eq('id', team.id);
    if (error) return toast.error(error.message);
    setMyTeams((prev) => prev.map((t) => (t.id === team.id ? { ...t, status: nextStatus } : t)));
    toast.success(`Team is now ${nextStatus === 'active' ? 'Open / Active' : 'Inactive'}.`);
  };

  const handleGeneratePin = async (teamId) => {
    const sb = getSupabase();
    if (!sb) return;
    const code = `PP-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const { data, error } = await sb
      .from('team_pins')
      .insert({
        team_id: teamId,
        pin_type: 'invite',
        pin_hash: code,
        is_active: true,
      })
      .select('id, team_id, pin_hash, is_active, assigned_to')
      .single();
    if (error) return toast.error(error.message);
    setPinsByTeam((prev) => ({
      ...prev,
      [teamId]: [...(prev[teamId] || []), data],
    }));
    navigator.clipboard.writeText(code);
    toast.success(`Invite code generated & copied: ${code}`);
  };

  const handleToggleRole = async (teamId, member) => {
    const nextRole = member.role === 'co-captain' ? 'member' : 'co-captain';
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('team_members').update({ role: nextRole }).eq('id', member.id);
    if (error) return toast.error(error.message);
    setMembersByTeam((prev) => ({
      ...prev,
      [teamId]: (prev[teamId] || []).map((m) => (m.id === member.id ? { ...m, role: nextRole } : m)),
    }));
    toast.success(`Updated role to ${nextRole}.`);
  };

  const handleRespondJoinRequest = async (reqItem, action) => {
    const sb = getSupabase();
    if (!sb) return;
    const { error: invErr } = await sb
      .from('team_invites')
      .update({ status: action, responded_at: new Date().toISOString() })
      .eq('id', reqItem.id);
    if (invErr) return toast.error(invErr.message);

    if (action === 'accepted') {
      await sb.from('team_members').insert({
        team_id: reqItem.team_id,
        user_id: reqItem.inviter_id,
        role: reqItem.role || 'member',
        status: 'active',
      });
      loadMyTeams();
    }

    setRequestsByTeam((prev) => ({
      ...prev,
      [reqItem.team_id]: (prev[reqItem.team_id] || []).filter((r) => r.id !== reqItem.id),
    }));
    toast.success(action === 'accepted' ? 'Player approved!' : 'Request declined.');
  };

  const handleRemoveMember = async (teamId, memberId) => {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('team_members').delete().eq('id', memberId);
    if (error) return toast.error(error.message);
    setMembersByTeam((prev) => ({
      ...prev,
      [teamId]: (prev[teamId] || []).filter((m) => m.id !== memberId),
    }));
    toast.success('Member removed.');
  };

  const handleDisbandTeam = async (teamId) => {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb
      .from('teams')
      .update({ is_disbanded: true, disbanded_at: new Date().toISOString() })
      .eq('id', teamId);
    if (error) return toast.error(error.message);
    setMyTeams((prev) => prev.filter((t) => t.id !== teamId));
    toast.success('Team disbanded.');
  };

  const handleRequestJoinTeam = async (team) => {
    if (!user) return openAuthModal('login');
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
    setRequestedTeamIds((prev) => new Set([...prev, team.id]));
    toast.success(`Join request sent to ${team.name}!`);
  };

  const handleInvitePlayer = async (player) => {
    if (!user) return openAuthModal('login');
    if (myTeams.length === 0) {
      toast.error('Create a team first before inviting players.');
      setTab('teams');
      return;
    }
    const targetTeam = myTeams.find((t) => t.id === inviteTeamId) || myTeams[0];
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from('team_invites').insert({
      team_id: targetTeam.id,
      inviter_id: user.id,
      invitee_id: player.id,
      status: 'pending',
      role: player.preferences?.primary_role || 'member',
    });
    if (error) return toast.error(error.message);
    setInvitedPlayerIds((prev) => new Set([...prev, player.id]));
    toast.success(`Invited ${player.display_name || player.username} to ${targetTeam.name}!`);
  };

  const filteredAgents = freeAgents.filter((p) => {
    const matchesRole = !roleFilter || p.preferences?.primary_role === roleFilter;
    const minEloNum = minElo ? Number(minElo) : 0;
    const matchesElo = !minEloNum || (p.faceit_elo ?? 0) >= minEloNum;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (p.username || '').toLowerCase().includes(q) ||
      (p.display_name || '').toLowerCase().includes(q) ||
      (p.country || '').toLowerCase().includes(q);
    return matchesRole && matchesElo && matchesQuery;
  });

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 animate-in fade-in duration-500 relative z-10 font-mono space-y-6">
      <div className="w-full space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-white transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Portal
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-heading font-bold uppercase tracking-wider text-white">
                Teams &amp; Free-Agent Scouting
              </h2>
              <p className="mt-1 text-xs text-gray-400">
                Create a competitive roster, generate invite codes, or scout LFT players.
              </p>
            </div>
            <button
              type="button"
              onClick={() => (user ? setCreateOpen(true) : openAuthModal('login'))}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition"
            >
              <Plus className="h-4 w-4" />
              Create Team
            </button>
          </div>

          <div className="mt-5 grid grid-cols-3 rounded-xl border border-white/10 bg-white/5 p-1">
            <button
              type="button"
              onClick={() => setTab('teams')}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold uppercase tracking-wider transition ${
                tab === 'teams' ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              My Teams ({myTeams.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('open_teams')}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold uppercase tracking-wider transition ${
                tab === 'open_teams' ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              Open Teams ({openTeams.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('scouting')}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold uppercase tracking-wider transition ${
                tab === 'scouting' ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black shadow' : 'text-gray-400 hover:text-white'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              LFT Scouting ({freeAgents.length})
            </button>
          </div>
        </div>

        {tab === 'teams' ? (
          myTeams.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center text-sm text-gray-400">
              You haven&apos;t created a team yet. Click <span className="text-white font-bold">Create Team</span> above to get started.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {myTeams.map((team) => (
              <div
                key={team.id}
                className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <Link
                      to={`/team/${team.id}`}
                      className="text-lg font-heading font-bold uppercase text-white hover:text-esports-accent transition"
                    >
                      {team.tag ? `[${team.tag}] ` : ''}
                      {team.name}
                    </Link>
                    <p className="text-xs text-gray-400">
                      {team.region || 'Global'} ·{' '}
                      <span className="text-esports-accent uppercase">{team.status}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleRecruiting(team)}
                      className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
                    >
                      {team.status === 'active' ? 'Set Inactive' : 'Set Active'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGeneratePin(team.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Generate Invite Code
                    </button>
                    {liveTournaments.length > 0 && (
                      <Link
                        to={`/register/${liveTournaments[0].slug}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/25 transition"
                      >
                        <Trophy className="h-3.5 w-3.5" />
                        Register
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDisbandTeam(team.id)}
                      className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-bold uppercase tracking-wider text-red-300 hover:bg-red-500/20 transition"
                    >
                      Disband
                    </button>
                  </div>
                </div>

                {(membersByTeam[team.id] || []).length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Roster ({membersByTeam[team.id].length})
                    </div>
                    {membersByTeam[team.id].map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{m.username || 'Player'}</span>
                          <span className="text-[10px] uppercase text-esports-accent">{m.role}</span>
                        </div>
                        {m.user_id !== user?.id && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleRole(team.id, m)}
                              className="text-[11px] font-bold text-esports-accent hover:underline"
                            >
                              {m.role === 'co-captain' ? 'Demote' : 'Promote'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(team.id, m.id)}
                              className="text-[11px] font-bold text-red-400 hover:text-red-300"
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {(requestsByTeam[team.id] || []).length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      Join Requests ({requestsByTeam[team.id].length})
                    </div>
                    {requestsByTeam[team.id].map((reqItem) => (
                      <div
                        key={reqItem.id}
                        className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs"
                      >
                        <span className="font-mono text-gray-200">
                          Player #{String(reqItem.inviter_id).slice(0, 8)}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleRespondJoinRequest(reqItem, 'accepted')}
                            className="rounded-md bg-emerald-500/20 px-2 py-1 text-[10px] font-bold uppercase text-emerald-300 hover:bg-emerald-500/30"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRespondJoinRequest(reqItem, 'declined')}
                            className="rounded-md bg-red-500/15 px-2 py-1 text-[10px] font-bold uppercase text-red-300 hover:bg-red-500/25"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {(pinsByTeam[team.id] || []).length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                    {pinsByTeam[team.id].map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(p.pin_hash);
                          toast.success(`Copied ${p.pin_hash}`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-mono text-gray-200 hover:border-esports-accent/50 transition"
                      >
                        <Copy className="h-3 w-3 text-esports-accent" />
                        {p.pin_hash}
                        {p.assigned_to && <span className="text-[10px] text-gray-500">(Claimed)</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          )
        ) : tab === 'open_teams' ? (
          <div className="space-y-3">
            <input
              type="text"
              value={openTeamSearch}
              onChange={(e) => setOpenTeamSearch(e.target.value)}
              placeholder="Search open teams by name or region..."
              className="w-full rounded-xl border border-white/10 bg-[#0d0f14] px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
            />
            {openTeams.filter((t) => {
              const q = openTeamSearch.trim().toLowerCase();
              return !q || (t.name || '').toLowerCase().includes(q) || (t.region || '').toLowerCase().includes(q);
            }).length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center text-sm text-gray-400">
                No teams are currently recruiting.
              </div>
            ) : (
              openTeams
                .filter((t) => {
                  const q = openTeamSearch.trim().toLowerCase();
                  return !q || (t.name || '').toLowerCase().includes(q) || (t.region || '').toLowerCase().includes(q);
                })
                .map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0d0f14] p-5 shadow-lg"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">
                        {t.tag ? `[${t.tag}] ` : ''}
                        {t.name}
                      </div>
                      <p className="mt-1 text-xs text-gray-400">
                        {t.region || 'Global'} · <span className="text-emerald-400 uppercase">Recruiting</span>
                      </p>
                    </div>
                    {t.captain_id !== user?.id && (
                      <button
                        type="button"
                        disabled={requestedTeamIds.has(t.id)}
                        onClick={() => handleRequestJoinTeam(t)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition disabled:opacity-50"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {requestedTeamIds.has(t.id) ? 'Requested ✓' : 'Request to Join'}
                      </button>
                    )}
                  </div>
                ))
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search player or country..."
                className="w-full rounded-xl border border-white/10 bg-[#0d0f14] px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
              />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#0d0f14] px-4 py-2.5 text-xs font-bold text-white focus:border-esports-accent focus:outline-none"
              >
                <option value="">All Roles</option>
                <option value="IGL">IGL</option>
                <option value="AWPer">AWPer</option>
                <option value="Rifler">Rifler</option>
                <option value="Entry">Entry</option>
                <option value="Support">Support</option>
              </select>
              <input
                type="number"
                min={0}
                value={minElo}
                onChange={(e) => setMinElo(e.target.value)}
                placeholder="Min ELO"
                className="w-full sm:w-28 rounded-xl border border-white/10 bg-[#0d0f14] px-3.5 py-2.5 text-xs font-bold text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
              />
            </div>

            {filteredAgents.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center text-sm text-gray-400">
                No LFT players match your filters yet.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAgents.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0d0f14] p-5 shadow-lg"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          to={p.username ? `/player/${p.username}` : '#'}
                          className="text-sm font-bold text-white hover:text-esports-accent transition"
                        >
                          {p.display_name || p.username}
                        </Link>
                        {p.preferences?.primary_role && (
                          <span className="rounded-md bg-cyan-500/15 border border-cyan-500/30 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                            {p.preferences.primary_role}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-gray-400">
                        {p.country || 'Global'} · ELO: {p.faceit_elo ?? '—'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {p.username && (
                        <Link
                          to={`/player/${p.username}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
                        >
                          View Profile
                        </Link>
                      )}
                      <button
                        type="button"
                        disabled={invitedPlayerIds.has(p.id)}
                        onClick={() => handleInvitePlayer(p)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition disabled:opacity-50"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {invitedPlayerIds.has(p.id) ? 'Invited ✓' : 'Invite to Team'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {createOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] overflow-y-auto bg-black/80 backdrop-blur-sm p-4 flex items-center justify-center"
            onClick={() => setCreateOpen(false)}
          >
            <form
              onSubmit={handleCreateTeam}
              onClick={(e) => e.stopPropagation()}
              className="relative my-auto w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-2xl space-y-4"
            >
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="absolute right-4 top-4 text-gray-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="space-y-3 pr-8">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-heading font-bold uppercase text-white">
                  {createStep === 1 ? 'Create New Team' : 'Review & Declaration'}
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider text-esports-accent">
                  Step {createStep} / 2
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="h-1.5 rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400" />
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    createStep === 2 ? 'bg-gradient-to-r from-cyan-400 to-emerald-400' : 'bg-white/10'
                  }`}
                />
              </div>
            </div>

            {createStep === 1 ? (
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                    Team Name *
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="e.g. Pixel Palace Wolves"
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                  />
                  {teamNameStatus === 'checking' && (
                    <p className="mt-1 text-[11px] text-gray-400">Checking availability...</p>
                  )}
                  {teamNameStatus === 'available' && (
                    <p className="mt-1 text-[11px] text-emerald-400">Team name is available</p>
                  )}
                  {teamNameStatus === 'taken' && (
                    <p className="mt-1 text-[11px] text-red-400">Team name is already taken</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                      Team Tag
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={teamTag}
                      onChange={(e) => setTeamTag(e.target.value.toUpperCase())}
                      placeholder="PP"
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white uppercase placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                    />
                    {teamTagStatus === 'available' && (
                      <p className="mt-1 text-[11px] text-emerald-400">Tag available</p>
                    )}
                    {teamTagStatus === 'taken' && (
                      <p className="mt-1 text-[11px] text-red-400">Tag already taken</p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                      Region
                    </label>
                    <select
                      value={teamRegion}
                      onChange={(e) => {
                        const nextRegion = e.target.value;
                        setTeamRegion(nextRegion);
                        const allowed = REGION_COUNTRIES[nextRegion];
                        if (allowed && teamCountry && teamCountry !== 'Other' && !allowed.includes(teamCountry)) {
                          setTeamCountry('');
                          setTeamCountryOther('');
                        }
                      }}
                      className="w-full rounded-xl border border-white/10 bg-[#141720] px-3 py-2.5 text-xs font-bold text-white focus:border-esports-accent focus:outline-none"
                    >
                      <option value="">Select Region...</option>
                      <option value="South Asia">South Asia (SA)</option>
                      <option value="MENA">Middle East (MENA)</option>
                      <option value="SEA">Southeast Asia (SEA)</option>
                      <option value="EU">Europe (EU)</option>
                      <option value="NA">North America (NA)</option>
                      <option value="Global">Global</option>
                      <option value="Other">Other...</option>
                    </select>
                    {teamRegion === 'Other' && (
                      <input
                        type="text"
                        value={teamRegionOther}
                        onChange={(e) => setTeamRegionOther(e.target.value)}
                        placeholder="Specify region"
                        className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                      />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                      Country
                    </label>
                    <select
                      value={teamCountry}
                      onChange={(e) => setTeamCountry(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#141720] px-3 py-2.5 text-xs font-bold text-white focus:border-esports-accent focus:outline-none"
                    >
                      <option value="">Select Country...</option>
                      {(REGION_COUNTRIES[teamRegion] || ALL_COUNTRIES).map((c) => (
                        <option key={c} value={c}>
                          {COUNTRY_FLAGS[c] ? `${COUNTRY_FLAGS[c]} ` : ''}
                          {c}
                        </option>
                      ))}
                      <option value="Other">Other...</option>
                    </select>
                    {teamCountry === 'Other' && (
                      <input
                        type="text"
                        value={teamCountryOther}
                        onChange={(e) => setTeamCountryOther(e.target.value)}
                        placeholder="Specify country"
                        className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                      />
                    )}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                      Brand Color / Fade
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {BRAND_PRESETS.map(({ label, value }) => (
                        <button
                          key={label}
                          type="button"
                          title={label}
                          onClick={() => setTeamColor(value)}
                          aria-label={`Select ${label}`}
                          className={`h-6 w-6 rounded-full border-2 transition ${
                            teamColor === value
                              ? 'border-white scale-110'
                              : 'border-transparent opacity-80 hover:opacity-100'
                          }`}
                          style={{ background: value }}
                        />
                      ))}
                      <input
                        type="color"
                        title="Custom hex color"
                        value={teamColor.startsWith('#') ? teamColor : customShade1}
                        onChange={(e) => {
                          setCustomShade1(e.target.value);
                          setTeamColor(useFade ? `linear-gradient(135deg, ${e.target.value}, ${customShade2})` : e.target.value);
                        }}
                        className="h-6 w-6 cursor-pointer rounded-full border border-white/20 bg-transparent p-0"
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={7}
                        value={customShade1}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCustomShade1(v);
                          if (/^#[0-9a-f]{6}$/i.test(v)) {
                            setTeamColor(useFade ? `linear-gradient(135deg, ${v}, ${customShade2})` : v);
                          }
                        }}
                        placeholder="#00f0ff"
                        className="w-20 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-mono text-white focus:border-esports-accent focus:outline-none"
                      />
                      <label className="flex items-center gap-1 text-[10px] text-gray-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useFade}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setUseFade(checked);
                            setTeamColor(
                              checked
                                ? `linear-gradient(135deg, ${customShade1}, ${customShade2})`
                                : customShade1
                            );
                          }}
                          className="rounded border-white/20 bg-transparent text-esports-accent focus:ring-0"
                        />
                        Fade
                      </label>
                      {useFade && (
                        <>
                          <input
                            type="color"
                            title="Secondary shade"
                            value={/^#[0-9a-f]{6}$/i.test(customShade2) ? customShade2 : '#a855f7'}
                            onChange={(e) => {
                              setCustomShade2(e.target.value);
                              setTeamColor(`linear-gradient(135deg, ${customShade1}, ${e.target.value})`);
                            }}
                            className="h-5 w-5 cursor-pointer rounded-full border border-white/20 bg-transparent p-0"
                          />
                          <input
                            type="text"
                            maxLength={7}
                            value={customShade2}
                            onChange={(e) => {
                              const v = e.target.value;
                              setCustomShade2(v);
                              if (/^#[0-9a-f]{6}$/i.test(v)) {
                                setTeamColor(`linear-gradient(135deg, ${customShade1}, ${v})`);
                              }
                            }}
                            placeholder="#a855f7"
                            className="w-20 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-mono text-white focus:border-esports-accent focus:outline-none"
                          />
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                    Team Logo (URL or Upload)
                  </label>
                  <div className="flex items-center gap-2">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-[#141720] text-[10px] font-bold text-white"
                      style={{ borderColor: teamColor || 'rgba(255,255,255,0.1)' }}
                    >
                      {teamLogoUrl ? (
                        <img src={teamLogoUrl} alt="Logo" className="h-full w-full object-cover" />
                      ) : (
                        (teamTag || teamName || 'PP').slice(0, 3).toUpperCase()
                      )}
                    </div>
                    <input
                      type="url"
                      value={teamLogoUrl}
                      onChange={(e) => setTeamLogoUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                    />
                    <label className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold uppercase text-white hover:bg-white/10 transition">
                      {uploadingLogo ? '...' : 'Upload'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingLogo}
                        onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-gray-300">
                      Short Bio / Recruiting Note
                    </label>
                    <span className="text-[10px] text-gray-500">{teamDescription.length}/200</span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={200}
                    value={teamDescription}
                    onChange={(e) => setTeamDescription(e.target.value)}
                    placeholder="Playstyle, schedule, or roles you need..."
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-300">
                      Recruiting Status
                    </label>
                    <select
                      value={teamStatus}
                      onChange={(e) => setTeamStatus(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#141720] px-3 py-2.5 text-xs font-bold text-white focus:border-esports-accent focus:outline-none"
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
                      value={teamVisibility}
                      onChange={(e) => setTeamVisibility(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#141720] px-3 py-2.5 text-xs font-bold text-white focus:border-esports-accent focus:outline-none"
                    >
                      <option value="public">Public Listing</option>
                      <option value="private">Private Team</option>
                    </select>
                  </div>
                </div>
            <button
              type="button"
              onClick={() => {
                if (!teamName.trim()) return toast.error('Enter a team name first.');
                if (teamNameStatus === 'taken') return toast.error('That team name is already taken.');
                if (teamTagStatus === 'taken') return toast.error('That team tag is already taken.');
                setCreateStep(2);
              }}
              className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition"
            >
              Next: Review &amp; Confirm →
            </button>
              </div>
            ) : (
              <div className="space-y-4">
            {/* Live Team Card Preview */}
            <div
              className="rounded-xl p-[1.5px] shadow-lg"
              style={{ background: teamColor || 'rgba(255,255,255,0.1)' }}
            >
              <div className="rounded-[10px] bg-[#0d0f14]/95 p-3.5 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Team Preview
              </div>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#141720] text-esports-accent font-bold text-xs">
                  {teamLogoUrl ? (
                    <img src={teamLogoUrl} alt="Logo preview" className="h-full w-full object-cover" />
                  ) : (
                    (teamTag || teamName || 'PP').slice(0, 3).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-heading font-bold uppercase text-white">
                    {teamTag ? `[${teamTag.toUpperCase()}] ` : ''}
                    {teamName || 'Team Name'}
                  </div>
                  <div className="text-[11px] text-gray-400">
                    {(teamRegion === 'Other' ? teamRegionOther : teamRegion) || 'Region'}
                    {(teamCountry === 'Other' ? teamCountryOther : teamCountry)
                      ? ` · ${teamCountry === 'Other' ? teamCountryOther : teamCountry}`
                      : ''}{' '}
                    ·{' '}
                    <span className={teamStatus === 'active' ? 'text-emerald-400' : 'text-gray-400'}>
                      {teamStatus === 'active' ? 'Active' : 'Inactive'}
                    </span>{' '}
                    · {teamVisibility}
                  </div>
                </div>
              </div>
              {teamDescription && (
                <p className="text-[11px] text-gray-300 line-clamp-2">{teamDescription}</p>
              )}
              </div>
            </div>

            {/* Captain Declaration & Fair-Play Terms */}
            <label className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={agreeTeamTerms}
                onChange={(e) => setAgreeTeamTerms(e.target.checked)}
                className="mt-0.5 rounded border-white/20 bg-transparent text-esports-accent focus:ring-0"
              />
              <span>
                I declare that I am the authorized captain of this team and agree to the{' '}
                <strong className="text-white">Pixel Palace Rules, Fair-Play Policy &amp; Anti-Cheat Terms</strong>.
              </span>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCreateStep(1)}
                className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition"
              >
                ← Back
              </button>
              <button
                type="submit"
                disabled={creating || !agreeTeamTerms}
                className="w-full rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition disabled:opacity-50"
              >
                {creating ? 'Creating...' : 'Create Team'}
              </button>
            </div>
              </div>
            )}
          </form>
        </div>,
          document.body
        )}
    </div>
  );
};
