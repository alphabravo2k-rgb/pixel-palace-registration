import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, ShieldAlert, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getSupabase } from '../../services/api/adapters/SupabaseRepository';

const BAN_REASON_PRESETS = [
  'Smurfing / Alt Account',
  'Cheating / FluxAC Violation',
  'Toxicity / Harassment',
  'Fake / Unverified Profile',
  'Match Fixing / No-Show',
  'Other...',
];

export const OwnerPlayerModal = ({ player, onClose, onUpdated }) => {
  const [form, setForm] = useState({
    username: '',
    whatsapp_number: '',
    discord_handle: '',
    steam_id: '',
    faceit_url: '',
    ban_preset: '',
    ban_reason: '',
    timeout_hours: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!player) return;
    const existing = player.ban_reason || '';
    const matchedPreset = BAN_REASON_PRESETS.includes(existing)
      ? existing
      : existing
        ? 'Other...'
        : '';
    setForm({
      username: player.username || '',
      whatsapp_number: player.whatsapp_number || '',
      discord_handle: player.discord_handle || '',
      steam_id: player.steam_id || '',
      faceit_url: player.faceit_url || '',
      ban_preset: matchedPreset,
      ban_reason: existing,
      timeout_hours: '',
    });
  }, [player]);

  if (!player) return null;

  const effectiveReason =
    form.ban_preset === 'Other...' ? form.ban_reason.trim() : form.ban_preset || form.ban_reason.trim();

  const savePatch = async (patch, actionLabel, successMsg) => {
    setSaving(true);
    try {
      const sb = getSupabase();
      const { error } = await sb.from('profiles').update(patch).eq('id', player.id);
      if (error) throw error;
      await sb.from('tournament_audit_logs').insert({
        action: actionLabel,
        details: { target_user_id: player.id, target_username: player.username, ...patch },
      });
      onUpdated({ ...player, ...patch });
      toast.success(successMsg);
    } catch {
      toast.error('Could not update player profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    savePatch(
      {
        username: form.username.trim() || player.username,
        discord_handle: form.discord_handle.trim() || null,
        steam_id: form.steam_id.trim() || null,
        faceit_url: form.faceit_url.trim() || null,
        ban_reason: effectiveReason || null,
      },
      'OWNER_EDITED_PROFILE',
      `Updated ${form.username || player.username}`
    );
  };

  const handleBanToggle = () => {
    const nextBan = !player.is_banned;
    savePatch(
      { is_banned: nextBan, ban_reason: nextBan ? effectiveReason || 'Banned by owner' : null },
      nextBan ? 'OWNER_BANNED_PLAYER' : 'OWNER_UNBANNED_PLAYER',
      nextBan ? `${player.username} banned.` : `${player.username} unbanned.`
    );
  };

  const handleTimeout = () => {
    const hrs = Number(form.timeout_hours);
    if (!hrs || hrs <= 0) return toast.error('Enter timeout hours (e.g. 24).');
    const until = new Date(Date.now() + hrs * 3600000).toISOString();
    savePatch({ timeout_until: until }, 'OWNER_TIMEOUT_PLAYER', `Timed out for ${hrs}h.`);
  };

  const handleSendPasswordReset = async () => {
    if (!player?.email) return toast.error('No email address on file.');
    setSaving(true);
    try {
      const sb = getSupabase();
      const { error } = await sb.auth.resetPasswordForEmail(player.email, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw error;
      await sb.from('tournament_audit_logs').insert({
        action: 'OWNER_SENT_PASSWORD_RESET',
        details: { target_user_id: player.id, target_username: player.username },
      });
      toast.success(`Password reset link sent to ${player.email}`);
    } catch {
      toast.error('Could not send password reset email.');
    } finally {
      setSaving(false);
    }
  };

  const handleTrashToggle = () => {
    if (player.deleted_at) {
      savePatch(
        { deleted_at: null, purge_after: null },
        'OWNER_RESTORED_PLAYER',
        `${player.username} restored from Trash.`
      );
      return;
    }
    if (!window.confirm(`Move ${player.username} to Trash for 50 days before permanent deletion?`)) return;
    const now = new Date();
    const purge = new Date(now.getTime() + 50 * 24 * 60 * 60 * 1000);
    savePatch(
      { deleted_at: now.toISOString(), purge_after: purge.toISOString(), is_banned: true },
      'OWNER_TRASHED_PLAYER',
      `${player.username} moved to Trash (50 days).`
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[220] bg-black/85 backdrop-blur-md p-4 flex items-center justify-center font-mono"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-cyan-500/30 bg-[#080b18] p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-black uppercase text-white">
                Manage Player — {player.display_name || player.username}
              </h3>
              <p className="text-[10px] text-zinc-500">UUID: {player.id}</p>
              {player.email && (
                <p className="text-[10px] text-emerald-300">Email: {player.email}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {player.username && (
              <Link
                to={`/player/${player.username}`}
                onClick={onClose}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-cyan-300 hover:bg-cyan-500/20 transition"
              >
                Open Profile <ExternalLink className="h-3 w-3" />
              </Link>
            )}
            <button type="button" onClick={onClose} className="text-zinc-500 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="text-[10px] font-bold uppercase text-zinc-400">Username / IGN</label>
            <input
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-zinc-400">WhatsApp (Read-Only)</label>
            <div className="mt-1 flex items-center justify-between rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-zinc-300">
              <span>{player.whatsapp_number || 'Not linked'}</span>
              {player.email && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSendPasswordReset}
                  className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[9px] font-bold uppercase text-emerald-300 hover:bg-emerald-500/25 transition"
                >
                  Send Password Reset
                </button>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase text-zinc-400">Discord Handle</label>
              {(player.discord_id || form.discord_handle) && (
                <a
                  href={`https://discord.com/users/${encodeURIComponent(player.discord_id || form.discord_handle)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] text-[#a3abff] hover:underline"
                >
                  Open Discord <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <input
              value={form.discord_handle}
              onChange={(e) => setForm({ ...form, discord_handle: e.target.value })}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase text-zinc-400">Steam64 ID</label>
              {form.steam_id && (
                <a
                  href={`https://steamcommunity.com/profiles/${form.steam_id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] text-cyan-300 hover:underline"
                >
                  Open Steam <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <input
              value={form.steam_id}
              onChange={(e) => setForm({ ...form, steam_id: e.target.value })}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase text-zinc-400">FACEIT Profile URL</label>
              {form.faceit_url && (
                <a
                  href={form.faceit_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] text-orange-300 hover:underline"
                >
                  Open FACEIT <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <input
              value={form.faceit_url}
              onChange={(e) => setForm({ ...form, faceit_url: e.target.value })}
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={form.ban_preset}
                onChange={(e) => setForm({ ...form, ban_preset: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#0d1224] px-3 py-2 text-white focus:border-rose-400 focus:outline-none"
              >
                <option value="">Select flag / ban reason...</option>
                {BAN_REASON_PRESETS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min="1"
                  placeholder="Timeout (hrs)"
                  value={form.timeout_hours}
                  onChange={(e) => setForm({ ...form, timeout_hours: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-white focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleTimeout}
                  className="shrink-0 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-[10px] font-bold uppercase text-amber-300 hover:bg-amber-500/25 transition"
                >
                  Timeout
                </button>
              </div>
            </div>
            {form.ban_preset === 'Other...' && (
              <input
                placeholder="Enter custom flag / ban reason..."
                value={form.ban_reason}
                onChange={(e) => setForm({ ...form, ban_reason: e.target.value })}
                className="w-full rounded-xl border border-rose-500/40 bg-white/5 px-3 py-2 text-white focus:border-rose-400 focus:outline-none"
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleBanToggle}
              className={`rounded-xl border px-4 py-2 text-xs font-bold uppercase transition ${
                player.is_banned
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
              }`}
            >
              {player.is_banned ? 'Unban Player' : 'Ban Player'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleTrashToggle}
              className="rounded-xl border border-zinc-600 bg-white/5 px-3 py-2 text-[10px] font-bold uppercase text-zinc-300 hover:border-rose-500/40 hover:text-rose-300 transition"
            >
              {player.deleted_at ? 'Restore' : 'Trash (50d)'}
            </button>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2 text-xs font-black uppercase text-black hover:brightness-110 transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};
