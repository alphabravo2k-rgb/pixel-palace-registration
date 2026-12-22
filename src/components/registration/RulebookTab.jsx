import React, { useState } from 'react';
import { 
  BookOpen, ShieldCheck, FileText, Download, Award, AlertTriangle, 
  Layers, Clock, CheckCircle2, ChevronRight, ExternalLink, CheckSquare, Square, Gavel, Users 
} from 'lucide-react';

const WingmanRulebook = ({ tournament }) => {
  const [checkedRules, setCheckedRules] = useState({});
  const toggleRuleCheck = (id) => setCheckedRules((prev) => ({ ...prev, [id]: !prev[id] }));

  const antiCheatUrl = tournament?.antiCheatUrl || 'https://ac.fluxcs.app/download/fluxac.exe';
  const discordUrl = tournament?.discord || 'https://discord.gg/pxpl';
  const maps = Array.isArray(tournament?.maps) && tournament.maps.length > 0
    ? tournament.maps
    : ['Inferno', 'Nuke', 'Overpass', 'Vertigo', 'Dust2', 'Mirage'];

  const checklist = [
    { id: 'w1', title: 'FluxAC Client Mandatory', desc: 'Both active players (and any substitute entering a match) MUST run FluxAC before connecting to the server.' },
    { id: 'w2', title: 'Discord Server & Voice Channels', desc: 'All players must be in discord.gg/pxpl and join the official Pixel Voice Channels 15 minutes before match time.' },
    { id: 'w3', title: '2v2 Wingman Format (MR8)', desc: 'Matches are played in CS2 Wingman 2v2 mode (MR8 — first to 9 rounds). Overtime is MR3.' },
    { id: 'w4', title: 'Roster & Substitute Lock (Jan 25)', desc: '2 starters + max 1 substitute. No roster swaps after registration closes on Jan 25, 2027 without admin override.' },
    { id: 'w5', title: 'Verified Account & Fair Play', desc: 'Accounts must match registered Steam/FACEIT profiles. Smurfing, cheating, or exploits result in immediate DQ and ban.' },
  ];

  const completed = Object.values(checkedRules).filter(Boolean).length;

  return (
    <div className="max-w-6xl mx-auto font-mono space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="glass-panel p-6 border-l-4 border-l-cyan-400 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-widest mb-1">
            <BookOpen className="w-4 h-4" /> OFFICIAL 2V2 WINGMAN RULEBOOK
          </div>
          <h2 className="text-2xl font-heading font-black text-white uppercase tracking-wider">
            {tournament?.name || 'Double Trouble — Wingman I (2027)'}
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            January 29–31, 2027 · 6PM PKT | 6:30PM IST | 5PM GST · Prize Pool: $600 USD (1st: $420 | 2nd: $180)
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-white/10 transition"
          >
            <FileText className="w-3.5 h-3.5" /> Print Rules
          </button>
          <a
            href={antiCheatUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold uppercase text-emerald-300 hover:bg-emerald-500/25 transition"
          >
            <Download className="w-3.5 h-3.5" /> Download FluxAC
          </a>
          <a
            href={discordUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#5865F2]/50 bg-[#5865F2]/20 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-[#5865F2]/30 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Discord
          </a>
        </div>
      </div>

      {/* Mandatory Pre-Match Checklist */}
      <div className="glass-panel border border-white/10 rounded-2xl p-5 bg-black/40 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-heading font-black text-white uppercase tracking-wider">
            Pre-Match Captain Checklist
          </h3>
          <span className="text-[10px] font-bold text-cyan-400 bg-cyan-500/10 border border-cyan-400/30 px-2.5 py-0.5 rounded-full">
            {completed} / {checklist.length} ACKNOWLEDGED
          </span>
        </div>
        <div className="space-y-2">
          {checklist.map((item) => {
            const done = !!checkedRules[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleRuleCheck(item.id)}
                className={`w-full text-left rounded-xl border p-3.5 flex items-start gap-3 transition ${
                  done
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-white/10 bg-black/40 hover:border-white/20'
                }`}
              >
                {done ? (
                  <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-xs font-bold text-white uppercase">{item.title}</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">{item.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Wingman Map Pool & Format */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-panel border border-white/10 rounded-2xl p-5 bg-black/40 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-wider">
            <Layers className="w-4 h-4" /> Official Wingman Map Pool ({maps.length})
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {maps.map((map) => (
              <div key={map} className="bg-black/60 border border-white/10 rounded-xl p-3 text-center">
                <div className="text-xs font-heading font-black text-white uppercase">{map}</div>
                <div className="text-[9px] text-zinc-500 mt-0.5">2v2 Wingman</div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel border border-white/10 rounded-2xl p-5 bg-black/40 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
            <Gavel className="w-4 h-4" /> Key Schedule &amp; Match Rules
          </div>
          <ul className="space-y-2 text-xs text-zinc-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span><strong>Registration Closes:</strong> January 25, 2027 at 11:59 PM GMT+5.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span><strong>Bracket Format:</strong> Single Elimination (BO1 early rounds, BO3 Grand Final).</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span><strong>Server Location:</strong> Dubai (DXB) — 128-tick / CSTV demo recording enabled.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span><strong>Audit Policy:</strong> All registrations, withdrawals, and admin approvals are permanently logged.</span>
            </li>
          </ul>
        </div>
      </div>

      {/* BO1 & BO3 Veto Sequence */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-panel border border-white/10 rounded-2xl p-5 bg-black/40 space-y-2">
          <h4 className="text-xs font-bold text-cyan-400 uppercase tracking-wider">BO1 Map Veto (6-Map Pool)</h4>
          <ol className="text-xs space-y-1.5 text-zinc-300 list-decimal list-inside">
            <li>Higher Seed chooses Team A or Team B.</li>
            <li>Team A bans 1 map → Team B bans 1 map.</li>
            <li>Team A bans 1 map → Team B bans 1 map.</li>
            <li>Team A bans 1 map → <strong className="text-white">Remaining map is played</strong>.</li>
            <li>Team B chooses starting side (CT / T).</li>
          </ol>
        </div>

        <div className="glass-panel border border-white/10 rounded-2xl p-5 bg-black/40 space-y-2">
          <h4 className="text-xs font-bold text-pink-400 uppercase tracking-wider">BO3 Grand Final Veto</h4>
          <ol className="text-xs space-y-1.5 text-zinc-300 list-decimal list-inside">
            <li>Team A bans 1 map → Team B bans 1 map.</li>
            <li><strong className="text-white">Team A picks Map 1</strong> (Team B picks side).</li>
            <li><strong className="text-white">Team B picks Map 2</strong> (Team A picks side).</li>
            <li>Team A bans 1 map → <strong className="text-white">Remaining map is Decider</strong>.</li>
          </ol>
        </div>
      </div>

      {/* Disconnections, Tech Pause & Prize Payout Terms */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-panel border border-white/10 rounded-2xl p-5 bg-black/40 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-rose-400 uppercase tracking-wider">
            <AlertTriangle className="w-4 h-4" /> Disconnections, Pauses &amp; Forfeits
          </div>
          <ul className="space-y-1.5 text-xs text-zinc-300">
            <li>• <strong>No-Show Forfeit:</strong> 15 minutes past scheduled match time without full duo ready.</li>
            <li>• <strong>Technical Pauses:</strong> Up to 2 × 3-minute pauses per team per map.</li>
            <li>• <strong>Server Crash:</strong> Match resumes from last completed round via backup restore.</li>
          </ul>
        </div>

        <div className="glass-panel border border-amber-500/30 rounded-2xl p-5 bg-amber-500/5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
            <Award className="w-4 h-4" /> Prize Pool &amp; Payout Terms ($600 USD)
          </div>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl border border-amber-500/30 bg-black/50 p-2.5">
              <div className="text-[9px] text-amber-400 font-bold uppercase">1st Place</div>
              <div className="text-base font-black text-white">$420 USD</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/50 p-2.5">
              <div className="text-[9px] text-zinc-400 font-bold uppercase">2nd Place</div>
              <div className="text-base font-black text-white">$180 USD</div>
            </div>
          </div>
          <p className="text-[11px] text-zinc-400">
            Payouts processed within 7 days of the Grand Final after final FluxAC &amp; CSTV demo review.
          </p>
        </div>
      </div>
    </div>
  );
};

export const RulebookTab = ({ tournament }) => {
  if (tournament?.slug === 'pp2-wingman-1') {
    return <WingmanRulebook tournament={tournament} />;
  }
  const [activeSection, setActiveSection] = useState('veto');
  const [checkedRules, setCheckedRules] = useState({});

  const toggleRuleCheck = (id) => {
    setCheckedRules(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const mandatoryChecklist = [
    { id: 'c1', title: 'Akros Anti-Cheat Client Mandate', desc: 'All 5 active players must have Akros Anti-Cheat v3.2 running before connecting to match servers.' },
    { id: 'c2', title: 'Discord Voice Channel Presence', desc: 'Team Captain and all 5 players must be in official Discord VC 15 minutes prior to match schedule.' },
    { id: 'c3', title: 'Steam64 & FACEIT Identity Matching', desc: 'In-game Steam64 ID and FACEIT profiles must match submitted registration data exactly.' },
    { id: 'c4', title: 'MR12 Format & Overtime Protocol', desc: 'Matches played MR12 (first to 13 rounds). Overtimes are MR3 with $10,000 starting economy.' },
    { id: 'c5', title: 'Substitute Policy & Roster Lock', desc: 'Maximum 1 substitute declared prior to veto start. No roster changes allowed once veto begins.' }
  ];

  const ruleSections = [
    {
      id: 'veto',
      icon: <Layers className="w-4 h-4 text-neon-cyan" />,
      title: '1. Map Pool & Veto Protocol',
      badge: 'CS2 ACTIVE DUTY',
      content: (
        <div className="space-y-6">
          <p className="text-zinc-300 text-sm leading-relaxed">
            All matches are contested strictly on the official Valve CS2 Active Duty Competitive Map Pool. Captains conduct map pick/ban sequences live 30 minutes prior to match start.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-7 gap-2">
            {['Dust II', 'Mirage', 'Anubis', 'Ancient', 'Nuke', 'Inferno', 'Train'].map((map) => (
              <div key={map} className="bg-black/50 border border-white/10 p-2.5 rounded-xl text-center">
                <span className="text-white font-heading text-xs font-bold block uppercase">{map}</span>
                <span className="text-[8px] text-zinc-500 font-mono block mt-0.5">Active Duty</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="bg-black/40 border border-white/10 p-4 rounded-xl text-left">
              <h4 className="text-sm font-bold text-neon-cyan uppercase font-mono mb-2">Best-of-1 (BO1) Veto Sequence</h4>
              <ol className="text-xs space-y-1.5 text-zinc-300 font-mono list-decimal list-inside">
                <li>Higher Seed decides Team A / Team B</li>
                <li>Team A bans 1 map</li>
                <li>Team B bans 1 map</li>
                <li>Team A bans 1 map</li>
                <li>Team B bans 1 map</li>
                <li>Team A bans 1 map</li>
                <li>Team B bans 1 map</li>
                <li><strong className="text-white">Remaining 1 Map is Played</strong> (Team B selects starting side)</li>
              </ol>
            </div>

            <div className="bg-black/40 border border-white/10 p-4 rounded-xl text-left">
              <h4 className="text-sm font-bold text-neon-pink uppercase font-mono mb-2">Best-of-3 (BO3) Veto Sequence</h4>
              <ol className="text-xs space-y-1.5 text-zinc-300 font-mono list-decimal list-inside">
                <li>Team A bans 1 map</li>
                <li>Team B bans 1 map</li>
                <li><strong className="text-white">Team A picks Map 1</strong> (Team B chooses side)</li>
                <li><strong className="text-white">Team B picks Map 2</strong> (Team A chooses side)</li>
                <li>Team A bans 1 map</li>
                <li>Team B bans 1 map</li>
                <li><strong className="text-white">Remaining Map is Decider (Map 3)</strong></li>
              </ol>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'anticheat',
      icon: <ShieldCheck className="w-4 h-4 text-green-400" />,
      title: '2. Anti-Cheat & GOTV Demos',
      badge: 'AKROS REQUIRED',
      content: (
        <div className="space-y-4">
          <div className="bg-green-950/20 border border-green-500/30 p-4 rounded-xl flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-green-400 shrink-0 mt-0.5" />
            <div className="text-sm text-zinc-300 leading-relaxed">
              <strong className="text-white uppercase font-bold block mb-1">Akros Anti-Cheat Mandatory Protocol</strong>
              All 5 registered players on a team MUST execute and authenticate the official Akros Anti-Cheat client before joining tournament servers. Players joining without active client logging will be automatically kicked by server hooks.
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="bg-black/40 border border-white/10 p-4 rounded-xl space-y-2">
              <span className="text-yellow-400 font-bold uppercase font-mono text-[11px] block">🔒 GOTV & Local POV Demos</span>
              <p className="text-zinc-400 text-[11px]">Server CSTV auto-records official 128-tick GOTV demos for every match, accessible directly on the Match Center post-match. Local POV console recording (<code className="text-zinc-200 bg-zinc-900 px-1.5 py-0.5 rounded">record</code>) is restricted in CS2 without <code className="text-zinc-200 bg-zinc-900 px-1.5 py-0.5 rounded">sv_cheats 1</code>, making server-side CSTV demos the official authoritative source for all anti-cheat evaluations.</p>
            </div>

            <div className="bg-black/40 border border-white/10 p-4 rounded-xl space-y-2">
              <span className="text-red-400 font-bold uppercase font-mono text-xs block">🚫 Unfair Advantage & Exploit Bans</span>
              <p className="text-zinc-400 text-xs">Use of illegal pixel walks, script binds (excluding jumpthrow), external overlays, or smurfing will result in immediate team disqualification and 12-month platform ban.</p>
            </div>
          </div>

          {/* CS2 Demo Playback & Voice Chat Guide */}
          <div className="bg-purple-950/20 border border-purple-500/30 p-4 rounded-xl space-y-3 font-mono text-xs">
            <div className="flex items-center gap-2 text-purple-300 font-bold uppercase text-[11px]">
              <span>📖 CS2 DEMO PLAYBACK, VOICE CHAT & DISPUTE GUIDE</span>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
              <div className="bg-black/60 p-3 rounded-lg border border-purple-500/20 space-y-1">
                <span className="text-purple-400 font-bold block">1. EXTRACT DEMO FILE</span>
                <p className="text-zinc-400 text-[10px]">Download & extract the compressed <code className="text-purple-200 font-bold">.dem</code> file to your CS2 installation directory:</p>
                <div className="bg-zinc-900 text-zinc-300 p-1.5 rounded text-[9px] break-all border border-white/5 font-mono">
                  ...\common\Counter-Strike Global Offensive\game\csgo\
                </div>
              </div>

              <div className="bg-black/60 p-3 rounded-lg border border-purple-500/20 space-y-1">
                <span className="text-purple-400 font-bold block">2. LAUNCH & PLAY</span>
                <p className="text-zinc-400 text-[10px]">Open CS2 developer console (<code className="text-purple-200">~</code> key) and run:</p>
                <div className="bg-zinc-900 text-purple-300 p-1.5 rounded text-[10px] font-mono font-bold border border-white/5">
                  playdemo match_demo
                </div>
              </div>

              <div className="bg-black/60 p-3 rounded-lg border border-purple-500/20 space-y-1">
                <span className="text-purple-400 font-bold block">3. ENABLE VOICE & CHAT</span>
                <p className="text-zinc-400 text-[10px]">Run these console commands to hear player voice comms & text chat:</p>
                <div className="bg-zinc-900 text-emerald-400 p-1.5 rounded text-[9px] font-mono leading-tight border border-white/5">
                  tv_listen_voice_indices_h -1<br/>
                  tv_listen_voice_indices -1<br/>
                  tv_relaytextchat 2
                </div>
              </div>
            </div>

            <div className="text-[10px] text-zinc-400 bg-black/40 p-2.5 rounded-lg border border-white/5 flex items-center justify-between gap-2">
              <span>📹 <strong>Anti-Cheat Disputes:</strong> Capture clips using OBS or ShadowPlay, upload to YouTube / Streamable, and share video links with admins.</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'match',
      icon: <Clock className="w-4 h-4 text-yellow-400" />,
      title: '3. Timings, Pauses & Overtime',
      badge: 'MR12 & OVERTIME',
      content: (
        <div className="space-y-4 text-xs font-mono">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-black/40 border border-white/10 p-3 rounded-xl text-center">
              <span className="text-[10px] text-zinc-500 uppercase block mb-1">Match Structure</span>
              <span className="text-white font-bold text-sm block">MR12 (First to 13)</span>
            </div>
            <div className="bg-black/40 border border-white/10 p-3 rounded-xl text-center">
              <span className="text-[10px] text-zinc-500 uppercase block mb-1">Overtime Rules</span>
              <span className="text-white font-bold text-sm block">MR3 ($10,000 Cash)</span>
            </div>
            <div className="bg-black/40 border border-white/10 p-3 rounded-xl text-center">
              <span className="text-[10px] text-zinc-500 uppercase block mb-1">Forfeit Timer</span>
              <span className="text-yellow-400 font-bold text-sm block">10 Mins Post-Schedule</span>
            </div>
          </div>

          <div className="bg-black/40 border border-white/10 p-4 rounded-xl space-y-2 text-left">
            <h4 className="text-xs font-bold text-white uppercase mb-2">Tactical & Technical Pauses</h4>
            <ul className="space-y-1.5 text-xs text-zinc-400 list-disc list-inside">
              <li>Each team receives <strong className="text-white">4 tactical pauses per map</strong> (30 seconds each).</li>
              <li>Technical pauses require admin notification in official Discord match channel. Max 10 minutes total per map.</li>
            </ul>
          </div>
        </div>
      ),
    },
    {
      id: 'checklist',
      icon: <CheckSquare className="w-4 h-4 text-indigo-400" />,
      title: '4. Captain Pre-Match Checklist',
      badge: 'MANDATORY CHECKLIST',
      content: (
        <div className="space-y-4 text-xs font-mono">
          <p className="text-zinc-300 text-sm leading-relaxed">
            Captains must verify that all 5 players fulfill these mandatory checks prior to match time:
          </p>

          <div className="space-y-2.5">
            {mandatoryChecklist.map((item) => {
              const isChecked = checkedRules[item.id];
              return (
                <div
                  key={item.id}
                  onClick={() => toggleRuleCheck(item.id)}
                  className={`p-3.5 rounded-xl border transition cursor-pointer flex items-start gap-3 ${
                    isChecked
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                      : 'bg-black/40 border-white/10 hover:border-white/20 text-zinc-300'
                  }`}
                >
                  {isChecked ? (
                    <CheckSquare className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-5 h-5 text-zinc-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="font-bold text-white text-sm block font-heading">{item.title}</span>
                    <span className="text-xs text-zinc-400 block mt-0.5">{item.desc}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ),
    },
    {
      id: 'penalties',
      icon: <Gavel className="w-4 h-4 text-red-400" />,
      title: '5. Penalties & Code of Conduct',
      badge: 'DISCIPLINARY POLICY',
      content: (
        <div className="space-y-4 text-xs font-mono">
          <div className="bg-red-950/20 border border-red-500/30 p-4 rounded-xl space-y-2">
            <h4 className="text-xs font-bold text-red-400 uppercase font-heading">Zero Tolerance Policy</h4>
            <p className="text-zinc-300 text-sm leading-relaxed">
              Verbal abuse, racism, toxicity, ghosting, smurfing, or unauthorized match server leaks will result in immediate disqualification, forfeit of prize eligibility, and a minimum 12-month ban from all Pixel Palace events.
            </p>
          </div>
        </div>
      ),
    }
  ];

  const currentSection = ruleSections.find(s => s.id === activeSection) || ruleSections[0];

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-500 font-mono">
      
      {/* Header Banner */}
      <div className="bg-[#080b18]/95 border-l-4 border-l-neon-cyan border border-white/10 p-6 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 backdrop-blur-md shadow-xl">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold text-neon-cyan uppercase tracking-widest mb-1">
            <BookOpen className="w-4 h-4" /> OFFICIAL TOURNAMENT RULEBOOK
          </div>
          <h2 className="text-2xl font-bold font-heading text-white uppercase tracking-wider">
            Pixel Palace CS2 Competitive Regulations
          </h2>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Governing ruleset for Community Cup 2. All captains and players are strictly bound by these tournament regulations.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <a
            href="https://discord.com/invite/pixelpalacee"
            target="_blank"
            rel="noreferrer"
            className="bg-neon-cyan/10 hover:bg-neon-cyan/20 border border-neon-cyan/40 text-neon-cyan text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 transition"
          >
            <FileText className="w-4 h-4" />
            <span>DISCORD ADMIN SUPPORT</span>
          </a>
        </div>
      </div>

      {/* Main Grid: Sidebar Navigation & Content */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        
        {/* Left Sidebar */}
        <div className="md:col-span-4 space-y-2">
          {ruleSections.map(sec => (
            <button
              key={sec.id}
              onClick={() => setActiveSection(sec.id)}
              className={`w-full p-4 rounded-xl border text-left flex items-center justify-between transition cursor-pointer ${
                activeSection === sec.id
                  ? 'bg-neon-cyan/15 border-neon-cyan text-white shadow-[0_0_20px_rgba(0,240,255,0.2)]'
                  : 'bg-black/50 border-white/10 text-zinc-400 hover:text-white hover:border-white/20'
              }`}
            >
              <div className="flex items-center gap-3">
                {sec.icon}
                <div>
                  <span className="text-sm font-bold font-heading block">{sec.title}</span>
                  <span className="text-[9px] text-zinc-500 font-bold block">{sec.badge}</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-500" />
            </button>
          ))}
        </div>

        {/* Right Content Panel */}
        <div className="md:col-span-8 bg-[#080b18]/95 border border-white/10 p-6 rounded-2xl relative shadow-xl backdrop-blur-md">
          <div className="hud-crosshair tl" /><div className="hud-crosshair tr" />
          
          <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-6">
            <h3 className="text-base font-bold text-white uppercase font-heading tracking-wider flex items-center gap-2">
              {currentSection.icon}
              {currentSection.title}
            </h3>
            <span className="text-[10px] text-neon-cyan font-bold border border-neon-cyan/30 px-2 py-0.5 rounded">
              {currentSection.badge}
            </span>
          </div>

          {currentSection.content}
        </div>

      </div>

    </div>
  );
};
