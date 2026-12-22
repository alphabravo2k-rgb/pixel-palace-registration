import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Copy,
  Eye,
  Gamepad2,
  Globe,
  Link2,
  Lock,
  MessageSquare,
  RefreshCw,
  Save,
  Shield,
  Trophy,
  Tv,
  User,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import { getSupabase } from '../services/api/adapters/SupabaseRepository';
import { DiscordIcon, FaceitIcon, SteamIcon, TwitchIcon } from '../components/ui/BrandIcons';

export const Profile = () => {
  const { user, loading, openAuthModal } = useAuth();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(null); // 'avatar' | 'banner' | null
  const [syncingFaceit, setSyncingFaceit] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab = ['overview', 'matches', 'teams'].includes(tabParam) ? tabParam : 'overview';
  const setActiveTab = (nextTab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextTab === 'overview') next.delete('tab');
      else next.set('tab', nextTab);
      return next;
    }, { replace: true });
  };
  const [matches, setMatches] = useState([]);
  const [eloRecord, setEloRecord] = useState(null);
  const [teams, setTeams] = useState([]);
  const [invites, setInvites] = useState([]);
  const [inviteCode, setInviteCode] = useState('');
  const [initialUsername, setInitialUsername] = useState('');
  const [lastUsernameChange, setLastUsernameChange] = useState(null);
  const [usernameStatus, setUsernameStatus] = useState(null); // null | 'checking' | 'available' | 'taken' | 'invalid'
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const [form, setForm] = useState({
    username: '',
    display_name: '',
    bio: '',
    country: '',
    timezone: '',
    server_preference: '',
    steam_id: '',
    faceit_id: '',
    faceit_url: '',
    discord_handle: '',
    riot_id: '',
    twitch_handle: '',
    is_private: false,
    show_elo: true,
    show_stats: true,
    lft_status: false,
    primary_role: '',
  });

  const [meta, setMeta] = useState({
    avatar_url: null,
    banner_url: null,
    faceit_elo: null,
    total_matches: 0,
    reputation_score: null,
    karma_score: null,
    verification_status: null,
    hwid_verified: false,
  });

  useEffect(() => {
    if (!user) return;
    const fallbackName =
      user.user_metadata?.display_name ||
      user.user_metadata?.username ||
      user.email?.split('@')[0] ||
      '';

    setForm((prev) => ({
      ...prev,
      display_name: fallbackName,
      username: user.user_metadata?.username || '',
      steam_id: user.user_metadata?.steam_id || '',
      faceit_id: user.user_metadata?.faceit_id || '',
      discord_handle: user.user_metadata?.discord_handle || '',
    }));

    const sb = getSupabase();
    if (!sb) return;
    sb.from('profiles')
      .select(
        'username, display_name, bio, country, timezone, server_preference, steam_id, faceit_id, faceit_url, faceit_elo, discord_handle, riot_id, twitch_handle, avatar_url, banner_url, reputation_score, karma_score, total_matches, verification_status, hwid_verified, is_private, show_elo, show_stats, preferences, last_username_change'
      )
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setForm((prev) => ({
          ...prev,
          username: data.username ?? prev.username,
          display_name: data.display_name || data.username || prev.display_name,
          bio: data.bio ?? '',
          country: data.country ?? '',
          timezone: data.timezone ?? '',
          server_preference: data.server_preference ?? '',
          steam_id: data.steam_id ?? prev.steam_id,
          faceit_id: data.faceit_id ?? prev.faceit_id,
          faceit_url: data.faceit_url ?? '',
          discord_handle: data.discord_handle ?? prev.discord_handle,
          riot_id: data.riot_id ?? '',
          twitch_handle: data.twitch_handle ?? '',
          is_private: Boolean(data.is_private),
          show_elo: data.show_elo ?? true,
          show_stats: data.show_stats ?? true,
          lft_status: Boolean(data.preferences?.lft_status),
          primary_role: data.preferences?.primary_role ?? '',
        }));
        setInitialUsername(data.username ?? '');
        setLastUsernameChange(data.last_username_change ?? null);
        setMeta({
          avatar_url: data.avatar_url ?? null,
          banner_url: data.banner_url ?? null,
          faceit_elo: data.faceit_elo ?? null,
          total_matches: data.total_matches ?? 0,
          reputation_score: data.reputation_score ?? null,
          karma_score: data.karma_score ?? null,
          verification_status: data.verification_status ?? null,
          hwid_verified: Boolean(data.hwid_verified),
        });
      });

    // Fetch recent match history
    sb.from('match_players')
      .select('id, match_id, team_slot, role, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10)
      .then(({ data }) => {
        if (data) setMatches(data);
      });

    // Fetch player_elo record
    sb.from('player_elo')
      .select('elo, wins, losses')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setEloRecord(data);
      });

    // Fetch user teams
    sb.from('team_members')
      .select('id, role, team:team_id(id, name, tag)')
      .eq('user_id', user.id)
      .then(({ data }) => {
        if (data) setTeams(data);
      });

    // Fetch pending team invites
    const fetchInvites = () => {
      sb.from('team_invites')
        .select('id, status, role, team:team_id(id, name, tag)')
        .eq('invitee_id', user.id)
        .eq('status', 'pending')
        .then(({ data }) => {
          if (data) setInvites(data);
        });
    };
    fetchInvites();

    const inviteChannel = sb
      .channel(`team_invites:${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'team_invites', filter: `invitee_id=eq.${user.id}` },
        () => {
          fetchInvites();
        }
      )
      .subscribe();

    return () => {
      sb.removeChannel(inviteChannel);
    };
  }, [user]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    const candidate = form.username.trim();
    if (!candidate || !user) {
      setUsernameStatus(null);
      return;
    }
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(candidate)) {
      setUsernameStatus('invalid');
      return;
    }

    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      const sb = getSupabase();
      if (!sb) {
        setUsernameStatus(null);
        return;
      }
      const { data } = await sb
        .from('profiles')
        .select('id')
        .ilike('username', candidate)
        .neq('id', user.id)
        .maybeSingle();

      setUsernameStatus(data ? 'taken' : 'available');
    }, 400);

    return () => clearTimeout(timer);
  }, [form.username, user]);

  const handleSyncFaceit = async () => {
    if (!form.faceit_id.trim() && !form.steam_id.trim()) {
      toast.error('Enter your FACEIT nickname or Steam ID first.');
      return;
    }
    setSyncingFaceit(true);
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Authentication service is temporarily unavailable.');

      const isUuid = /^[0-9a-f-]{36}$/i.test(form.faceit_id.trim());
      const { data, error } = await sb.functions.invoke('faceit-api', {
        body: isUuid
          ? {
              action: 'extract',
              playerId: form.faceit_id.trim(),
              steamId: form.steam_id.trim() || undefined,
            }
          : {
              action: 'search',
              nickname: form.faceit_id.trim() || undefined,
              steamId: form.steam_id.trim() || undefined,
            },
      });

      if (error) throw error;

      const player = data?.player || data?.items?.[0] || data;
      const isNickUuid = /^[0-9a-f-]{36}$/i.test(player?.nickname || '');
      const nickname = !isNickUuid && player?.nickname ? player.nickname : form.faceit_id.trim();
      const nextElo =
        player?.games?.cs2?.faceit_elo ??
        player?.elo ??
        player?.games?.csgo?.faceit_elo ??
        meta.faceit_elo;
      const nextAvatar = meta.avatar_url || player?.avatar || null;

      if (user) {
        const { error: dbErr } = await sb
          .from('profiles')
          .update({
            faceit_id: nickname || null,
            faceit_elo: nextElo ?? null,
            avatar_url: nextAvatar,
          })
          .eq('id', user.id);
        if (dbErr) throw dbErr;
      }

      if (nickname) updateField('faceit_id', nickname);
      setMeta((prev) => ({
        ...prev,
        faceit_elo: nextElo ?? prev.faceit_elo,
        avatar_url: nextAvatar,
      }));
      const displayNick = /^[0-9a-f-]{36}$/i.test(nickname || '') ? '' : ` (${nickname})`;
      toast.success(
        `Synced FACEIT${displayNick}${nextElo ? ` · ${nextElo} ELO` : ''}`
      );
    } catch (err) {
      toast.error(err?.message || 'FACEIT sync failed. Please try again.');
    } finally {
      setSyncingFaceit(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (!currentPassword) {
      toast.error('Enter your current password first.');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('Passwords do not match.');
      return;
    }
    setUpdatingPassword(true);
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Authentication service is temporarily unavailable.');

      const { error: verifyErr } = await sb.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (verifyErr) {
        toast.error('Current password is incorrect.');
        return;
      }

      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      toast.success('Password updated!');
    } catch (err) {
      toast.error(err?.message || 'Failed to update password.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleJoinByCode = async () => {
    const code = inviteCode.trim();
    if (!code || !user) {
      toast.error('Enter a team invite code first.');
      return;
    }
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Service unavailable.');

      const { data: pin, error: pinErr } = await sb
        .from('team_pins')
        .select('id, team_id, is_active, assigned_to')
        .eq('pin_hash', code)
        .eq('is_active', true)
        .maybeSingle();

      if (pinErr) throw pinErr;
      if (!pin || pin.assigned_to) {
        toast.error('Invalid or already claimed invite code.');
        return;
      }

      const { error: memberErr } = await sb.from('team_members').insert({
        team_id: pin.team_id,
        user_id: user.id,
        role: 'member',
        username: form.username || form.display_name || null,
        faceit_elo: meta.faceit_elo ?? null,
        status: 'active',
      });
      if (memberErr) throw memberErr;

      await sb
        .from('team_pins')
        .update({ assigned_to: user.id, claimed_at: new Date().toISOString() })
        .eq('id', pin.id);

      const { data: refreshedTeams } = await sb
        .from('team_members')
        .select('id, role, team:team_id(id, name, tag)')
        .eq('user_id', user.id);
      if (refreshedTeams) setTeams(refreshedTeams);

      setInviteCode('');
      toast.success('Joined team!');
    } catch (err) {
      toast.error(err?.message || 'Could not redeem invite code.');
    }
  };

  const handleRespondInvite = async (invite, status) => {
    if (!user) return;
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Service unavailable.');

      const { error: invErr } = await sb
        .from('team_invites')
        .update({ status, responded_at: new Date().toISOString() })
        .eq('id', invite.id);
      if (invErr) throw invErr;

      if (status === 'accepted' && invite.team?.id) {
        const { error: memberErr } = await sb.from('team_members').insert({
          team_id: invite.team.id,
          user_id: user.id,
          role: invite.role || 'member',
          username: form.username || form.display_name || null,
          faceit_elo: meta.faceit_elo ?? null,
          status: 'active',
        });
        if (memberErr) throw memberErr;

        const { data: refreshedTeams } = await sb
          .from('team_members')
          .select('id, role, team:team_id(id, name, tag)')
          .eq('user_id', user.id);
        if (refreshedTeams) setTeams(refreshedTeams);
      }

      setInvites((prev) => prev.filter((i) => i.id !== invite.id));
      toast.success(status === 'accepted' ? 'Invite accepted!' : 'Invite declined.');
    } catch (err) {
      toast.error(err?.message || 'Failed to update invite.');
    }
  };

  // Handle Steam OpenID callback
  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(window.location.search);
    const claimedId = params.get('openid.claimed_id');
    const match = claimedId?.match(/\/id\/(\d{17})$/);
    if (!match) return;
    const steam64 = match[1];
    updateField('steam_id', steam64);
    const sb = getSupabase();
    if (sb) {
      sb.from('profiles').upsert({ id: user.id, steam_id: steam64 }).then(() => {
        toast.success(`Steam linked (${steam64})!`);
      });
    }
    window.history.replaceState({}, '', '/profile');
  }, [user]);

  const handleLinkSteam = () => {
    const returnTo = `${window.location.origin}/profile`;
    const params = new URLSearchParams({
      'openid.ns': 'http://specs.openid.net/auth/2.0',
      'openid.mode': 'checkid_setup',
      'openid.return_to': returnTo,
      'openid.realm': window.location.origin,
      'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
      'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select',
    });
    window.location.href = `https://steamcommunity.com/openid/login?${params.toString()}`;
  };

  const handleLinkDiscord = async () => {
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Authentication service is temporarily unavailable.');
      const { error } = await sb.auth.linkIdentity({
        provider: 'discord',
        options: { redirectTo: window.location.href },
      });
      if (error) throw error;
    } catch (err) {
      toast.error(err?.message || 'Discord linking failed.');
    }
  };

  const handleImageUpload = async (type, file) => {
    if (!file || !user) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be smaller than 5MB.');
      return;
    }

    setUploading(type);
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Storage service is temporarily unavailable.');

      const ext = file.name.split('.').pop() || 'png';
      const filePath = `${user.id}/${type}-${Date.now()}.${ext}`;
      const bucket = type === 'avatar' ? 'avatars' : 'banners';

      const { error: uploadErr } = await sb.storage
        .from(bucket)
        .upload(filePath, file, { upsert: true });

      if (uploadErr) throw uploadErr;

      const { data: urlData } = sb.storage.from(bucket).getPublicUrl(filePath);
      const publicUrl = urlData?.publicUrl;
      if (!publicUrl) throw new Error('Could not retrieve uploaded image URL.');

      const column = type === 'avatar' ? 'avatar_url' : 'banner_url';
      const { error: dbErr } = await sb
        .from('profiles')
        .update({ [column]: publicUrl })
        .eq('id', user.id);
      if (dbErr) throw dbErr;

      setMeta((prev) => ({ ...prev, [column]: publicUrl }));
      toast.success(`${type === 'avatar' ? 'Avatar' : 'Banner'} updated!`);
    } catch (err) {
      toast.error(err?.message || `Failed to upload ${type}.`);
    } finally {
      setUploading(null);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user) return;
    if (usernameStatus === 'taken') {
      toast.error('That username is already taken.');
      return;
    }
    if (usernameStatus === 'invalid') {
      toast.error('Username must be 3-24 characters (letters, numbers, underscores).');
      return;
    }
    setSaving(true);
    try {
      const sb = getSupabase();
      if (!sb) throw new Error('Authentication service is temporarily unavailable.');

      const { error: authErr } = await sb.auth.updateUser({
        data: {
          display_name: form.display_name.trim(),
          username: form.username.trim(),
          steam_id: form.steam_id.trim(),
          faceit_id: form.faceit_id.trim(),
          discord_handle: form.discord_handle.trim(),
        },
      });
      if (authErr) throw authErr;

      const usernameChanged = form.username.trim() && form.username.trim() !== initialUsername;
      if (usernameChanged && lastUsernameChange) {
        const daysSince = (Date.now() - new Date(lastUsernameChange).getTime()) / (1000 * 60 * 60 * 24);
        if (daysSince < 180) {
          toast.error(`Username can only be changed once every 6 months (${Math.ceil(180 - daysSince)}d left).`);
          setSaving(false);
          return;
        }
      }

      const { error: profileErr } = await sb
        .from('profiles')
        .update({
          username: form.username.trim() || null,
          ...(usernameChanged ? { last_username_change: new Date().toISOString() } : {}),
          display_name: form.display_name.trim(),
          bio: form.bio.trim() || null,
          country: form.country.trim() || null,
          timezone: form.timezone.trim() || null,
          server_preference: form.server_preference.trim() || null,
          steam_id: form.steam_id.trim() || null,
          faceit_id: form.faceit_id.trim() || null,
          faceit_url: form.faceit_url.trim() || null,
          discord_handle: form.discord_handle.trim() || null,
          riot_id: form.riot_id.trim() || null,
          twitch_handle: form.twitch_handle.trim() || null,
          is_private: form.is_private,
          show_elo: form.show_elo,
          show_stats: form.show_stats,
          preferences: {
            lft_status: form.lft_status,
            primary_role: form.primary_role || null,
          },
        })
        .eq('id', user.id);
      if (profileErr) throw profileErr;

      toast.success('Player profile updated!');
    } catch (err) {
      toast.error(err?.message || 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 animate-in fade-in duration-500 relative z-10 font-mono space-y-6">
      <div className="w-full">
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-white transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Portal
          </Link>
          {user && form.username && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/player/${form.username}`;
                  navigator.clipboard.writeText(url);
                  toast.success('Profile link copied!');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-gray-200 hover:bg-white/10 transition"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Link
              </button>
              <Link
                to={`/player/${form.username}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-esports-accent hover:bg-white/10 transition"
              >
                View Public Profile
              </Link>
            </div>
          )}
        </div>

        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center text-sm text-gray-400">
            Loading player profile...
          </div>
        ) : !user ? (
          <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center">
            <Shield className="mx-auto mb-3 h-10 w-10 text-esports-accent" />
            <h2 className="text-xl font-heading font-bold uppercase text-white">
              Player Profile Locked
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              Sign in or create an account to manage your competitive profile and linked IDs.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="mt-5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-black hover:brightness-110 transition"
            >
              Sign In / Register
            </button>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* Hero Banner & Stats */}
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f14] shadow-2xl">
              <div
                className="relative h-32 w-full bg-gradient-to-r from-esports-accent/25 via-[#151924] to-purple-500/20 bg-cover bg-center"
                style={meta.banner_url ? { backgroundImage: `url(${meta.banner_url})` } : undefined}
              >
                <label className="absolute right-4 top-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/60 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-md hover:border-esports-accent/60 hover:text-esports-accent transition">
                  <Camera className="h-3.5 w-3.5" />
                  {uploading === 'banner' ? 'Uploading...' : 'Edit Banner'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploading !== null}
                    onChange={(e) => handleImageUpload('banner', e.target.files?.[0])}
                  />
                </label>
              </div>
              <div className="px-6 pb-6">
                <div className="-mt-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="flex items-end gap-4">
                    <div className="relative group flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-4 border-[#0d0f14] bg-[#161a23] text-esports-accent shadow-lg">
                      {meta.avatar_url ? (
                        <img
                          src={meta.avatar_url}
                          alt={form.display_name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-9 w-9" />
                      )}
                      <label
                        title="Upload avatar"
                        className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 transition"
                      >
                        <Camera className="h-5 w-5 text-white" />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploading !== null}
                          onChange={(e) => handleImageUpload('avatar', e.target.files?.[0])}
                        />
                      </label>
                    </div>
                    <div className="pb-1">
                      <div className="flex items-center gap-2">
                        <h2 className="text-xl font-heading font-bold uppercase tracking-wider text-white">
                          {form.display_name || 'Player'}
                        </h2>
                        {meta.hwid_verified && (
                          <span
                            title="HWID Verified"
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-400 border border-emerald-500/30"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Verified
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400">
                        {form.username ? `@${form.username} · ` : ''}
                        {user.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        ELO
                      </div>
                      <div className="text-sm font-bold text-esports-accent">
                        {meta.faceit_elo ?? '—'}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Matches
                      </div>
                      <div className="text-sm font-bold text-white">{meta.total_matches}</div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Reputation
                      </div>
                      <div className="text-sm font-bold text-emerald-400">
                        {meta.reputation_score ?? meta.karma_score ?? '—'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tab Bar */}
            <div className="grid grid-cols-3 rounded-2xl border border-white/10 bg-[#0d0f14] p-1.5 shadow-lg">
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'matches', label: 'Match History' },
                { id: 'teams', label: 'Teams & Invites' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider transition ${
                    activeTab === tab.id
                      ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-black font-black shadow'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'overview' && (
              <>
                {/* Identity & Region */}
            <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-4">
              <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                <Globe className="h-4 w-4 text-esports-accent" />
                <h3 className="text-sm font-heading font-bold uppercase tracking-wider text-white">
                  Identity & Region
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-300">
                    Display Name / IGN
                  </label>
                  <input
                    type="text"
                    required
                    value={form.display_name}
                    onChange={(e) => updateField('display_name', e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white focus:border-esports-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-300">
                    Username
                  </label>
                  <input
                    type="text"
                    value={form.username}
                    onChange={(e) => updateField('username', e.target.value)}
                    placeholder="player_handle"
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                  />
                  {usernameStatus === 'checking' && (
                    <p className="mt-1 text-[11px] text-gray-400">Checking availability...</p>
                  )}
                  {usernameStatus === 'available' && (
                    <p className="mt-1 text-[11px] text-emerald-400">Username is available</p>
                  )}
                  {usernameStatus === 'taken' && (
                    <p className="mt-1 text-[11px] text-red-400">Username is already taken</p>
                  )}
                  {usernameStatus === 'invalid' && (
                    <p className="mt-1 text-[11px] text-amber-400">
                      3–24 characters: letters, numbers, or underscores only
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-300">
                  Bio
                </label>
                <textarea
                  rows={2}
                  value={form.bio}
                  onChange={(e) => updateField('bio', e.target.value)}
                  placeholder="Role, experience, or LFT status..."
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-300">
                    Country
                  </label>
                  <input
                    type="text"
                    value={form.country}
                    onChange={(e) => updateField('country', e.target.value)}
                    placeholder="e.g. PK / UAE / EU"
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-300">
                    Timezone
                  </label>
                  <input
                    type="text"
                    value={form.timezone}
                    onChange={(e) => updateField('timezone', e.target.value)}
                    placeholder="e.g. Asia/Karachi"
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-300">
                    Preferred Server
                  </label>
                  <input
                    type="text"
                    value={form.server_preference}
                    onChange={(e) => updateField('server_preference', e.target.value)}
                    placeholder="e.g. Dubai / Singapore"
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Connected Gaming Accounts */}
            <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-4">
              <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                <Trophy className="h-4 w-4 text-esports-accent" />
                <h3 className="text-sm font-heading font-bold uppercase tracking-wider text-white">
                  Connected Gaming Accounts
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-300">
                    <SteamIcon className="h-3.5 w-3.5 text-cyan-300" />
                    Steam ID
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={form.steam_id}
                      onChange={(e) => updateField('steam_id', e.target.value)}
                      placeholder="7656119..."
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleLinkSteam}
                      title="Link Steam via OpenID"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-esports-accent/30 bg-esports-accent/10 px-3 py-2 text-xs font-bold uppercase tracking-wider text-esports-accent hover:bg-esports-accent/20 transition"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Link
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-300">
                    <Shield className="h-3.5 w-3.5 text-orange-400" />
                    <span className="inline-flex items-center gap-1.5"><FaceitIcon className="h-3.5 w-3.5 text-[#FF5500]" />FACEIT ID / Nickname</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={form.faceit_id}
                      onChange={(e) => updateField('faceit_id', e.target.value)}
                      placeholder="FACEIT_Nick or URL"
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSyncFaceit}
                      disabled={syncingFaceit}
                      title="Sync FACEIT ELO & Avatar"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-orange-400/30 bg-orange-400/10 px-3 py-2 text-xs font-bold uppercase tracking-wider text-orange-300 hover:bg-orange-400/20 transition disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${syncingFaceit ? 'animate-spin' : ''}`} />
                      Sync
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-300">
                    <DiscordIcon className="h-3.5 w-3.5 text-[#5865F2]" />
                    Discord Handle
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={form.discord_handle}
                      onChange={(e) => updateField('discord_handle', e.target.value)}
                      placeholder="username"
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleLinkDiscord}
                      title="Link Discord OAuth"
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#5865F2]/40 bg-[#5865F2]/15 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#5865F2]/25 transition"
                    >
                      <Link2 className="h-3.5 w-3.5 text-[#5865F2]" />
                      Link
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-300">
                    <TwitchIcon className="h-3.5 w-3.5 text-[#9146FF]" />
                    Twitch Handle
                  </label>
                  <input
                    type="text"
                    value={form.twitch_handle}
                    onChange={(e) => updateField('twitch_handle', e.target.value)}
                    placeholder="twitch_channel"
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Privacy & Visibility */}
            <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-3">
              <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                <Eye className="h-4 w-4 text-esports-accent" />
                <h3 className="text-sm font-heading font-bold uppercase tracking-wider text-white">
                  Privacy & Visibility
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <label className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-gray-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.show_elo}
                    onChange={(e) => updateField('show_elo', e.target.checked)}
                    className="rounded border-white/20 bg-transparent text-esports-accent focus:ring-0"
                  />
                  Show ELO publicly
                </label>
                <label className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-gray-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.show_stats}
                    onChange={(e) => updateField('show_stats', e.target.checked)}
                    className="rounded border-white/20 bg-transparent text-esports-accent focus:ring-0"
                  />
                  Show match stats
                </label>
                <label className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-gray-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_private}
                    onChange={(e) => updateField('is_private', e.target.checked)}
                    className="rounded border-white/20 bg-transparent text-esports-accent focus:ring-0"
                  />
                  Private profile
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                <label className="flex items-center gap-2.5 rounded-xl border border-esports-accent/30 bg-esports-accent/10 px-3.5 py-2.5 text-xs font-bold text-esports-accent cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.lft_status}
                    onChange={(e) => updateField('lft_status', e.target.checked)}
                    className="rounded border-esports-accent/50 bg-transparent text-esports-accent focus:ring-0"
                  />
                  Looking for Team (LFT)
                </label>
                <select
                  value={form.primary_role}
                  onChange={(e) => updateField('primary_role', e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#141720] px-3.5 py-2.5 text-xs font-bold text-white focus:border-esports-accent focus:outline-none"
                >
                  <option value="">Select Primary Role...</option>
                  <option value="IGL">IGL (In-Game Leader)</option>
                  <option value="AWPer">AWPer</option>
                  <option value="Rifler">Rifler</option>
                  <option value="Entry">Entry Fragger</option>
                  <option value="Support">Support</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-3 text-xs font-black uppercase tracking-wider text-black hover:brightness-110 transition disabled:opacity-50 shadow-lg"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving Changes...' : 'Save Profile'}
            </button>

            {/* Security / Update Password */}
            <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-4">
              <div className="flex items-center gap-2 border-b border-white/10 pb-3">
                <Lock className="h-4 w-4 text-esports-accent" />
                <h3 className="text-sm font-heading font-bold uppercase tracking-wider text-white">
                  Security · Update Password
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 6 chars)"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                />
                <input
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={updatingPassword}
                onClick={handleUpdatePassword}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10 transition disabled:opacity-50"
              >
                {updatingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
              </>
            )}

            {activeTab === 'matches' && (
              <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl">
                <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                  <h3 className="text-sm font-heading font-bold uppercase tracking-wider text-white">
                    Recent Match History
                  </h3>
                  <div className="flex items-center gap-3 text-xs text-gray-400">
                    {eloRecord && (
                      <span className="text-esports-accent font-bold">
                        {eloRecord.wins ?? 0}W - {eloRecord.losses ?? 0}L (
                        {eloRecord.wins + eloRecord.losses > 0
                          ? Math.round((eloRecord.wins / (eloRecord.wins + eloRecord.losses)) * 100)
                          : 0}
                        % WR)
                      </span>
                    )}
                    <span>{meta.total_matches} Total Matches</span>
                  </div>
                </div>
                {matches.length === 0 ? (
                  <p className="py-8 text-center text-sm text-gray-400">
                    No recorded matches yet. Join a scrim or tournament to start tracking stats.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {matches.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs"
                      >
                        <div>
                          <span className="font-bold text-white">Match #{String(m.match_id).slice(0, 8)}</span>
                          <span className="ml-2 text-gray-400 uppercase">{m.role || `Slot ${m.team_slot ?? 1}`}</span>
                        </div>
                        <div className="font-mono text-gray-400">
                          {new Date(m.created_at).toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'teams' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl">
                  <h3 className="mb-4 border-b border-white/10 pb-3 text-sm font-heading font-bold uppercase tracking-wider text-white">
                    My Teams
                  </h3>
                  {teams.length === 0 ? (
                    <p className="py-4 text-sm text-gray-400">
                      You are not part of any team yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {teams.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs"
                        >
                          <div className="font-bold text-white">
                            {t.team?.tag ? `[${t.team.tag}] ` : ''}
                            {t.team?.name || 'Team'}
                          </div>
                          <span className="rounded-lg bg-esports-accent/15 px-2.5 py-1 text-[10px] font-bold uppercase text-esports-accent">
                            {t.role || 'Member'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl space-y-4">
                  <h3 className="border-b border-white/10 pb-3 text-sm font-heading font-bold uppercase tracking-wider text-white">
                    Team Invites & Invite Code
                  </h3>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      placeholder="Enter team invite code..."
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-esports-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleJoinByCode}
                      className="shrink-0 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-black hover:brightness-110 transition"
                    >
                      Join
                    </button>
                  </div>
                  {invites.length === 0 ? (
                    <p className="text-xs text-gray-400">No pending team invites.</p>
                  ) : (
                    <div className="space-y-2">
                      {invites.map((inv) => (
                        <div
                          key={inv.id}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs text-white"
                        >
                          <div>
                            <span className="font-bold">{inv.team?.name || 'Team Invite'}</span>
                            <span className="ml-2 text-gray-400 uppercase">{inv.role || 'Member'}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleRespondInvite(inv, 'accepted')}
                              className="rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-bold uppercase text-emerald-300 hover:bg-emerald-500/30 transition"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRespondInvite(inv, 'declined')}
                              className="rounded-lg bg-red-500/15 border border-red-500/30 px-2.5 py-1 text-[11px] font-bold uppercase text-red-300 hover:bg-red-500/25 transition"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
