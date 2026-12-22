import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Gamepad2,
  Globe,
  Lock,
  MessageSquare,
  Shield,
  Tv,
  User,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router-dom';

import { getSupabase } from '../services/api/adapters/SupabaseRepository';
import { DiscordIcon, FaceitIcon, SteamIcon, TwitchIcon } from '../components/ui/BrandIcons';

export const PublicPlayerProfile = () => {
  const { username } = useParams();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const sb = getSupabase();
      if (!sb || !username) {
        if (active) setLoading(false);
        return;
      }

      const { data } = await sb
        .from('profiles')
        .select(
          'id, username, display_name, bio, country, server_preference, steam_id, faceit_id, faceit_url, discord_id, discord_handle, twitch_handle, avatar_url, banner_url, faceit_elo, total_matches, reputation_score, karma_score, hwid_verified, is_private, show_elo, show_stats, preferences'
        )
        .ilike('username', username)
        .maybeSingle();

      if (active) {
        setProfile(data || null);
        setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [username]);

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
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              toast.success('Profile link copied!');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-gray-200 hover:bg-white/10 transition"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Link
          </button>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center text-sm text-gray-400">
            Loading player dossier...
          </div>
        ) : !profile ? (
          <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center">
            <User className="mx-auto mb-3 h-10 w-10 text-gray-500" />
            <h2 className="text-xl font-heading font-bold uppercase text-white">
              Player Not Found
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              No player found with handle <span className="text-white">@{username}</span>.
            </p>
          </div>
        ) : profile.is_private ? (
          <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-10 text-center">
            <Lock className="mx-auto mb-3 h-10 w-10 text-esports-accent" />
            <h2 className="text-xl font-heading font-bold uppercase text-white">
              Private Profile
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              @{profile.username} has set their profile to private.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Hero Banner & Stats */}
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d0f14] shadow-2xl">
              <div
                className="h-32 w-full bg-gradient-to-r from-esports-accent/25 via-[#151924] to-purple-500/20 bg-cover bg-center"
                style={
                  profile.banner_url ? { backgroundImage: `url(${profile.banner_url})` } : undefined
                }
              />
              <div className="px-6 pb-6">
                <div className="-mt-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="flex items-end gap-4">
                    <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-4 border-[#0d0f14] bg-[#161a23] text-esports-accent shadow-lg">
                      {profile.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt={profile.display_name || profile.username}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-9 w-9" />
                      )}
                    </div>
                    <div className="pb-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-heading font-bold uppercase tracking-wider text-white">
                          {profile.display_name || profile.username}
                        </h2>
                        {profile.hwid_verified && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="h-3 w-3" />
                            Verified
                          </span>
                        )}
                        {profile.preferences?.lft_status && (
                          <span className="rounded-full bg-esports-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase text-esports-accent border border-esports-accent/30">
                            LFT
                          </span>
                        )}
                        {profile.preferences?.primary_role && (
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-200">
                            {profile.preferences.primary_role}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400">
                        @{profile.username}
                        {profile.country ? ` · ${profile.country}` : ''}
                        {profile.server_preference ? ` · ${profile.server_preference}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {profile.show_elo !== false && (
                      <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-center">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                          ELO
                        </div>
                        <div className="text-sm font-bold text-esports-accent">
                          {profile.faceit_elo ?? '—'}
                        </div>
                      </div>
                    )}
                    {profile.show_stats !== false && (
                      <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-center">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                          Matches
                        </div>
                        <div className="text-sm font-bold text-white">
                          {profile.total_matches ?? 0}
                        </div>
                      </div>
                    )}
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-center">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        Reputation
                      </div>
                      <div className="text-sm font-bold text-emerald-400">
                        {profile.reputation_score ?? profile.karma_score ?? '—'}
                      </div>
                    </div>
                  </div>
                </div>

                {profile.bio && (
                  <p className="mt-4 border-t border-white/10 pt-4 text-sm text-gray-300">
                    {profile.bio}
                  </p>
                )}
              </div>
            </div>

            {/* Linked Accounts */}
            <div className="rounded-2xl border border-white/10 bg-[#0d0f14] p-6 shadow-xl">
              <div className="mb-4 flex items-center gap-2 border-b border-white/10 pb-3">
                <Globe className="h-4 w-4 text-esports-accent" />
                <h3 className="text-sm font-heading font-bold uppercase tracking-wider text-white">
                  Verified & Linked Accounts
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {profile.steam_id && (
                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                    <span className="flex items-center gap-2 font-bold text-gray-300">
                      <SteamIcon className="h-4 w-4 text-cyan-300" />
                      Steam
                    </span>
                    <a
                      href={`https://steamcommunity.com/profiles/${profile.steam_id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-cyan-300 hover:underline"
                    >
                      View Steam Profile →
                    </a>
                  </div>
                )}
                {(profile.faceit_url || profile.faceit_id) && (
                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                    <span className="flex items-center gap-2 font-bold text-gray-300">
                      <FaceitIcon className="h-4 w-4 text-[#FF5500]" />
                      FACEIT
                    </span>
                    <a
                      href={
                        profile.faceit_url ||
                        `https://www.faceit.com/en/players/${profile.faceit_id}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-orange-300 hover:underline"
                    >
                      {/^[0-9a-f-]{36}$/i.test(profile.faceit_id || '')
                        ? 'View FACEIT Profile'
                        : profile.faceit_id || 'View FACEIT Profile'}
                    </a>
                  </div>
                )}
                {(profile.discord_handle || profile.discord_id) && (
                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                    <span className="flex items-center gap-2 font-bold text-gray-300">
                      <DiscordIcon className="h-4 w-4 text-[#5865F2]" />
                      Discord
                    </span>
                    <a
                      href={`https://discord.com/users/${encodeURIComponent(profile.discord_id || profile.discord_handle)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[#a3abff] hover:underline"
                    >
                      {profile.discord_handle || 'View Discord Profile'} →
                    </a>
                  </div>
                )}
                {profile.twitch_handle && (
                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                    <span className="flex items-center gap-2 font-bold text-gray-300">
                      <TwitchIcon className="h-4 w-4 text-[#9146FF]" />
                      Twitch
                    </span>
                    <a
                      href={`https://twitch.tv/${profile.twitch_handle}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-purple-300 hover:underline"
                    >
                      {profile.twitch_handle}
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
