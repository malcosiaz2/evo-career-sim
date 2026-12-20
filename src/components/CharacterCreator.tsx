'use client';

import React, { useState } from 'react';
import { Archetype, GameTitle, PlayerStats, ProPlayer } from '@/types/fgc';
import { GAME_META } from '@/data/liquipediaPlayers';
import { Flame, Gamepad2, Shield, Sparkles, Swords, Zap } from 'lucide-react';

interface CharacterCreatorProps {
  onCreate: (player: ProPlayer) => void;
}

const COUNTRIES = [
  { name: 'United States', flag: '🇺🇸' },
  { name: 'Japan', flag: '🇯🇵' },
  { name: 'South Korea', flag: '🇰🇷' },
  { name: 'Indonesia', flag: '🇮🇩' },
  { name: 'United Kingdom', flag: '🇬🇧' },
  { name: 'France', flag: '🇫🇷' },
  { name: 'Pakistan', flag: '🇵🇰' },
  { name: 'Dominican Republic', flag: '🇩🇴' },
  { name: 'China', flag: '🇨🇳' },
  { name: 'Canada', flag: '🇨🇦' },
  { name: 'Brazil', flag: '🇧🇷' },
  { name: 'Germany', flag: '🇩🇪' },
];

const ARCHETYPES: { type: Archetype; desc: string }[] = [
  { type: 'Rushdown', desc: 'Relentless pressure & frame traps. Beats Zoner.' },
  { type: 'Footsies', desc: 'Whiff punishing & spacing control. Beats Rushdown.' },
  { type: 'Zoner', desc: 'Screen control & projectiles. Beats Grappler.' },
  { type: 'Grappler', desc: 'Command grabs & explosive comebacks. Beats Mixup.' },
  { type: 'Mixup', desc: 'High/low & ambiguous setups. Beats Footsies.' },
];

export default function CharacterCreator({ onCreate }: CharacterCreatorProps) {
  const [tag, setTag] = useState('');
  const [team, setTeam] = useState('Free Agent');
  const [countryIdx, setCountryIdx] = useState(0);
  const [game, setGame] = useState<GameTitle>('THO');
  const [mainChar, setMainChar] = useState(GAME_META.THO.characters[0]);
  const [char2, setChar2] = useState(GAME_META.THO.characters[1]);
  const [char3, setChar3] = useState(GAME_META.THO.characters[2]);
  const [archetype, setArchetype] = useState<Archetype>('Footsies');

  const [bonusPoints, setBonusPoints] = useState(15);
  const [stats, setStats] = useState<PlayerStats>({
    neutral: 74,
    execution: 74,
    defense: 74,
    clutch: 74,
    adaptation: 74,
  });

  const handleGameChange = (newGame: GameTitle) => {
    setGame(newGame);
    setMainChar(GAME_META[newGame].characters[0]);
    setChar2(GAME_META[newGame].characters[1] || GAME_META[newGame].characters[0]);
    setChar3(GAME_META[newGame].characters[2] || GAME_META[newGame].characters[0]);
  };

  const adjustStat = (key: keyof PlayerStats, delta: number) => {
    if (delta > 0 && bonusPoints <= 0) return;
    if (delta < 0 && stats[key] <= 70) return;
    if (delta > 0 && stats[key] >= 92) return;
    setStats((prev) => ({ ...prev, [key]: prev[key] + delta }));
    setBonusPoints((prev) => prev - delta);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTag = tag.trim() || 'RookieOne';
    const country = COUNTRIES[countryIdx];
    const avg = Math.round(
      (stats.neutral + stats.execution + stats.defense + stats.clutch + stats.adaptation) / 5
    );

    const newPlayer: ProPlayer = {
      id: `user-${Date.now()}`,
      tag: cleanTag,
      country: country.name,
      flag: country.flag,
      team: team.trim() || 'Free Agent',
      game,
      mains: game === 'THO' ? [mainChar, char2, char3] : [mainChar],
      archetype,
      seedRating: avg,
      stats,
      liquipediaNote: 'Rising FGC Challenger',
      evoHistory: 'Rookie Season — Road to EVO',
      isUser: true,
    };

    onCreate(newPlayer);
  };

  const overall = Math.round(
    (stats.neutral + stats.execution + stats.defense + stats.clutch + stats.adaptation) / 5
  );

  return (
    <div className="min-h-screen bg-[#090b10] text-slate-100 flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-4xl bg-slate-900/90 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-rose-600/20 via-amber-500/10 to-cyan-500/20 border-b border-slate-800 p-6 md:p-8">
          <div className="flex items-center gap-3 text-rose-400 text-xs font-bold uppercase tracking-widest mb-2">
            <Flame className="w-4 h-4" />
            EVO Championship Series Career Simulator
          </div>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight text-white">
            Create Your FGC Pro
          </h1>
          <p className="text-slate-400 mt-1 text-sm md:text-base">
            Slot yourself into a real Liquipedia pro bracket, climb the Pro Tour rankings, and chase the EVO Las Vegas trophy.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 md:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Left Column: Identity & Game */}
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Player Tag / Handle
              </label>
              <input
                type="text"
                maxLength={18}
                placeholder="e.g. Kuro, AceFGC, Shadow..."
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-rose-500 transition"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Country
                </label>
                <select
                  value={countryIdx}
                  onChange={(e) => setCountryIdx(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-rose-500"
                >
                  {COUNTRIES.map((c, idx) => (
                    <option key={c.name} value={idx}>
                      {c.flag} {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Team / Sponsor
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={team}
                  onChange={(e) => setTeam(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Main Fighting Game
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['THO', 'SF6', 'T8', 'GGST'] as GameTitle[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => handleGameChange(g)}
                    className={`py-2.5 px-3 rounded-lg border text-xs font-bold transition ${
                      game === g
                        ? 'bg-rose-600/20 border-rose-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    {GAME_META[g].shortName}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-500 mt-1.5">{GAME_META[game].name} — 15 Liquipedia Pros loaded</p>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                {game === 'THO' ? '3-Character Team (Point / 2nd / Anchor)' : 'Main Character'}
              </label>
              {game === 'THO' ? (
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: '1st', val: mainChar, set: setMainChar },
                    { label: '2nd', val: char2, set: setChar2 },
                    { label: '3rd', val: char3, set: setChar3 },
                  ].map((slot) => (
                    <div key={slot.label}>
                      <span className="text-[10px] text-slate-500 font-bold uppercase block mb-1">
                        {slot.label} Char
                      </span>
                      <select
                        value={slot.val}
                        onChange={(e) => slot.set(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-xs text-white focus:outline-none focus:border-rose-500"
                      >
                        {GAME_META.THO.characters.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              ) : (
                <select
                  value={mainChar}
                  onChange={(e) => setMainChar(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-rose-500"
                >
                  {GAME_META[game].characters.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Playstyle Archetype
              </label>
              <div className="space-y-1.5">
                {ARCHETYPES.map((a) => (
                  <button
                    key={a.type}
                    type="button"
                    onClick={() => setArchetype(a.type)}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition flex items-center justify-between ${
                      archetype === a.type
                        ? 'bg-amber-500/15 border-amber-500/70 text-amber-200'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <span className="font-bold">{a.type}</span>
                    <span className="text-[11px] opacity-80">{a.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Attributes */}
          <div className="flex flex-col justify-between bg-slate-950/60 border border-slate-800 rounded-xl p-5">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
                    <Gamepad2 className="w-4 h-4 text-cyan-400" />
                    Skill Attributes
                  </h2>
                  <p className="text-xs text-slate-400">
                    Allocate your starting points (Overall: <span className="text-amber-400 font-bold">{overall}</span>)
                  </p>
                </div>
                <div className="px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 text-xs font-bold">
                  {bonusPoints} pts left
                </div>
              </div>

              <div className="space-y-4">
                {(
                  [
                    { key: 'neutral', label: 'Neutral & Footsies', icon: Swords },
                    { key: 'execution', label: 'Combo Execution', icon: Zap },
                    { key: 'defense', label: 'Defense & Patience', icon: Shield },
                    { key: 'clutch', label: 'Clutch / Tournament Nerve', icon: Flame },
                    { key: 'adaptation', label: 'Download & Adaptation', icon: Sparkles },
                  ] as const
                ).map(({ key, label, icon: Icon }) => (
                  <div key={key}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="flex items-center gap-1.5 text-slate-300 font-medium">
                        <Icon className="w-3.5 h-3.5 text-slate-400" />
                        {label}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => adjustStat(key, -1)}
                          className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                        >
                          -
                        </button>
                        <span className="w-7 text-center font-mono font-bold text-white">
                          {stats[key]}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustStat(key, 1)}
                          className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div className="h-2 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                        style={{ width: `${stats[key]}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-800">
              <button
                type="submit"
                className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white font-black uppercase tracking-wider text-sm shadow-lg shadow-rose-900/30 transition cursor-pointer"
              >
                Enter the Pro Tour &rarr;
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
