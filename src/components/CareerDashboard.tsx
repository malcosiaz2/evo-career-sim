'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BracketMatch,
  CareerRecord,
  CareerState,
  PlayerStats,
  ProPlayer,
} from '@/types/fgc';
import {
  GAME_META,
  LIQUIPEDIA_PLAYERS,
  SEASON_EVENTS,
} from '@/data/liquipediaPlayers';
import {
  advanceBracket,
  calculatePayoutAndPoints,
  findNextUserMatch,
  generateDoubleElimBracket,
  getPlayerOverall,
  getUserPlacement,
  isTournamentComplete,
  simulateFullMatch,
} from '@/lib/bracketEngine';
import BracketView from './BracketView';
import MatchSimulatorModal from './MatchSimulatorModal';
import LiquipediaRosterModal from './LiquipediaRosterModal';
import {
  Award,
  Calendar,
  Coins,
  Dumbbell,
  Flame,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';

interface CareerDashboardProps {
  career: CareerState;
  onUpdateCareer: (next: CareerState) => void;
  onResetCareer: () => void;
}

const SPONSOR_TIERS = [
  { name: 'Local Arcade', minPoints: 100, bonus: 1500, desc: 'Covers local travel & entry fees' },
  { name: 'Arcade Stick Co.', minPoints: 450, bonus: 4000, desc: 'Custom controller & apparel deal' },
  { name: 'Red Bull FGC', minPoints: 1100, bonus: 10000, desc: 'Premier energy & bootcamp support' },
  { name: 'Global Esports Org', minPoints: 2200, bonus: 25000, desc: 'Full-time pro salary & EVO flights' },
];

export default function CareerDashboard({
  career,
  onUpdateCareer,
  onResetCareer,
}: CareerDashboardProps) {
  const [activeTab, setActiveTab] = useState<'hub' | 'bracket' | 'profile'>('hub');
  const [showRosterModal, setShowRosterModal] = useState(false);

  // Active tournament state
  const [bracketMatches, setBracketMatches] = useState<BracketMatch[] | null>(null);
  const [seededPlayers, setSeededPlayers] = useState<ProPlayer[]>([]);
  const [activeMatch, setActiveMatch] = useState<BracketMatch | null>(null);
  const [lastEventSummary, setLastEventSummary] = useState<CareerRecord | null>(null);

  const currentEvent = SEASON_EVENTS[career.eventIndex];

  const allPros = useMemo(() => {
    const base = LIQUIPEDIA_PLAYERS[career.userPlayer.game];
    return [...base, ...career.customPlayers];
  }, [career.userPlayer.game, career.customPlayers]);

  const playersMap = useMemo(() => {
    const map: Record<string, ProPlayer> = {};
    for (const p of seededPlayers) map[p.id] = p;
    if (!map[career.userPlayer.id]) map[career.userPlayer.id] = career.userPlayer;
    for (const p of allPros) {
      if (!map[p.id]) map[p.id] = p;
    }
    return map;
  }, [seededPlayers, career.userPlayer, allPros]);

  const userOverall = getPlayerOverall(career.userPlayer);

  // Start tournament
  const handleEnterTournament = () => {
    const { matches, seededPlayers: seeded } = generateDoubleElimBracket(
      allPros,
      career.userPlayer,
      career.proPoints
    );
    setSeededPlayers(seeded);
    setBracketMatches(matches);
    setLastEventSummary(null);
    setActiveTab('bracket');
  };

  // Training action
  const handleTrain = (stat: keyof PlayerStats, cost: number, staminaCost: number) => {
    if (career.stamina < staminaCost || career.cash < cost) return;
    const currentVal = career.userPlayer.stats[stat];
    if (currentVal >= 99) return;

    const gain = currentVal < 85 ? 2 : 1;
    const nextStats = {
      ...career.userPlayer.stats,
      [stat]: Math.min(99, currentVal + gain),
    };

    onUpdateCareer({
      ...career,
      cash: career.cash - cost,
      stamina: Math.max(0, career.stamina - staminaCost),
      userPlayer: {
        ...career.userPlayer,
        stats: nextStats,
      },
    });
  };

  const handleRest = () => {
    onUpdateCareer({
      ...career,
      stamina: 100,
    });
  };

  const handleSignSponsor = (sponsorName: string, bonus: number) => {
    if (career.sponsors.includes(sponsorName)) return;
    onUpdateCareer({
      ...career,
      cash: career.cash + bonus,
      sponsors: [...career.sponsors, sponsorName],
      userPlayer: {
        ...career.userPlayer,
        team: sponsorName,
      },
    });
  };

  const handleImportPlayer = (player: ProPlayer) => {
    onUpdateCareer({
      ...career,
      customPlayers: [player, ...career.customPlayers],
    });
  };

  // Complete a user match in the bracket & auto-advance all other matches to the user's next fixture
  const resolveAndAdvanceUserMatch = (
    targetMatch: BracketMatch,
    winnerId: string,
    p1Score: number,
    p2Score: number,
    log: string[]
  ) => {
    if (!bracketMatches) return;

    let updated = advanceBracket(
      bracketMatches,
      targetMatch.id,
      winnerId,
      p1Score,
      p2Score,
      log
    );

    // Automatically simulate all other matches until the user's next fixture is ready or the tournament finishes
    let guard = 0;
    while (guard < 50) {
      guard++;
      const nextUser = findNextUserMatch(updated, career.userPlayer.id);
      if (nextUser && nextUser.status === 'ready') break;
      if (isTournamentComplete(updated)) break;

      const readyAI = updated.find(
        (m) =>
          m.status === 'ready' &&
          m.p1Id !== career.userPlayer.id &&
          m.p2Id !== career.userPlayer.id
      );
      if (!readyAI) break;
      const res = simulateFullMatch(readyAI, playersMap, career.userPlayer.game);
      updated = advanceBracket(updated, readyAI.id, res.winnerId, res.p1Score, res.p2Score, res.log);
    }

    // Update Head-to-Head and slight career stat progression from real ranked match
    const opponentId =
      targetMatch.p1Id === career.userPlayer.id ? targetMatch.p2Id : targetMatch.p1Id;
    const nextH2H = { ...career.headToHead };
    const userWon = winnerId === career.userPlayer.id;
    if (opponentId) {
      const prev = nextH2H[opponentId] || { wins: 0, losses: 0 };
      nextH2H[opponentId] = {
        wins: prev.wins + (userWon ? 1 : 0),
        losses: prev.losses + (userWon ? 0 : 1),
      };
    }

    const nextStats = { ...career.userPlayer.stats };
    if (userWon) {
      nextStats.clutch = Math.min(99, nextStats.clutch + 1);
      nextStats.adaptation = Math.min(99, nextStats.adaptation + 1);
    } else {
      nextStats.adaptation = Math.min(99, nextStats.adaptation + 1);
    }

    onUpdateCareer({
      ...career,
      headToHead: nextH2H,
      hype: Math.min(100, career.hype + (userWon ? 5 : 2)),
      userPlayer: {
        ...career.userPlayer,
        stats: nextStats,
      },
    });

    setBracketMatches(updated);
    setActiveMatch(null);
  };

  const handleMatchComplete = (
    winnerId: string,
    p1Score: number,
    p2Score: number,
    log: string[]
  ) => {
    if (!activeMatch) return;
    resolveAndAdvanceUserMatch(activeMatch, winnerId, p1Score, p2Score, log);
  };

  const handleQuickReportMatch = (
    targetMatch: BracketMatch,
    userWon: boolean,
    userScore: number,
    oppScore: number,
    note?: string
  ) => {
    if (!targetMatch.p1Id || !targetMatch.p2Id) return;
    const userIsP1 = targetMatch.p1Id === career.userPlayer.id;
    const oppId = userIsP1 ? targetMatch.p2Id : targetMatch.p1Id;
    const winnerId = userWon ? career.userPlayer.id : oppId;
    const p1Score = userIsP1 ? userScore : oppScore;
    const p2Score = userIsP1 ? oppScore : userScore;
    resolveAndAdvanceUserMatch(targetMatch, winnerId, p1Score, p2Score, [
      `${note || '1-Tap Ranked Result'}: ${career.userPlayer.tag} ${userScore}-${oppScore} ${playersMap[oppId]?.tag || 'Opponent'}`,
    ]);
  };

  // Bridge for Android Companion APK Floating Overlay
  const reportBridgeRef = useRef<
    ((userWon: boolean, userScore: number, oppScore: number, note?: string) => boolean) | null
  >(null);
  reportBridgeRef.current = (userWon, userScore, oppScore, note) => {
    if (!bracketMatches) return false;
    const nextMatch = findNextUserMatch(bracketMatches, career.userPlayer.id);
    if (!nextMatch || nextMatch.status !== 'ready') return false;
    handleQuickReportMatch(nextMatch, userWon, userScore, oppScore, note || 'Android Overlay');
    setActiveTab('bracket');
    return true;
  };

  useEffect(() => {
    const win = window as unknown as {
      __evoReportMatch?: (
        userWon: boolean,
        userScore: number,
        oppScore: number,
        note?: string
      ) => boolean;
    };
    win.__evoReportMatch = (userWon, userScore, oppScore, note) => {
      return reportBridgeRef.current ? reportBridgeRef.current(userWon, userScore, oppScore, note) : false;
    };
    return () => {
      delete win.__evoReportMatch;
    };
  }, []);

  // Sim AI matches until the user's next match is ready (or user is eliminated / tournament ends)
  const handleSimUntilUserReady = () => {
    if (!bracketMatches) return;
    let current = bracketMatches;
    let guard = 0;

    while (guard < 40) {
      guard++;
      const nextUser = findNextUserMatch(current, career.userPlayer.id);
      if (nextUser && nextUser.status === 'ready') break;
      if (isTournamentComplete(current)) break;

      const readyAI = current.find(
        (m) =>
          m.status === 'ready' &&
          m.p1Id !== career.userPlayer.id &&
          m.p2Id !== career.userPlayer.id
      );

      if (!readyAI) break;
      const res = simulateFullMatch(readyAI, playersMap, career.userPlayer.game);
      current = advanceBracket(current, readyAI.id, res.winnerId, res.p1Score, res.p2Score, res.log);
    }

    setBracketMatches(current);
  };

  // Sim all remaining matches in the bracket
  const handleSimAllRemaining = () => {
    if (!bracketMatches) return;
    let current = bracketMatches;
    let guard = 0;

    while (!isTournamentComplete(current) && guard < 50) {
      guard++;
      const ready = current.find((m) => m.status === 'ready');
      if (!ready) break;
      const res = simulateFullMatch(ready, playersMap, career.userPlayer.game);
      current = advanceBracket(current, ready.id, res.winnerId, res.p1Score, res.p2Score, res.log);
    }

    setBracketMatches(current);
  };

  // Finalize tournament, award prize & points, advance calendar
  const handleFinishTournament = () => {
    if (!bracketMatches) return;
    const finish = getUserPlacement(bracketMatches, career.userPlayer.id);
    const { prize, points } = calculatePayoutAndPoints(finish.placement, currentEvent);

    const notableWins = bracketMatches
      .filter(
        (m) =>
          m.status === 'completed' &&
          m.winnerId === career.userPlayer.id &&
          m.loserId
      )
      .map((m) => playersMap[m.loserId!]?.tag)
      .filter(Boolean) as string[];

    const record: CareerRecord = {
      eventId: currentEvent.id,
      eventName: currentEvent.name,
      seasonYear: career.seasonYear,
      game: career.userPlayer.game,
      placement: finish.placement,
      placementLabel: finish.label,
      prizeWon: prize,
      pointsEarned: points,
      notableWins,
      eliminatedBy: finish.eliminatedBy ? playersMap[finish.eliminatedBy]?.tag || null : null,
    };

    const nextEventIdx = (career.eventIndex + 1) % SEASON_EVENTS.length;
    const nextYear = nextEventIdx === 0 ? career.seasonYear + 1 : career.seasonYear;
    const hypeGain = finish.placement <= 3 ? 20 : finish.placement <= 8 ? 10 : 4;

    onUpdateCareer({
      ...career,
      seasonYear: nextYear,
      eventIndex: nextEventIdx,
      cash: career.cash + prize,
      proPoints: career.proPoints + points,
      stamina: Math.min(100, career.stamina + 35),
      hype: Math.min(100, career.hype + hypeGain),
      history: [record, ...career.history],
    });

    setLastEventSummary(record);
    setBracketMatches(null);
    setActiveTab('hub');
  };

  return (
    <div className="min-h-screen bg-[#090b10] text-slate-100">
      {/* Top Navigation Bar */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 to-amber-500 flex items-center justify-center font-black text-white shadow-lg">
              {career.userPlayer.flag}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-black text-white text-base sm:text-lg leading-none">
                  {career.userPlayer.tag}
                </h1>
                <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-amber-400 font-bold">
                  {career.userPlayer.team}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {GAME_META[career.userPlayer.game].name} &bull; {career.userPlayer.mains[0]} &bull; OVR{' '}
                <span className="text-cyan-400 font-bold">{userOverall}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-mono font-bold text-white">
                ${career.cash.toLocaleString()}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-mono font-bold text-white">
                {career.proPoints} pts
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-rose-400" />
              <span className="font-mono font-bold text-white">
                Stamina {career.stamina}%
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowRosterModal(true)}
              className="px-3 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-300 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              Liquipedia Pool
            </button>

            <button
              type="button"
              onClick={onResetCareer}
              title="Start New Career"
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-nav Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1">
          {[
            { id: 'hub', label: 'Career Hub & Training' },
            { id: 'bracket', label: bracketMatches ? 'Live EVO Bracket ●' : 'Tournament Bracket' },
            { id: 'profile', label: 'Liquipedia Profile & Rankings' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as 'hub' | 'bracket' | 'profile')}
              className={`px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer ${
                activeTab === tab.id
                  ? 'border-rose-500 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* TAB 1: CAREER HUB */}
        {activeTab === 'hub' && (
          <div className="space-y-6">
            {lastEventSummary && (
              <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase text-emerald-400">
                    Tournament Complete
                  </span>
                  <h3 className="text-base font-black text-white">
                    {lastEventSummary.eventName} {lastEventSummary.seasonYear}: Finished{' '}
                    {lastEventSummary.placementLabel}
                  </h3>
                  <p className="text-xs text-slate-300">
                    Earned ${lastEventSummary.prizeWon.toLocaleString()} &amp;{' '}
                    {lastEventSummary.pointsEarned} Pro Tour Points
                    {lastEventSummary.notableWins.length > 0 &&
                      ` • Wins over: ${lastEventSummary.notableWins.join(', ')}`}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Next Tournament Card */}
              <div className="lg:col-span-2 bg-gradient-to-br from-slate-900 via-slate-900 to-rose-950/30 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-widest text-rose-400 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4" />
                      Season {career.seasonYear} &bull; Stop {career.eventIndex + 1} of{' '}
                      {SEASON_EVENTS.length}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      {currentEvent.tier}
                    </span>
                  </div>

                  <h2 className="text-3xl font-black text-white mt-3">
                    {currentEvent.name} {career.seasonYear}
                  </h2>
                  <p className="text-sm text-slate-400 mt-1">
                    {currentEvent.location} &bull; {currentEvent.entrantsCount.toLocaleString()}{' '}
                    Entrants &bull; ${currentEvent.prizePool.toLocaleString()} Prize Pool
                  </p>

                  <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {SEASON_EVENTS.map((ev, idx) => (
                      <div
                        key={ev.id}
                        className={`p-3 rounded-xl border text-xs ${
                          idx === career.eventIndex
                            ? 'bg-rose-600/15 border-rose-500 text-white'
                            : idx < career.eventIndex
                            ? 'bg-slate-950/40 border-slate-800 text-slate-500'
                            : 'bg-slate-950/70 border-slate-800 text-slate-400'
                        }`}
                      >
                        <div className="font-bold truncate">{ev.name}</div>
                        <div className="text-[10px] opacity-80 mt-0.5">{ev.tier}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-400">
                    Top 16 Double Elimination Bracket featuring 15 Liquipedia Pros + Your Slot
                  </div>
                  {bracketMatches ? (
                    <button
                      type="button"
                      onClick={() => setActiveTab('bracket')}
                      className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer"
                    >
                      Resume Active Bracket &rarr;
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleEnterTournament}
                      className="px-6 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer"
                    >
                      Enter {currentEvent.name} Bracket &rarr;
                    </button>
                  )}
                </div>
              </div>

              {/* Training & Conditioning */}
              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                    <Dumbbell className="w-4 h-4 text-cyan-400" />
                    Training Lab
                  </h3>
                  <button
                    type="button"
                    onClick={handleRest}
                    className="text-xs px-2.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 font-bold cursor-pointer"
                  >
                    Rest (+Stamina)
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(
                    [
                      { key: 'neutral', label: 'Ranked Footsies', cost: 0, stam: 20, icon: Swords },
                      { key: 'execution', label: 'Training Mode Combos', cost: 0, stam: 20, icon: Zap },
                      { key: 'defense', label: 'Matchup Defense Drills', cost: 200, stam: 15, icon: Shield },
                      { key: 'clutch', label: 'Money Match / Locals', cost: 350, stam: 25, icon: Flame },
                      { key: 'adaptation', label: 'VOD Replay Analysis', cost: 250, stam: 15, icon: Sparkles },
                    ] as const
                  ).map(({ key, label, cost, stam, icon: Icon }) => {
                    const val = career.userPlayer.stats[key];
                    const disabled = career.stamina < stam || career.cash < cost || val >= 99;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleTrain(key, cost, stam)}
                        className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 disabled:opacity-45 transition text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 text-amber-400 shrink-0" />
                          <div>
                            <div className="text-xs font-bold text-white">{label}</div>
                            <div className="text-[10px] text-slate-400">
                              -{stam}% Stamina {cost > 0 ? `• $${cost}` : '• Free'}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-sm font-black text-cyan-400">{val}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sponsorships */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
              <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2 mb-4">
                <Award className="w-4 h-4 text-amber-400" />
                Team &amp; Sponsorship Offers
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {SPONSOR_TIERS.map((sp) => {
                  const signed = career.sponsors.includes(sp.name);
                  const unlocked = career.proPoints >= sp.minPoints;
                  return (
                    <div
                      key={sp.name}
                      className={`p-4 rounded-xl border flex flex-col justify-between ${
                        signed
                          ? 'bg-emerald-950/20 border-emerald-500/40'
                          : 'bg-slate-950/80 border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-white text-sm">{sp.name}</div>
                        <p className="text-xs text-slate-400 mt-1">{sp.desc}</p>
                        <p className="text-xs text-emerald-400 font-bold mt-2">
                          +${sp.bonus.toLocaleString()} Signing Bonus
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={signed || !unlocked}
                        onClick={() => handleSignSponsor(sp.name, sp.bonus)}
                        className={`mt-4 w-full py-2 rounded-lg text-xs font-bold ${
                          signed
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : unlocked
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-900 text-slate-500'
                        }`}
                      >
                        {signed
                          ? 'Signed'
                          : unlocked
                          ? 'Sign Contract'
                          : `Requires ${sp.minPoints} pts`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: TOURNAMENT BRACKET */}
        {activeTab === 'bracket' && (
          <div>
            {bracketMatches ? (
              <BracketView
                event={currentEvent}
                matches={bracketMatches}
                playersMap={playersMap}
                seededPlayers={seededPlayers}
                userId={career.userPlayer.id}
                onPlayMatch={(m) => setActiveMatch(m)}
                onQuickReportMatch={handleQuickReportMatch}
                onSimUntilUserReady={handleSimUntilUserReady}
                onSimAllRemaining={handleSimAllRemaining}
                onFinishTournament={handleFinishTournament}
              />
            ) : (
              <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-12 text-center">
                <Trophy className="w-12 h-12 text-amber-400 mx-auto mb-3" />
                <h3 className="text-xl font-black text-white">No Active Tournament</h3>
                <p className="text-sm text-slate-400 mt-1 mb-6">
                  Enter {currentEvent.name} from the Career Hub to generate your Liquipedia-seeded Double Elimination bracket.
                </p>
                <button
                  type="button"
                  onClick={handleEnterTournament}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 text-white font-black text-xs uppercase tracking-wider cursor-pointer"
                >
                  Enter {currentEvent.name} Now &rarr;
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: LIQUIPEDIA PROFILE & LEADERBOARD */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Liquipedia-style Player Infobox */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="border-b border-slate-800 pb-4">
                <div className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">
                  Liquipedia Player Profile
                </div>
                <h2 className="text-2xl font-black text-white mt-1 flex items-center gap-2">
                  <span>{career.userPlayer.flag}</span>
                  {career.userPlayer.tag}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {career.userPlayer.team} &bull; {career.userPlayer.country}
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">Game</span>
                  <span className="font-bold text-white">{GAME_META[career.userPlayer.game].name}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">Main</span>
                  <span className="font-bold text-amber-400">{career.userPlayer.mains.join(', ')}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">Archetype</span>
                  <span className="font-bold text-white">{career.userPlayer.archetype}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">Overall Rating</span>
                  <span className="font-bold text-cyan-400">{userOverall}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/70">
                  <span className="text-slate-400">Approx. Earnings</span>
                  <span className="font-bold text-emerald-400">
                    ${career.history.reduce((sum, h) => sum + h.prizeWon, 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-400">Pro Tour Points</span>
                  <span className="font-bold text-white">{career.proPoints}</span>
                </div>
              </div>

              {/* Head to Head */}
              <div className="pt-3 border-t border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Head-to-Head vs Pros
                </h4>
                {Object.keys(career.headToHead).length === 0 ? (
                  <p className="text-xs text-slate-500">No matches played yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {Object.entries(career.headToHead).map(([pid, rec]) => (
                      <div
                        key={pid}
                        className="flex items-center justify-between text-xs bg-slate-950 px-3 py-1.5 rounded-lg"
                      >
                        <span className="text-slate-200 font-medium">
                          {playersMap[pid]?.tag || pid}
                        </span>
                        <span className="font-mono">
                          <span className="text-emerald-400 font-bold">{rec.wins}W</span> -{' '}
                          <span className="text-rose-400 font-bold">{rec.losses}L</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Career History & Global Rankings */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
                <h3 className="text-sm font-black uppercase tracking-wider text-white mb-4">
                  Tournament Results History
                </h3>
                {career.history.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Complete your first tournament to populate your Liquipedia results table.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 uppercase">
                          <th className="py-2 pr-3">Season</th>
                          <th className="py-2 pr-3">Tournament</th>
                          <th className="py-2 pr-3">Place</th>
                          <th className="py-2 pr-3">Prize</th>
                          <th className="py-2">Points</th>
                        </tr>
                      </thead>
                      <tbody>
                        {career.history.map((rec, i) => (
                          <tr key={i} className="border-b border-slate-800/50">
                            <td className="py-2.5 pr-3 text-slate-400">{rec.seasonYear}</td>
                            <td className="py-2.5 pr-3 font-bold text-white">{rec.eventName}</td>
                            <td
                              className={`py-2.5 pr-3 font-bold ${
                                rec.placement === 1
                                  ? 'text-amber-400'
                                  : rec.placement <= 8
                                  ? 'text-emerald-400'
                                  : 'text-slate-300'
                              }`}
                            >
                              {rec.placementLabel}
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-emerald-400">
                              ${rec.prizeWon.toLocaleString()}
                            </td>
                            <td className="py-2.5 font-mono text-cyan-400">+{rec.pointsEarned}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Global Power Rankings */}
              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
                <h3 className="text-sm font-black uppercase tracking-wider text-white mb-4">
                  Global {GAME_META[career.userPlayer.game].shortName} Power Rankings
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[...allPros, career.userPlayer]
                    .sort((a, b) => getPlayerOverall(b) - getPlayerOverall(a))
                    .slice(0, 12)
                    .map((p, idx) => (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs ${
                          p.isUser
                            ? 'bg-amber-500/15 border-amber-500/60 text-amber-200 font-bold'
                            : 'bg-slate-950/70 border-slate-800 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="font-mono text-slate-500 w-5">#{idx + 1}</span>
                          <span>{p.flag}</span>
                          <span className="truncate">{p.tag}</span>
                        </div>
                        <span className="font-mono font-bold text-cyan-400">
                          {getPlayerOverall(p)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Live Match Simulator Modal */}
      {activeMatch && activeMatch.p1Id && activeMatch.p2Id && (
        <MatchSimulatorModal
          match={activeMatch}
          p1={playersMap[activeMatch.p1Id]}
          p2={playersMap[activeMatch.p2Id]}
          gameTitle={career.userPlayer.game}
          headToHead={
            career.headToHead[
              activeMatch.p1Id === career.userPlayer.id
                ? activeMatch.p2Id
                : activeMatch.p1Id
            ]
          }
          onComplete={handleMatchComplete}
          onClose={() => setActiveMatch(null)}
        />
      )}

      {/* Liquipedia Roster & Import Modal */}
      {showRosterModal && (
        <LiquipediaRosterModal
          game={career.userPlayer.game}
          pros={allPros}
          onImportPlayer={handleImportPlayer}
          onClose={() => setShowRosterModal(false)}
        />
      )}
    </div>
  );
}
