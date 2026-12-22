import React, { useState, useEffect } from 'react';
import { 
  Activity, Play, CheckCircle2, Clock, ShieldCheck, Users, 
  Tv, Server, ChevronRight, Zap, RefreshCw, Trophy, ExternalLink, Flame, Calendar 
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { getTeamTag, getTeamLogoUrl } from '../../utils/teamResolver';
import { getSupabase } from '../../services/api/adapters/SupabaseRepository';

export const OpsCenterTab = ({ 
  tournament, 
  teams = [], 
  bracketData, 
  slots, 
  playHover, 
  playClick, 
  onSelectTeam,
  onGenerateDiscordSheet
}) => {
  const [liveMatches, setLiveMatches] = useState([]);
  const [upcomingMatches, setUpcomingMatches] = useState([]);
  const [completedMatches, setCompletedMatches] = useState([]);
  const [pp2Count, setPp2Count] = useState(0);
  const [lastSyncTime, setLastSyncTime] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setLastSyncTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (tournament?.id !== 'pp2-wingman-1') return;
    const sb = getSupabase();
    if (!sb) return;
    let channel;
    sb.from('tournaments')
      .select('id')
      .eq('slug', 'pp2-wingman-1')
      .maybeSingle()
      .then(({ data: tRow }) => {
        if (!tRow?.id) return;
        const refreshCount = () => {
          sb.from('tournament_registrations')
            .select('id', { count: 'exact', head: true })
            .eq('tournament_id', tRow.id)
            .then(({ count }) => {
              if (typeof count === 'number') setPp2Count(count);
            });
        };
        refreshCount();
        channel = sb
          .channel(`pp2_regs:${tRow.id}`)
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'tournament_registrations', filter: `tournament_id=eq.${tRow.id}` },
            refreshCount
          )
          .subscribe();
      });
    return () => {
      if (channel) sb.removeChannel(channel);
    };
  }, [tournament?.id]);

  // Extract live, upcoming, and completed matches directly from live bracket API
  useEffect(() => {
    if (tournament?.id === 'pp2-wingman-1') {
      setLiveMatches([]);
      setUpcomingMatches([]);
      setCompletedMatches([]);
      return;
    }
    if (!bracketData?.matches) return;
    const matches = bracketData.matches || [];
    
    const live = matches.filter(m => {
      const st = (m.status || m.lotMatchStatus || m.match_status || '').toString().toUpperCase();
      return st === 'LIVE' || st === 'WARMUP' || st === 'KNIFE' || st === 'PAUSED';
    });
    
    const upcoming = matches.filter(m => {
      const st = (m.status || m.lotMatchStatus || m.match_status || '').toString().toUpperCase();
      return (st === 'SCHEDULED' || st === 'CHECKIN' || st === 'PENDING') && !m.isBye && !m.is_bye;
    });

    const completed = matches.filter(m => {
      const st = (m.status || m.lotMatchStatus || m.match_status || '').toString().toUpperCase();
      return st === 'COMPLETED' || st === 'FINISHED' || m.winner_id != null || m.winnerId != null;
    });

    setLiveMatches(live);
    setUpcomingMatches(upcoming.slice(0, 5));
    setCompletedMatches(completed.slice(0, 5));
    setLastSyncTime(new Date());
  }, [bracketData]);

  const teamsList = Array.isArray(teams) ? teams : (teams ? Object.values(teams) : []);
  const totalTeams = teamsList.length || (slots?.totalConfirmed || bracketData?.team_count || 0);
  const verifiedTeams = teamsList.filter(t => t.status === 'VERIFIED').length;
  
  const matchesList = Array.isArray(bracketData?.matches) ? bracketData.matches : [];
  const playableMatches = matchesList.filter(m => !m.is_bye && !m.isBye);
  const totalMatchesCount = playableMatches.length || 31;
  const totalCompletedMatches = playableMatches.filter(m => {
    const st = (m.status || m.lotMatchStatus || m.match_status || '').toString().toUpperCase();
    return st === 'COMPLETED' || st === 'FINISHED' || m.winner_id != null || m.winnerId != null || m.winner != null;
  }).length;

  const progressPct = Math.min(100, Math.round((totalCompletedMatches / totalMatchesCount) * 100));

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 font-mono">
      
      {/* Real-time Tournament Operations Header Banner */}
      <div className="glass-panel p-6 border-l-4 border-l-neon-cyan flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-neon-cyan uppercase tracking-widest mb-1">
            <Activity className="w-4 h-4 text-neon-cyan animate-pulse" /> TOURNAMENT OPERATIONS CENTER
          </div>
          <h2 className="text-2xl font-bold font-heading text-white uppercase tracking-wider">
            Live Season Command Hub
          </h2>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Real-time status monitor connected directly to official match servers, live brackets, and broadcast streams.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <span className="text-[10px] text-zinc-500 uppercase block font-bold">API PULSE</span>
            <span className="text-xs text-emerald-400 font-bold flex items-center gap-1.5 justify-end">
              <span className="w-2 h-2 bg-emerald-400 rounded-full animate-ping" />
              {lastSyncTime.toLocaleTimeString()}
            </span>
          </div>
          {tournament?.id === 'pp2-wingman-1' && (
            <a
              href="#register"
              onClick={playClick}
              className="bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs px-4 py-2.5 rounded flex items-center gap-2 shadow-[0_0_15px_rgba(16,185,129,0.4)] transition-all uppercase"
            >
              <Users className="w-3.5 h-3.5" />
              <span>REGISTER TEAM</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              playClick?.();
              navigator.clipboard.writeText(window.location.href);
            }}
            className="bg-white/5 hover:bg-white/10 border border-white/15 text-zinc-200 font-bold text-xs px-3 py-2.5 rounded flex items-center gap-1.5 transition-all uppercase"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>SHARE</span>
          </button>
          <a
            href="#leaderboard"
            onClick={playClick}
            className="bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-400 font-bold text-xs px-3.5 py-2.5 rounded flex items-center gap-2 transition-all uppercase"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>LEADERBOARD</span>
          </a>
          <a
            href="#match-center"
            onClick={playClick}
            className="bg-neon-pink hover:bg-neon-pink/80 text-white font-bold text-xs px-4 py-2.5 rounded flex items-center gap-2 shadow-[0_0_15px_rgba(240,0,255,0.4)] transition-all uppercase"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>MATCH CENTER</span>
          </a>
        </div>
      </div>

      {/* Operations Quick Stats Matrix */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-black/50 border border-white/10 p-4 rounded-xl text-center">
          <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest block mb-1">REGISTERED TEAMS</span>
          <span className="text-2xl font-bold text-white font-heading">
            {tournament?.id === 'pp2-wingman-1' ? pp2Count : totalTeams} / {tournament?.maxTeams || 32}
          </span>
          <span className="text-[9px] text-emerald-400 block font-bold mt-1">✓ {verifiedTeams} VERIFIED</span>
        </div>

        <div className="bg-black/50 border border-white/10 p-4 rounded-xl text-center">
          <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest block mb-1">TOURNAMENT PROGRESS</span>
          <span className="text-2xl font-bold text-neon-cyan font-heading">{progressPct}%</span>
          <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden mt-1.5">
            <div className="bg-neon-cyan h-full transition-all duration-500" style={{ width: `${progressPct}%` }} />
          </div>
          <span className="text-[9px] text-zinc-400 block font-bold mt-1 uppercase">{totalCompletedMatches} / {totalMatchesCount} MATCHES FINISHED</span>
        </div>

        <div className="bg-black/50 border border-neon-pink/30 p-4 rounded-xl text-center bg-neon-pink/5">
          <span className="text-[10px] text-neon-pink font-bold uppercase tracking-widest block mb-1">LIVE MATCHES</span>
          <span className="text-2xl font-bold text-neon-pink font-heading flex items-center justify-center gap-2">
            <Flame className="w-5 h-5 text-neon-pink animate-pulse" />
            {liveMatches.length} LIVE
          </span>
          <span className="text-[9px] text-zinc-400 block font-bold mt-1">REAL-TIME SCORES</span>
        </div>

        <a
          href={tournament?.antiCheatUrl || 'https://ac.fluxcs.app/download/fluxac.exe'}
          target="_blank"
          rel="noreferrer"
          className="bg-black/50 border border-emerald-500/30 hover:border-emerald-400 p-4 rounded-xl text-center block transition"
        >
          <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest block mb-1">ANTI-CHEAT ENGINE</span>
          <span className="text-2xl font-bold text-green-400 font-heading">{(tournament?.antiCheat || 'FLUXAC').toUpperCase()}</span>
          <span className="text-[9px] text-green-400 block font-bold mt-1">↓ DOWNLOAD CLIENT</span>
        </a>
      </div>

      {/* Main Grid: Live Scoreboards & Stage Timeline */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        
        {/* Left Column: Live Matches & Scoreboard Cards */}
        <div className="md:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2 font-heading">
              <span className="w-2.5 h-2.5 bg-neon-pink rounded-full animate-ping" />
              LIVE MATCHES ON SERVER ({liveMatches.length})
            </h3>
            <span className="text-[10px] text-zinc-500 font-bold">PROTECTED MATCH INFRASTRUCTURE</span>
          </div>

          {liveMatches.length > 0 ? (
            liveMatches.map((m, idx) => {
              const t1Name = m.team1Obj?.name || m.team1?.name || m.team1 || 'TBD';
              const t1Tag = m.team1Obj?.tag || m.team1?.tag || getTeamTag(t1Name);
              const t1Logo = m.team1Obj?.logo || m.team1Obj?.logo_url || m.team1?.logo || getTeamLogoUrl(t1Name);

              const t2Name = m.team2Obj?.name || m.team2?.name || m.team2 || 'TBD';
              const t2Tag = m.team2Obj?.tag || m.team2?.tag || getTeamTag(t2Name);
              const t2Logo = m.team2Obj?.logo || m.team2Obj?.logo_url || m.team2?.logo || getTeamLogoUrl(t2Name);

              const score1 = m.mapScoreT1 ?? m.score1 ?? m.team1?.score ?? 0;
              const score2 = m.mapScoreT2 ?? m.score2 ?? m.team2?.score ?? 0;
              const liveMapName = m.liveMap || m.current_map || m.map || 'CS2 SERVER';

              return (
                <div key={m.id || idx} className="bg-black/60 border border-neon-pink/40 p-5 rounded-2xl relative overflow-hidden shadow-[0_0_30px_rgba(240,0,255,0.15)]">
                  <div className="absolute top-0 right-0 bg-neon-pink text-white text-[9px] font-bold px-3 py-1 rounded-bl-lg uppercase tracking-widest flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-white rounded-full animate-ping" /> LIVE MAP // {liveMapName.replace('de_', '').toUpperCase()}
                  </div>

                  <div className="text-[10px] text-zinc-400 uppercase font-bold mb-4">ROUND {m.round_number || m.roundNumber || m.round_id || 1} · MATCH #{m.id}</div>

                  <div className="flex items-center justify-between gap-4">
                    {/* Team 1 */}
                    <button
                      onClick={() => {
                        if (onSelectTeam) {
                          const fullTeam = (teams || []).find(t => (t.name || '').toUpperCase() === t1Name.toUpperCase() || (t.tag || '').toUpperCase() === t1Tag.toUpperCase()) || m.team1Obj || { name: t1Name, tag: t1Tag, logo: t1Logo };
                          onSelectTeam(fullTeam);
                        }
                      }}
                      className="flex flex-col items-center gap-2 group flex-1 text-center"
                    >
                      <div className="w-14 h-14 bg-zinc-900 border border-white/20 rounded-xl flex items-center justify-center p-2 group-hover:border-neon-cyan transition-colors">
                        {t1Logo ? (
                          <img src={t1Logo} alt={t1Name} className="w-full h-full object-contain" />
                        ) : (
                          <span className="text-neon-cyan font-bold text-sm font-heading">{t1Tag || 'T1'}</span>
                        )}
                      </div>
                      <span className="text-xs font-bold text-white group-hover:text-neon-cyan transition-colors uppercase truncate max-w-[140px]">
                        {t1Name}
                      </span>
                    </button>

                    {/* Live Score */}
                    <div className="flex flex-col items-center justify-center px-4">
                      <div className="text-3xl sm:text-4xl font-heading font-black text-white tracking-widest bg-zinc-900/90 border border-white/10 px-4 py-2 rounded-xl text-transparent bg-clip-text bg-gradient-to-r from-neon-cyan via-white to-neon-pink">
                        {score1} : {score2}
                      </div>
                      <span className="text-[10px] text-zinc-400 font-bold uppercase mt-2">{m.lotMatchStatus ? m.lotMatchStatus.toUpperCase() : 'LIVE MATCH'}</span>
                    </div>

                    {/* Team 2 */}
                    <button
                      onClick={() => {
                        if (onSelectTeam) {
                          const fullTeam = (teams || []).find(t => (t.name || '').toUpperCase() === t2Name.toUpperCase() || (t.tag || '').toUpperCase() === t2Tag.toUpperCase()) || m.team2Obj || { name: t2Name, tag: t2Tag, logo: t2Logo };
                          onSelectTeam(fullTeam);
                        }
                      }}
                      className="flex flex-col items-center gap-2 group flex-1 text-center"
                    >
                      <div className="w-14 h-14 bg-zinc-900 border border-white/20 rounded-xl flex items-center justify-center p-2 group-hover:border-neon-cyan transition-colors">
                        {t2Logo ? (
                          <img src={t2Logo} alt={t2Name} className="w-full h-full object-contain" />
                        ) : (
                          <span className="text-neon-pink font-bold text-sm font-heading">{t2Tag || 'T2'}</span>
                        )}
                      </div>
                      <span className="text-xs font-bold text-white group-hover:text-neon-cyan transition-colors uppercase truncate max-w-[140px]">
                        {t2Name}
                      </span>
                    </button>
                  </div>

                  {/* Server & Action Footer */}
                  <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold">
                      <Server className="w-3.5 h-3.5" />
                      <span className="text-[11px]">Protected Tournament Server</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {onGenerateDiscordSheet && (
                        <button
                          onClick={() => onGenerateDiscordSheet(m)}
                          className="bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 font-bold text-[11px] px-3 py-1.5 rounded flex items-center gap-1.5 transition"
                        >
                          <Tv className="w-3.5 h-3.5" />
                          <span>DISCORD SHEET</span>
                        </button>
                      )}

                      <a
                        href={`#match-${m.id}`}
                        onClick={playClick}
                        className="bg-neon-pink/20 hover:bg-neon-pink/30 border border-neon-pink/50 text-neon-pink font-bold text-[11px] px-3.5 py-1.5 rounded flex items-center gap-1.5 transition shadow-[0_0_10px_rgba(240,0,255,0.3)]"
                      >
                        <span>SPECTATE MATCH #{m.id}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="bg-black/40 border border-white/10 p-8 rounded-2xl text-center space-y-3">
              <Calendar className="w-8 h-8 text-zinc-600 mx-auto" />
              <h4 className="text-sm font-bold text-white uppercase font-heading">No Matches Currently Live</h4>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                All scheduled bracket matches are monitored in real time. As soon as match servers launch, live scores will stream here automatically.
              </p>
              <div className="pt-2">
                <a
                  href="#match-center"
                  onClick={playClick}
                  className="inline-flex items-center gap-2 bg-neon-cyan/15 hover:bg-neon-cyan/25 border border-neon-cyan/40 text-neon-cyan text-xs font-bold px-4 py-2 rounded transition"
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>VIEW MATCH CENTER</span>
                </a>
              </div>
            </div>
          )}

          {/* Recently Completed Matches List */}
          {completedMatches.length > 0 && (
            <div className="bg-black/50 border border-white/10 p-5 rounded-2xl space-y-3 mt-6">
              <h4 className="text-xs font-bold text-white uppercase font-heading tracking-wider flex items-center justify-between">
                <span>Recently Finished Matches ({completedMatches.length})</span>
                <span className="text-[9px] text-zinc-500 font-mono">VERIFIED API RESULTS</span>
              </h4>
              <div className="space-y-2">
                {completedMatches.map((m, idx) => {
                  const t1Name = m.team1Obj?.name || m.team1?.name || m.team1 || 'TBD';
                  const t2Name = m.team2Obj?.name || m.team2?.name || m.team2 || 'TBD';
                  const score1 = m.mapScoreT1 ?? m.score1 ?? m.team1?.score ?? 0;
                  const score2 = m.mapScoreT2 ?? m.score2 ?? m.team2?.score ?? 0;
                  const winnerName = m.winner === 'team1' || score1 > score2 ? t1Name : m.winner === 'team2' || score2 > score1 ? t2Name : null;

                  return (
                    <a
                      key={m.id || idx}
                      href={`#match-${m.id}`}
                      className="bg-black/40 hover:bg-white/5 border border-white/5 p-3 rounded-xl flex items-center justify-between text-xs transition cursor-pointer group"
                    >
                      <span className="text-zinc-400 font-bold uppercase group-hover:text-amber-400 transition-colors">Match #{m.id}</span>
                      <div className="flex items-center gap-2">
                        <span className={`font-bold ${winnerName === t1Name ? 'text-amber-400 font-extrabold' : 'text-zinc-300'}`}>{t1Name}</span>
                        <span className="bg-zinc-900 border border-white/10 px-2 py-0.5 rounded text-[11px] font-bold text-white">
                          {score1} - {score2}
                        </span>
                        <span className={`font-bold ${winnerName === t2Name ? 'text-amber-400 font-extrabold' : 'text-zinc-300'}`}>{t2Name}</span>
                      </div>
                      <span className="text-emerald-400 text-[10px] font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">FINISHED</span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {/* Upcoming Matches List */}
          {upcomingMatches.length > 0 && (
            <div className="bg-black/50 border border-white/10 p-5 rounded-2xl space-y-3 mt-6">
              <h4 className="text-xs font-bold text-white uppercase font-heading tracking-wider">
                Upcoming Bracket Matches ({upcomingMatches.length})
              </h4>
              <div className="space-y-2">
                {upcomingMatches.map((m, idx) => {
                  const t1Name = m.team1Obj?.name || m.team1?.name || m.team1 || 'TBD';
                  const t2Name = m.team2Obj?.name || m.team2?.name || m.team2 || 'TBD';
                  return (
                    <a
                      key={m.id || idx}
                      href={`#match-${m.id}`}
                      className="bg-black/40 hover:bg-white/5 border border-white/5 p-3 rounded-xl flex items-center justify-between text-xs transition cursor-pointer group"
                    >
                      <span className="text-zinc-400 font-bold uppercase group-hover:text-neon-cyan transition-colors">Match #{m.id}</span>
                      <span className="text-white font-bold">{t1Name} vs {t2Name}</span>
                      <span className="text-indigo-400 text-[10px] font-bold bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/30">SCHEDULED</span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Stage Timeline & Quick Actions */}
        <div className="md:col-span-4 space-y-6">
          
          {/* Tournament Stage Timeline */}
          <div className="bg-black/50 border border-white/10 p-5 rounded-2xl space-y-4">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider font-heading flex items-center gap-2">
              <Clock className="w-4 h-4 text-neon-cyan" /> SEASON PROGRESSION
            </h3>

            <div className="space-y-4 relative pl-4 border-l border-white/10 text-xs">
              <div className="relative">
                <div className={`absolute -left-[21px] top-1 w-3 h-3 rounded-full border-2 border-black ${tournament?.id === 'pp2-wingman-1' ? 'bg-neon-cyan animate-ping' : 'bg-emerald-400'}`} />
                <span className={`text-[10px] font-bold block uppercase ${tournament?.id === 'pp2-wingman-1' ? 'text-neon-cyan' : 'text-emerald-400'}`}>
                  {tournament?.id === 'pp2-wingman-1' ? 'ACTIVE STAGE' : 'COMPLETED'}
                </span>
                <span className="text-white font-bold block">Roster Registration & Verification</span>
                <span className="text-[9px] text-zinc-500">Official Roster Lock</span>
              </div>

              <div className={`relative pt-1 ${tournament?.id === 'pp2-wingman-1' ? 'opacity-50' : ''}`}>
                <div className={`absolute -left-[21px] top-2 w-3 h-3 rounded-full border-2 border-black ${tournament?.id === 'pp2-wingman-1' ? 'bg-zinc-700' : 'bg-neon-cyan animate-ping'}`} />
                <span className={`text-[10px] font-bold block uppercase ${tournament?.id === 'pp2-wingman-1' ? 'text-zinc-500' : 'text-neon-cyan'}`}>
                  {tournament?.id === 'pp2-wingman-1' ? 'UPCOMING STAGE' : 'ACTIVE STAGE'}
                </span>
                <span className="text-white font-bold block">Single Elimination Playoff Draw</span>
                <span className="text-[9px] text-zinc-400">{tournament?.displayDate || 'July 31 - August 03'}</span>
              </div>

              <div className="relative pt-1 opacity-50">
                <div className="absolute -left-[21px] top-2 w-3 h-3 bg-zinc-700 rounded-full border-2 border-black" />
                <span className="text-[10px] text-zinc-500 font-bold block uppercase">UPCOMING STAGE</span>
                <span className="text-white font-bold block">Grand Finals BO3</span>
                <span className="text-[9px] text-zinc-500">{tournament?.displayTime || '8:00 PM PKT'}</span>
              </div>
            </div>
          </div>

          {/* Quick Broadcast Links */}
          <div className="bg-black/50 border border-white/10 p-5 rounded-2xl space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider font-heading flex items-center gap-2">
              <Tv className="w-4 h-4 text-[#9146FF]" /> OFFICIAL BROADCASTS
            </h3>
            <a
              href="https://www.twitch.tv/pXpLgg"
              target="_blank"
              rel="noreferrer"
              className="bg-[#6441a5]/20 hover:bg-[#6441a5]/30 border border-[#9146FF]/40 text-white p-3 rounded-xl flex items-center justify-between text-xs font-bold transition group"
            >
              <div className="flex items-center gap-2.5">
                <Tv className="w-4 h-4 text-[#9146FF]" />
                <span>Twitch Stream (Official)</span>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white transition" />
            </a>
          </div>

        </div>

      </div>
    </div>
  );
};
