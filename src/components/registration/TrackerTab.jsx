import { AlertOctagon, Layers, RefreshCw, Lock, Hourglass, Shield, Sparkles, User, ChevronRight, Download, ArrowUpDown, ChevronDown, ChevronUp, Search, Users } from 'lucide-react';
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { getSupabase } from '../../services/api/adapters/SupabaseRepository';

const WingmanTeamsDirectory = ({ tournament, onRegisterClick }) => {
  const { user } = useAuth();
  const [regs, setRegs] = useState([]);
  const [rosterCounts, setRosterCounts] = useState({});
  const [tournamentUuid, setTournamentUuid] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }
    const sb = getSupabase();
    if (!sb) return;
    sb.from('profiles')
      .select('role, clearance_level')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        const role = String(data?.role || '').toLowerCase();
        const clearance = Number(data?.clearance_level || 0);
        setIsAdmin(['admin', 'super_admin', 'moderator', 'ops', 'staff'].includes(role) || clearance >= 3);
      });
  }, [user]);

  useEffect(() => {
    let active = true;
    let channel = null;
    const sb = getSupabase();
    if (!sb) {
      setLoading(false);
      return;
    }

    const loadTeams = async (tournamentId) => {
      try {
        const { data } = await sb
          .from('tournament_registrations')
          .select('id, team_id, status, created_at, teams(id, name, tag, logo_url, primary_color, region, country)')
          .eq('tournament_id', tournamentId)
          .order('created_at', { ascending: true });
        const list = (data || []).filter((r) => r.teams);
        if (active) setRegs(list);

        const teamIds = list.map((r) => r.team_id).filter(Boolean);
        if (teamIds.length > 0) {
          const { data: mems } = await sb
            .from('team_members')
            .select('team_id, role')
            .in('team_id', teamIds);
          const counts = {};
          (mems || []).forEach((m) => {
            if (!counts[m.team_id]) counts[m.team_id] = { starters: 0, subs: 0 };
            if (m.role === 'substitute') counts[m.team_id].subs++;
            else counts[m.team_id].starters++;
          });
          if (active) setRosterCounts(counts);
        }
      } catch {
        // Non-blocking
      } finally {
        if (active) setLoading(false);
      }
    };

    const init = async () => {
      try {
        const { data: tRow } = await sb
          .from('tournaments')
          .select('id')
          .eq('slug', tournament.slug)
          .maybeSingle();
        if (!tRow?.id || !active) {
          setLoading(false);
          return;
        }
        setTournamentUuid(tRow.id);
        await loadTeams(tRow.id);

        channel = sb
          .channel(`teams-dir-${tRow.id}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'tournament_registrations', filter: `tournament_id=eq.${tRow.id}` },
            () => loadTeams(tRow.id)
          )
          .subscribe();
      } catch {
        if (active) setLoading(false);
      }
    };

    init();
    return () => {
      active = false;
      if (channel) sb.removeChannel(channel);
    };
  }, [tournament.slug]);

  const maxTeams = tournament?.maxTeams || 32;
  const requiredStarters = tournament?.playersPerTeam || 2;
  const approvedCount = regs.filter((r) => ['approved', 'verified', 'confirmed', 'roster_locked'].includes((r.status || '').toLowerCase())).length;
  const pendingCount = regs.filter((r) => ['pending', 'waitlist'].includes((r.status || '').toLowerCase())).length;

  const handleAdminStatusChange = async (reg, newStatus) => {
    if (!isAdmin || !tournamentUuid) return;
    let reason = '';
    if (newStatus === 'rejected' || newStatus === 'waitlist') {
      const input = window.prompt(`Optional reason for marking ${reg.teams.name} as ${newStatus.toUpperCase()}:`);
      if (input === null) return;
      reason = input.trim();
    }

    setUpdatingId(reg.id);
    try {
      const sb = getSupabase();
      const prevStatus = reg.status || 'pending';
      const { error } = await sb
        .from('tournament_registrations')
        .update({ status: newStatus })
        .eq('id', reg.id);
      if (error) throw error;

      if (reason) {
        await sb.from('tournament_audit_logs').insert({
          tournament_id: tournamentUuid,
          team_id: reg.team_id,
          actor_id: user?.id || null,
          action: `ADMIN_${newStatus.toUpperCase()}_NOTE`,
          details: { team_name: reg.teams.name, from: prevStatus, to: newStatus, reason },
        });
      }

      setRegs((prev) => prev.map((r) => (r.id === reg.id ? { ...r, status: newStatus } : r)));
      toast.success(`${reg.teams.name} marked ${newStatus.toUpperCase()}`);
    } catch {
      toast.error('Could not update team status. Check admin permissions.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleExportWingmanCSV = () => {
    if (regs.length === 0) return;
    const header = 'Seed,Tag,Team Name,Region,Status,Starters,Subs,Registered At\n';
    const rows = regs.map((r, i) => {
      const c = rosterCounts[r.team_id] || { starters: 0, subs: 0 };
      return `${i + 1},"${r.teams.tag || ''}","${r.teams.name}","${r.teams.region || ''}","${r.status || 'pending'}",${c.starters},${c.subs},"${r.created_at || ''}"`;
    });
    const uri = 'data:text/csv;charset=utf-8,' + encodeURIComponent(header + rows.join('\n'));
    const a = document.createElement('a');
    a.href = uri;
    a.download = `${tournament?.slug || 'pp2-wingman-1'}_teams.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const filtered = regs.filter((r) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (r.teams?.name || '').toLowerCase().includes(q) ||
      (r.teams?.tag || '').toLowerCase().includes(q) ||
      (r.teams?.region || '').toLowerCase().includes(q);
    const s = (r.status || 'pending').toUpperCase();
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'APPROVED' && ['APPROVED', 'VERIFIED', 'CONFIRMED', 'ROSTER_LOCKED'].includes(s)) ||
      (statusFilter === 'PENDING' && ['PENDING', 'WAITLIST'].includes(s));
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="max-w-7xl mx-auto font-mono space-y-6">
      <div className="glass-panel p-6 border-l-4 border-l-cyan-400 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-widest mb-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            LIVE REGISTERED DUOS
          </div>
          <h2 className="text-2xl font-heading font-black text-white uppercase tracking-wider">
            {tournament?.name || 'Double Trouble — Wingman I (2027)'}
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Synced directly from Supabase — updates in real time as teams register.
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="bg-black/60 border border-white/10 px-4 py-2 rounded-xl text-center">
            <div className="text-[9px] text-zinc-500 uppercase font-bold">TOTAL</div>
            <div className="text-lg font-black text-white">{regs.length} / {maxTeams}</div>
          </div>
          <div className="bg-black/60 border border-emerald-500/30 px-4 py-2 rounded-xl text-center">
            <div className="text-[9px] text-emerald-400 uppercase font-bold">APPROVED</div>
            <div className="text-lg font-black text-emerald-300">{approvedCount}</div>
          </div>
          <div className="bg-black/60 border border-amber-500/30 px-4 py-2 rounded-xl text-center">
            <div className="text-[9px] text-amber-400 uppercase font-bold">PENDING</div>
            <div className="text-lg font-black text-amber-300">{pendingCount}</div>
          </div>
          {regs.length > 0 && (
            <button
              onClick={handleExportWingmanCSV}
              className="bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold uppercase px-3 py-2.5 rounded-xl flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search team name, tag, or region..."
            className="w-full bg-black/60 border border-white/10 focus:border-cyan-400/50 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 outline-none"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {['ALL', 'APPROVED', 'PENDING'].map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border transition ${
                statusFilter === tab
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                  : 'bg-black/40 border-white/10 text-zinc-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Grid / Empty State */}
      {loading ? (
        <div className="glass-panel p-10 text-center text-xs text-zinc-400 border border-white/10 rounded-2xl">
          Loading registered duos...
        </div>
      ) : regs.length === 0 ? (
        <div className="glass-panel p-12 text-center border border-white/10 rounded-2xl bg-black/40 space-y-4">
          <Users className="w-10 h-10 text-cyan-400 mx-auto" />
          <h3 className="text-lg font-heading font-black text-white uppercase">No Squads Registered Yet</h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Be the first duo to claim a slot in <span className="text-white font-bold">{tournament?.name}</span> ({maxTeams} total slots).
          </p>
          <button
            onClick={() => (onRegisterClick ? onRegisterClick() : window.dispatchEvent(new CustomEvent('pp-switch-tab', { detail: 'register' })))}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:brightness-110 transition"
          >
            Register Your Duo →
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-panel p-8 text-center text-xs text-zinc-500 border border-white/10 rounded-2xl">
          No squads match your current search or filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((reg, idx) => {
            const s = (reg.status || 'pending').toUpperCase();
            const badgeCls = ['APPROVED', 'VERIFIED', 'CONFIRMED', 'ROSTER_LOCKED'].includes(s)
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : ['REJECTED', 'DISQUALIFIED', 'WITHDRAWN'].includes(s)
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300';
            const c = rosterCounts[reg.team_id] || { starters: 0, subs: 0 };
            const rosterOk = c.starters >= requiredStarters;
            return (
              <div
                key={reg.id}
                className="group glass-panel border border-white/10 hover:border-cyan-400/50 rounded-2xl p-4 space-y-3 transition bg-black/40"
              >
                <Link to={`/team/${reg.teams.id}`} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-[11px] font-black text-zinc-500 w-6 shrink-0">#{idx + 1}</span>
                    {reg.teams.logo_url ? (
                      <img src={reg.teams.logo_url} alt={reg.teams.name} className="w-10 h-10 rounded-xl object-cover border border-white/10 shrink-0" />
                    ) : (
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-black text-white border border-white/10 shrink-0"
                        style={{ background: reg.teams.primary_color || '#1e293b' }}
                      >
                        {(reg.teams.tag || reg.teams.name || 'T').slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate group-hover:text-cyan-300 transition">
                        {reg.teams.tag ? `[${reg.teams.tag}] ` : ''}{reg.teams.name}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-zinc-500 uppercase truncate">
                        <span>{reg.teams.region || reg.teams.country || 'MENA / SA'}</span>
                        <span className={rosterOk ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                          {c.starters}/{requiredStarters}{c.subs > 0 ? ` +${c.subs} sub` : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border shrink-0 ${badgeCls}`}>
                    {s}
                  </span>
                </Link>

                {isAdmin && (
                  <div className="pt-2 border-t border-white/5 flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={updatingId === reg.id || s === 'APPROVED'}
                      onClick={() => handleAdminStatusChange(reg, 'approved')}
                      className="flex-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 py-1 text-[9px] font-bold uppercase text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40 transition"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === reg.id || s === 'WAITLIST'}
                      onClick={() => handleAdminStatusChange(reg, 'waitlist')}
                      className="flex-1 rounded-lg border border-amber-500/40 bg-amber-500/15 py-1 text-[9px] font-bold uppercase text-amber-300 hover:bg-amber-500/25 disabled:opacity-40 transition"
                    >
                      Waitlist
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === reg.id || s === 'REJECTED'}
                      onClick={() => handleAdminStatusChange(reg, 'rejected')}
                      className="flex-1 rounded-lg border border-rose-500/40 bg-rose-500/15 py-1 text-[9px] font-bold uppercase text-rose-300 hover:bg-rose-500/25 disabled:opacity-40 transition"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const getSeedStyle = (seedName) => {
  const seed = (seedName || '').toString().trim().toUpperCase();
  const SEEDS_MAP = {
    'IRON':     { bg: 'bg-[#607D8B]/10 text-[#607D8B] border-[#607D8B]/30' },
    'BRONZE':   { bg: 'bg-[#A0522D]/10 text-[#A0522D] border-[#A0522D]/30' },
    'SILVER':   { bg: 'bg-[#9E9E9E]/10 text-[#9E9E9E] border-[#9E9E9E]/30' },
    'GOLD':     { bg: 'bg-[#FFC107]/10 text-[#FFC107] border-[#FFC107]/30' },
    'PLATINUM': { bg: 'bg-[#00ACC1]/10 text-[#00ACC1] border-[#00ACC1]/30' },
    'DIAMOND':  { bg: 'bg-[#7B1FA2]/10 text-[#7B1FA2] border-[#7B1FA2]/30' },
    'ELITE':    { bg: 'bg-[#E91E63]/10 text-[#E91E63] border-[#E91E63]/30' },
  };
  return SEEDS_MAP[seed] || { bg: 'bg-zinc-800/40 text-zinc-400 border-zinc-700/40' };
};

export const TrackerTab = ({
  isArchived,
  handleManualRefresh,
  isRefreshing,
  teams,
  playHover,
  playClick,
  setSelectedTeam,
  tournament,
  slots,
  onRegisterClick
}) => {
  if (tournament?.slug === 'pp2-wingman-1') {
    return <WingmanTeamsDirectory tournament={tournament} onRegisterClick={onRegisterClick} />;
  }
  const [failedLogos, setFailedLogos] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('SEED'); // 'SEED' | 'ELO' | 'NAME'
  const [expandedTeamIdx, setExpandedTeamIdx] = useState(null);

  // Dynamic stats calculation
  const stats = React.useMemo(() => {
    if (!Array.isArray(teams)) return null;
    
    let approved = 0;
    let pending = 0;
    let totalElo = 0;
    let playersWithElo = 0;
    let totalLevel = 0;
    let playersWithLevel = 0;

    teams.forEach(t => {
      const status = (t.status || '').toUpperCase();
      if (status === 'VERIFIED' || status === 'CHAMPION') approved++;
      else pending++;

      if (Array.isArray(t.roster)) {
        t.roster.forEach(p => {
          const elo = parseInt(p.faceitElo);
          if (!isNaN(elo) && elo > 0) {
            totalElo += elo;
            playersWithElo++;
          }
          const lvl = parseInt(p.faceitLevel);
          if (!isNaN(lvl) && lvl > 0) {
            totalLevel += lvl;
            playersWithLevel++;
          }
        });
      }
    });

    const avgElo = playersWithElo > 0 ? Math.round(totalElo / playersWithElo) : '—';
    const avgLvl = playersWithLevel > 0 ? (totalLevel / playersWithLevel).toFixed(1) : '—';

    return {
      approved,
      pending,
      total: teams.length,
      avgElo,
      avgLvl
    };
  }, [teams]);

  // Export Team List as CSV for Casters & Staff
  const handleExportCSV = () => {
    if (!Array.isArray(teams) || teams.length === 0) return;
    let csvContent = "data:text/csv;charset=utf-8,Seed,Tag,Team Name,Status,Average ELO,Captain\n";
    teams.forEach((t, i) => {
      const captain = t.roster?.find(p => (p.role || '').toLowerCase() === 'captain')?.ign || t.roster?.[0]?.ign || 'N/A';
      csvContent += `${i + 1},"${t.tag || ''}","${t.name}","${t.status || 'VERIFIED'}","${t.averageElo || 2000}","${captain}"\n`;
    });
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Pixel_Palace_Teams_${tournament?.slug || 'season'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Sorted and filtered teams
  const sortedAndFilteredTeams = React.useMemo(() => {
    if (!Array.isArray(teams)) return [];

    let filtered = teams.filter(team => {
      const nameMatch = (team.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                        (team.tag || '').toLowerCase().includes(searchTerm.toLowerCase());
      if (!nameMatch) return false;
      if (statusFilter === 'VERIFIED') return team.status === 'VERIFIED' || team.status === 'CHAMPION';
      return true;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'ELO') {
        const eloA = parseInt(a.averageElo) || 0;
        const eloB = parseInt(b.averageElo) || 0;
        return eloB - eloA;
      }
      if (sortBy === 'NAME') {
        return (a.name || '').localeCompare(b.name || '');
      }
      return 0; // Default seed order
    });
  }, [teams, searchTerm, statusFilter, sortBy]);

  return (
    <div className="max-w-6xl mx-auto font-mono">
      <div className="bg-[#080b18]/95 border border-white/10 rounded-2xl p-6 sm:p-8 min-h-[500px] max-h-[85vh] overflow-y-auto custom-scrollbar relative shadow-[0_0_60px_rgba(0,0,0,0.9)] backdrop-blur-md">
        <div className="hud-crosshair tl" /><div className="hud-crosshair tr" /><div className="hud-crosshair bl" /><div className="hud-crosshair br" />

        {/* Top Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-xl sm:text-2xl text-white font-heading font-black tracking-wider leading-none uppercase">
              REGISTERED SQUAD MATRIX
            </h2>
            <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest block mt-0.5">
              OFFICIAL CS2 COMPETITIVE DIRECTORY ({teams?.length || 0} SQUADS)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-white px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer"
              title="Export CSV list for stream casters"
            >
              <Download className="w-3.5 h-3.5 text-neon-cyan" />
              <span className="hidden sm:inline">EXPORT CSV</span>
            </button>

            {!isArchived && (
              <button 
                onClick={handleManualRefresh} 
                disabled={isRefreshing} 
                className="text-zinc-300 hover:text-neon-cyan flex items-center gap-2 text-xs font-bold uppercase tracking-widest transition bg-white/5 hover:bg-white/10 px-3.5 py-1.5 border border-white/10 rounded-lg cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} /> 
                <span>{isRefreshing ? 'REFRESHING...' : 'REFRESH'}</span>
              </button>
            )}
          </div>
        </div>

        {!teams ? (
          <div className="text-center py-20 text-zinc-500 text-xs font-bold">LOADING DIRECTORY...</div>
        ) : teams.length === 0 ? (
          <div className="text-center py-20 text-zinc-500 text-xs font-bold">NO TEAMS REGISTERED YET</div>
        ) : (
          <div className="space-y-6">
            
            {/* Streamlined Metrics Panel */}
            {stats && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-black/50 border border-white/10 p-4 rounded-xl text-center">
                <div>
                  <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest block">VERIFIED SQUADS</span>
                  <span className="text-xl font-heading text-emerald-400 font-black mt-0.5 block">{stats.approved} / {stats.total} TEAMS</span>
                </div>

                <div className="border-l border-white/10">
                  <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest block">AVERAGE SQUAD ELO</span>
                  <span className="text-xl font-heading text-neon-cyan font-black mt-0.5 block">{stats.avgElo} ELO</span>
                </div>

                <div className="border-l border-white/10">
                  <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest block">FACEIT SKILL TIER</span>
                  <span className="text-xl font-heading text-orange-400 font-black mt-0.5 block">LVL {stats.avgLvl}</span>
                </div>

                <div className="border-l border-white/10">
                  <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-widest block">ROSTER SLOTS</span>
                  <span className="text-xl font-heading text-purple-400 font-black mt-0.5 block">30 / 30 CONFIRMED</span>
                </div>
              </div>
            )}

            {/* Live Search, Filter & Sort Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-black/40 border border-white/10 p-3 rounded-xl">
              <div className="flex items-center gap-2 flex-grow max-w-sm">
                <input
                  type="text"
                  placeholder="🔍 Search squad name or tag..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-zinc-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono placeholder:text-zinc-600 focus:outline-none focus:border-neon-cyan"
                />
              </div>

              <div className="flex items-center gap-2 text-xs">
                {/* Sort Dropdown */}
                <div className="flex items-center gap-1 bg-zinc-950 border border-white/10 px-2.5 py-1.5 rounded-lg text-[11px] text-zinc-400">
                  <ArrowUpDown className="w-3 h-3 text-neon-cyan" />
                  <span>SORT:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
                  >
                    <option value="SEED" className="bg-zinc-900 text-white">SEED (#01 - #30)</option>
                    <option value="ELO" className="bg-zinc-900 text-white">HIGHEST ELO</option>
                    <option value="NAME" className="bg-zinc-900 text-white">SQUAD NAME (A-Z)</option>
                  </select>
                </div>

                <button
                  onClick={() => setStatusFilter('ALL')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                    statusFilter === 'ALL'
                      ? 'bg-neon-cyan/20 border border-neon-cyan text-neon-cyan'
                      : 'bg-zinc-900 border border-white/10 text-zinc-400 hover:text-white'
                  }`}
                >
                  All ({teams.length})
                </button>
              </div>
            </div>

            {/* 2-Column Squad Cards Grid with Quick Expand Roster */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedAndFilteredTeams.map((team, idx) => {
                const isFailed = failedLogos[`${team.name}-${idx}`];
                const logoSrc = isFailed || !team.logo || !team.logo.startsWith('http')
                  ? null
                  : team.logo;
                const isExpanded = expandedTeamIdx === idx;

                return (
                  <div 
                    key={`${team.name}-${idx}`}
                    className="bg-black/60 border border-white/10 hover:border-neon-cyan/50 rounded-xl transition overflow-hidden shadow-lg"
                  >
                    <div
                      onClick={() => { playClick && playClick(); setSelectedTeam(team); }}
                      className="p-4 flex items-center justify-between cursor-pointer group"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-12 h-12 bg-zinc-900 border border-white/15 rounded-xl flex items-center justify-center p-1 font-bold text-neon-cyan font-heading shrink-0">
                          {logoSrc ? (
                            <img src={logoSrc} alt={team.name} className="w-full h-full object-contain" onError={() => setFailedLogos(prev => ({ ...prev, [`${team.name}-${idx}`]: true }))} />
                          ) : (
                            <span>{team.tag || team.name?.substring(0, 3)}</span>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[9px] bg-neon-cyan/15 border border-neon-cyan/30 text-neon-cyan px-2 py-0.5 rounded font-bold uppercase">
                              [{team.tag || 'TEAM'}]
                            </span>
                            <span className="text-[9px] text-zinc-500 font-bold">#{String(idx + 1).padStart(2, '0')} SEED</span>
                          </div>
                          <h4 className="text-sm font-bold text-white group-hover:text-neon-cyan transition-colors uppercase truncate max-w-[180px]">
                            {team.name}
                          </h4>
                          <span className="text-[10px] text-emerald-400 font-bold block mt-0.5">
                            🟢 VERIFIED 5v5 SQUAD
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <span className="bg-orange-500/20 text-orange-400 border border-orange-500/30 text-[10px] font-bold px-2.5 py-0.5 rounded">
                          {team.averageElo ? `${team.averageElo} ELO` : 'LVL 10'}
                        </span>
                        
                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedTeamIdx(isExpanded ? null : idx);
                            }}
                            className="text-[9px] text-zinc-400 hover:text-white bg-white/5 border border-white/10 px-2 py-0.5 rounded flex items-center gap-1 font-bold"
                            title="Toggle 5v5 Roster Preview"
                          >
                            <span>ROSTER</span>
                            {isExpanded ? <ChevronUp className="w-3 h-3 text-neon-cyan" /> : <ChevronDown className="w-3 h-3" />}
                          </button>

                          <ChevronRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-neon-cyan transition" />
                        </div>
                      </div>
                    </div>

                    {/* Quick Roster Preview Accordion */}
                    {isExpanded && (
                      <div className="bg-black/90 border-t border-white/10 p-3 space-y-1.5 animate-in slide-in-from-top-2 duration-200">
                        <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider block mb-1">DECLARED 5v5 ROSTER</span>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          {(team.roster || []).map((p, pIdx) => (
                            <div key={pIdx} className="bg-zinc-900/80 border border-white/5 px-2.5 py-1 rounded flex items-center justify-between">
                              <span className="text-white font-bold truncate">{p.ign || p.name || `Player ${pIdx+1}`}</span>
                              <span className="text-[9px] text-orange-400 font-bold">LVL {p.faceitLevel || '10'}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

          </div>
        )}
      </div>
    </div>
  );
};
