'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  LIQUIPEDIA_PROS,
  SEASON_EVENTS,
  formatCharLabel,
} from '@/data/hiddenOnesData';
import {
  autoAdvanceOthers,
  advanceBracket,
  calculatePayoutAndPoints,
  findNextUserMatch,
  generateDoubleElimBracket,
  getEvoOverallPlacement,
  getTournamentChampionId,
  getUserPlacement,
} from '@/lib/bracketEngine';
import {
  loadEvo2026Players,
  pickOpponentsForStage,
} from '@/lib/evoDatabase';
import {
  ActiveTournament,
  BracketMatch,
  CareerRecord,
  CareerState,
  EvoStage,
  GameResult,
  ProPlayer,
  RankedMatchEntry,
  RoundDetail,
} from '@/types/fgc';
import BracketView from './BracketView';
import LiquipediaRosterModal from './LiquipediaRosterModal';
import PlayerSetup from './PlayerSetup';
import ReportMatchModal from './ReportMatchModal';
import { Edit3, RotateCcw, Swords, Trophy, Users } from 'lucide-react';

interface CareerDashboardProps {
  career: CareerState;
  onUpdateCareer: (next: CareerState) => void;
  onResetCareer: () => void;
}

export default function CareerDashboard({
  career,
  onUpdateCareer,
  onResetCareer,
}: CareerDashboardProps) {
  const [activeTab, setActiveTab] = useState<'bracket' | 'profile' | 'rankings'>('bracket');
  const [reportMatch, setReportMatch] = useState<BracketMatch | null>(null);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showRosterModal, setShowRosterModal] = useState(false);
  const [evoPlayers, setEvoPlayers] = useState<ProPlayer[]>([]);
  const [loadingEvo, setLoadingEvo] = useState(true);
  const [rankSearch, setRankSearch] = useState('');
  const [rankFilter, setRankFilter] = useState<'all' | 'top24' | 'r3' | 'r2' | 'r1'>('all');

  useEffect(() => {
    loadEvo2026Players()
      .then((list) => setEvoPlayers(list))
      .catch(() => setEvoPlayers([]))
      .finally(() => setLoadingEvo(false));
  }, []);

  const currentEvent = SEASON_EVENTS[career.eventIndex];

  const allPros = useMemo(() => {
    const base = evoPlayers.length > 0 ? evoPlayers : LIQUIPEDIA_PROS;
    return [...career.customPlayers, ...base];
  }, [evoPlayers, career.customPlayers]);

  const playersMap = useMemo(() => {
    const map: Record<string, ProPlayer> = {};
    if (career.activeTournament) {
      for (const p of career.activeTournament.seededPlayers) map[p.id] = p;
    }
    map[career.userPlayer.id] = career.userPlayer;
    for (const p of allPros) {
      if (!map[p.id]) map[p.id] = p;
    }
    return map;
  }, [career.activeTournament, career.userPlayer, allPros]);

  const startStageBracket = async (stage: EvoStage) => {
    let sourcePool = allPros;
    if (evoPlayers.length === 0) {
      try {
        const loaded = await loadEvo2026Players();
        if (loaded.length > 0) {
          setEvoPlayers(loaded);
          sourcePool = [...career.customPlayers, ...loaded];
        }
      } catch {
        // Fallback to LIQUIPEDIA_PROS already in sourcePool
      }
    }
    const pool = pickOpponentsForStage(sourcePool, stage);
    const { matches, seededPlayers } = generateDoubleElimBracket(
      pool.opponents,
      career.userPlayer,
      career.proPoints,
      stage === 1 // Truly randomize Round 1 Pool draw & first opponent every new career!
    );
    const active: ActiveTournament = {
      eventIndex: career.eventIndex,
      seasonYear: career.seasonYear,
      stage,
      poolLabel: pool.poolLabel,
      seededPlayers,
      matches,
    };
    onUpdateCareer({
      ...career,
      activeTournament: active,
    });
    setActiveTab('bracket');
  };

  const handleStartTournament = () => {
    void startStageBracket(1); // Start in EVO 2026 Round 1 Pools (2,416 players!)
  };

  const pushBridgeMatchInfo = (
    matchesList: BracketMatch[] | null,
    user: ProPlayer,
    map: Record<string, ProPlayer>
  ) => {
    const win = window as unknown as {
      AndroidBridge?: {
        updateMatchInfo?: (
          userFlag: string,
          userTag: string,
          oppFlag: string,
          oppTag: string,
          roundName: string,
          bestOf: number
        ) => void;
      };
    };

    if (!matchesList) {
      const info = {
        userFlag: user.flag,
        userTag: user.tag,
        oppFlag: '🏆',
        oppTag: 'No Match',
        roundName: 'Start Event',
        bestOf: 3,
      };
      win.AndroidBridge?.updateMatchInfo?.(
        info.userFlag,
        info.userTag,
        info.oppFlag,
        info.oppTag,
        info.roundName,
        info.bestOf
      );
      return info;
    }

    const nextMatch = findNextUserMatch(matchesList, user.id);
    if (nextMatch && nextMatch.status === 'ready' && nextMatch.p1Id && nextMatch.p2Id) {
      const oppId = nextMatch.p1Id === user.id ? nextMatch.p2Id : nextMatch.p1Id;
      const opp = map[oppId];
      const bo =
        nextMatch.bestOf ||
        (['W4-1', 'L6-1', 'GF-1', 'GF-2'].includes(nextMatch.id) ? 5 : 3);
      const info = {
        userFlag: user.flag,
        userTag: user.tag,
        oppFlag: opp?.flag || '🌐',
        oppTag: opp?.tag || 'TBD',
        roundName: nextMatch.roundName,
        bestOf: bo,
      };
      win.AndroidBridge?.updateMatchInfo?.(
        info.userFlag,
        info.userTag,
        info.oppFlag,
        info.oppTag,
        info.roundName,
        info.bestOf
      );
      return info;
    }

    const info = {
      userFlag: user.flag,
      userTag: user.tag,
      oppFlag: '🏁',
      oppTag: 'Event Done',
      roundName: 'Finished',
      bestOf: 3,
    };
    win.AndroidBridge?.updateMatchInfo?.(
      info.userFlag,
      info.userTag,
      info.oppFlag,
      info.oppTag,
      info.roundName,
      info.bestOf
    );
    return info;
  };

  const applyUserResult = (
    targetMatch: BracketMatch,
    payload: {
      userWon: boolean;
      userScore: number;
      oppScore: number;
      games?: GameResult[];
      rounds?: RoundDetail[];
      source: 'ranked-ocr' | 'manual';
      note?: string;
    }
  ) => {
    if (!career.activeTournament || !targetMatch.p1Id || !targetMatch.p2Id) return null;

    const matchBestOf: 3 | 5 =
      targetMatch.bestOf ||
      (['W4-1', 'L6-1', 'GF-1', 'GF-2'].includes(targetMatch.id) ? 5 : 3);
    const userIsP1 = targetMatch.p1Id === career.userPlayer.id;
    const oppId = userIsP1 ? targetMatch.p2Id : targetMatch.p1Id;
    const opp = playersMap[oppId];
    const winnerId = payload.userWon ? career.userPlayer.id : oppId;
    const p1Score = userIsP1 ? payload.userScore : payload.oppScore;
    const p2Score = userIsP1 ? payload.oppScore : payload.userScore;

    // 1. Advance user's match
    let updatedMatches = advanceBracket(
      career.activeTournament.matches,
      targetMatch.id,
      winnerId,
      p1Score,
      p2Score,
      {
        games: payload.games,
        rounds: payload.rounds,
        source: payload.source,
        note: payload.note,
      }
    );

    // 2. Automatically update EVERY OTHER match until user's next fixture is ready (or tournament finishes!)
    updatedMatches = autoAdvanceOthers(updatedMatches, playersMap, career.userPlayer.id);

    // 3. Log ranked match & update H2H + W/L
    const nextH2H = { ...career.headToHead };
    const prevH2H = nextH2H[oppId] || { wins: 0, losses: 0 };
    nextH2H[oppId] = {
      wins: prevH2H.wins + (payload.userWon ? 1 : 0),
      losses: prevH2H.losses + (payload.userWon ? 0 : 1),
    };

    const logEntry: RankedMatchEntry = {
      id: `m-${Date.now()}`,
      timestamp: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
      eventName: currentEvent.name,
      seasonYear: career.activeTournament.seasonYear,
      roundName: targetMatch.roundName,
      opponentId: oppId,
      opponentTag: opp?.tag || 'Opponent',
      opponentFlag: opp?.flag || '🌐',
      userScore: payload.userScore,
      oppScore: payload.oppScore,
      won: payload.userWon,
      source: payload.source,
      bestOf: matchBestOf,
      games: payload.games,
      rounds: payload.rounds,
      note: payload.note,
    };

    onUpdateCareer({
      ...career,
      totalWins: career.totalWins + (payload.userWon ? 1 : 0),
      totalLosses: career.totalLosses + (payload.userWon ? 0 : 1),
      headToHead: nextH2H,
      matchLog: [logEntry, ...career.matchLog].slice(0, 100),
      activeTournament: {
        ...career.activeTournament,
        matches: updatedMatches,
        lastUserResult: {
          roundName: targetMatch.roundName,
          oppTag: opp?.tag || 'Opponent',
          userScore: payload.userScore,
          oppScore: payload.oppScore,
          bestOf: matchBestOf,
          won: payload.userWon,
          games: payload.games,
          rounds: payload.rounds,
          source: payload.source,
        },
      },
    });

    setReportMatch(null);
    return pushBridgeMatchInfo(updatedMatches, career.userPlayer, playersMap);
  };

  // Sync live match info whenever state updates
  useEffect(() => {
    pushBridgeMatchInfo(
      career.activeTournament ? career.activeTournament.matches : null,
      career.userPlayer,
      playersMap
    );
  }, [career.activeTournament, career.userPlayer, playersMap]);

  // Bridge for Android Companion APK Floating Overlay (returns next opponent synchronously!)
  const bridgeRef = useRef<
    ((userWon: boolean, userScore: number, oppScore: number, note?: string) => string) | null
  >(null);
  bridgeRef.current = (userWon, userScore, oppScore, note) => {
    if (!career.activeTournament) return JSON.stringify({ ok: false });
    const nextMatch = findNextUserMatch(
      career.activeTournament.matches,
      career.userPlayer.id
    );
    if (!nextMatch || nextMatch.status !== 'ready') return JSON.stringify({ ok: false });
    const nextInfo = applyUserResult(nextMatch, {
      userWon,
      userScore,
      oppScore,
      source: 'ranked-ocr',
      note,
    });
    setActiveTab('bracket');
    return JSON.stringify({ ok: true, ...(nextInfo || {}) });
  };

  useEffect(() => {
    const win = window as unknown as {
      __evoReportMatch?: (
        userWon: boolean,
        userScore: number,
        oppScore: number,
        note?: string
      ) => string;
    };
    win.__evoReportMatch = (userWon, userScore, oppScore, note) =>
      bridgeRef.current
        ? bridgeRef.current(userWon, userScore, oppScore, note)
        : JSON.stringify({ ok: false });
    return () => {
      delete win.__evoReportMatch;
    };
  }, []);

  const handleFinishTournament = () => {
    if (!career.activeTournament) return;
    const { matches, seasonYear } = career.activeTournament;
    const stage: EvoStage = career.activeTournament.stage || 4;
    const finish = getUserPlacement(matches, career.userPlayer.id);
    const overall = getEvoOverallPlacement(stage, finish.placement);

    // If qualified Top 4 in R1/R2/R3 Pool, advance directly to the next EVO stage!
    if (overall.qualifiedNext && stage < 4) {
      void startStageBracket((stage + 1) as EvoStage);
      return;
    }

    const { prize, points } = calculatePayoutAndPoints(overall.placement, currentEvent);
    const champId = getTournamentChampionId(matches);

    const userMatches = matches.filter(
      (m) =>
        m.status === 'completed' &&
        (m.p1Id === career.userPlayer.id || m.p2Id === career.userPlayer.id)
    );
    const wins = userMatches.filter((m) => m.winnerId === career.userPlayer.id).length;
    const losses = userMatches.filter((m) => m.loserId === career.userPlayer.id).length;
    const notableWins = userMatches
      .filter((m) => m.winnerId === career.userPlayer.id && m.loserId)
      .map((m) => playersMap[m.loserId!]?.tag)
      .filter(Boolean) as string[];

    const record: CareerRecord = {
      eventId: currentEvent.id,
      eventName: currentEvent.name,
      seasonYear,
      placement: overall.placement,
      placementLabel: overall.label,
      prizeWon: prize,
      pointsEarned: points,
      wins,
      losses,
      notableWins,
      eliminatedBy: finish.eliminatedBy ? playersMap[finish.eliminatedBy]?.tag || null : null,
      championTag: champId ? playersMap[champId]?.tag || 'TBD' : 'TBD',
    };

    const nextEventIdx = (career.eventIndex + 1) % SEASON_EVENTS.length;
    const nextYear = nextEventIdx === 0 ? career.seasonYear + 1 : career.seasonYear;

    onUpdateCareer({
      ...career,
      seasonYear: nextYear,
      eventIndex: nextEventIdx,
      proPoints: career.proPoints + points,
      history: [record, ...career.history],
      activeTournament: null,
    });
  };

  const handleSaveProfile = (updated: ProPlayer) => {
    onUpdateCareer({
      ...career,
      userPlayer: updated,
    });
    setShowEditProfile(false);
  };

  const handleImportPlayer = (player: ProPlayer) => {
    onUpdateCareer({
      ...career,
      customPlayers: [player, ...career.customPlayers],
    });
  };

  const totalMatches = career.totalWins + career.totalLosses;
  const winRate = totalMatches > 0 ? Math.round((career.totalWins / totalMatches) * 100) : 0;
  const totalPrize = career.history.reduce((s, h) => s + h.prizeWon, 0);
  const championships = career.history.filter((h) => h.placement === 1).length;

  const leaderboard = useMemo(() => {
    return [...allPros, { ...career.userPlayer, points: career.proPoints }].sort(
      (a, b) => b.points - a.points || b.rating - a.rating
    );
  }, [allPros, career.userPlayer, career.proPoints]);

  const userRank = leaderboard.findIndex((p) => p.id === career.userPlayer.id) + 1;

  return (
    <div className="min-h-screen bg-[#090b10] text-slate-100">
      {/* Compact Header */}
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-2xl shrink-0">{career.userPlayer.flag}</span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-black text-white text-base leading-none truncate">
                  {career.userPlayer.tag}
                </h1>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-emerald-400 font-bold shrink-0">
                  #{userRank}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">
                {career.userPlayer.country} &bull; {career.proPoints} pts &bull; {career.totalWins}W–{career.totalLosses}L
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowEditProfile(true)}
              title="Edit Profile & Region"
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Reset your entire career and start fresh?')) {
                  onResetCareer();
                }
              }}
              title="Reset Career"
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3 Simple Tabs */}
        <div className="max-w-5xl mx-auto px-4 flex gap-1">
          {[
            { id: 'bracket', label: 'Bracket' },
            { id: 'profile', label: 'Profile' },
            { id: 'rankings', label: 'Rankings' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as 'bracket' | 'profile' | 'rankings')}
              className={`px-4 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                activeTab === tab.id
                  ? 'border-emerald-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5 space-y-5">
        {/* TAB 1: BRACKET */}
        {activeTab === 'bracket' && (
          <div className="space-y-4">
            {/* Compact Season Road */}
            <div className="grid grid-cols-4 gap-2">
              {SEASON_EVENTS.map((ev, idx) => (
                <div
                  key={ev.id}
                  className={`px-2.5 py-2 rounded-xl border text-[11px] ${
                    idx === career.eventIndex
                      ? 'bg-emerald-600/15 border-emerald-500 text-white font-bold'
                      : idx < career.eventIndex
                      ? 'bg-slate-950/40 border-slate-800 text-slate-500'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="truncate">{ev.name}</div>
                  <div className="text-[9px] opacity-75">
                    {ev.tier} &bull; {ev.entrantsCount.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>

            {career.activeTournament ? (
              <BracketView
                event={currentEvent}
                tournament={career.activeTournament}
                playersMap={playersMap}
                userId={career.userPlayer.id}
                onOpenReportModal={(m) => setReportMatch(m)}
                onQuickReport={(m, won, uScore, oScore) =>
                  applyUserResult(m, {
                    userWon: won,
                    userScore: uScore,
                    oppScore: oScore,
                    source: 'manual',
                  })
                }
                onFinishTournament={handleFinishTournament}
              />
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4">
                <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                    Season {career.seasonYear} &bull; {currentEvent.tier}
                  </div>
                  <h2 className="text-2xl font-black text-white mt-1">
                    {currentEvent.name} {career.seasonYear}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {currentEvent.location} &bull; {Math.max(currentEvent.entrantsCount, leaderboard.length).toLocaleString()} players (2,415 pros + You) &bull; R1 Pool → R2 → R3 → Top 16 Finals
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleStartTournament}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-black text-xs uppercase tracking-wider shadow-lg cursor-pointer"
                >
                  <Swords className="w-4 h-4 inline mr-1.5 -mt-0.5" />
                  Enter Tournament Bracket
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: LIQUIPEDIA PROFILE */}
        {activeTab === 'profile' && (
          <div className="space-y-5">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-cyan-400">
                    Player Profile &bull; The Hidden Ones
                  </div>
                  <h2 className="text-2xl font-black text-white flex items-center gap-2 mt-0.5">
                    <span>{career.userPlayer.flag}</span>
                    {career.userPlayer.tag}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {career.userPlayer.country} &bull; {career.userPlayer.team}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEditProfile(true)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
                >
                  Edit
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <div className="text-lg font-black text-white font-mono">
                    {career.totalWins}–{career.totalLosses}
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase">Matches ({winRate}%)</div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <div className="text-lg font-black text-amber-400 font-mono">
                    {championships}
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase">Titles</div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <div className="text-lg font-black text-emerald-400 font-mono">
                    ${totalPrize.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase">Earnings</div>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <div className="text-lg font-black text-cyan-400 font-mono">#{userRank}</div>
                  <div className="text-[10px] text-slate-400 uppercase">World Rank</div>
                </div>
              </div>

              <div className="text-xs">
                <span className="text-slate-400 font-bold uppercase text-[10px] block mb-1.5">
                  3-Character Team
                </span>
                <div className="flex flex-wrap gap-2">
                  {career.userPlayer.teamChars.map((ch, idx) => (
                    <span
                      key={`${ch}-${idx}`}
                      className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-amber-300 font-bold"
                    >
                      {idx + 1}. {formatCharLabel(ch)}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Tournament History */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <h3 className="text-xs font-black uppercase tracking-wider text-white mb-3">
                Tournament History
              </h3>
              {career.history.length === 0 ? (
                <p className="text-xs text-slate-500">No completed tournaments yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 uppercase">
                        <th className="py-2 pr-3">Event</th>
                        <th className="py-2 pr-3">Place</th>
                        <th className="py-2 pr-3">W–L</th>
                        <th className="py-2 pr-3">Prize</th>
                        <th className="py-2">Pts</th>
                      </tr>
                    </thead>
                    <tbody>
                      {career.history.map((h, i) => (
                        <tr key={i} className="border-b border-slate-800/50">
                          <td className="py-2 pr-3 font-bold text-white">
                            {h.eventName} {h.seasonYear}
                          </td>
                          <td
                            className={`py-2 pr-3 font-bold ${
                              h.placement === 1 ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          >
                            {h.placementLabel}
                          </td>
                          <td className="py-2 pr-3 text-slate-300 font-mono">
                            {h.wins}–{h.losses}
                          </td>
                          <td className="py-2 pr-3 text-emerald-400 font-mono">
                            ${h.prizeWon.toLocaleString()}
                          </td>
                          <td className="py-2 text-cyan-400 font-mono">+{h.pointsEarned}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Ranked Match Log */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <h3 className="text-xs font-black uppercase tracking-wider text-white mb-3">
                Recent Ranked Match Log
              </h3>
              {career.matchLog.length === 0 ? (
                <p className="text-xs text-slate-500">No matches imported yet.</p>
              ) : (
                <div className="space-y-2">
                  {career.matchLog.slice(0, 20).map((m) => (
                    <div
                      key={m.id}
                      className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-2 py-0.5 rounded font-black text-[10px] ${
                              m.won
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {m.won ? 'W' : 'L'} {m.userScore}–{m.oppScore}
                          </span>
                          <span className="font-bold text-white truncate">
                            vs {m.opponentFlag} {m.opponentTag}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-500 shrink-0">
                          {m.eventName} &bull; {m.roundName}
                        </span>
                      </div>
                      {m.rounds && m.rounds.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {m.rounds.map((r) => (
                            <span
                              key={r.round}
                              className={`text-[10px] px-1.5 py-0.5 rounded ${
                                r.won
                                  ? 'bg-emerald-950 text-emerald-300'
                                  : 'bg-rose-950 text-rose-300'
                              }`}
                            >
                              R{r.round}: {r.won ? '得胜' : '落败'}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: GLOBAL RANKINGS (ALL 2,415 REAL EVO 2026 ENTRANTS) */}
        {activeTab === 'rankings' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-white">
                  EVO 2026 Entrants &amp; Rankings ({leaderboard.length.toLocaleString()} players)
                </h2>
                <p className="text-xs text-slate-400">
                  {loadingEvo
                    ? 'Loading all Round 1 Pool entrants from Liquipedia...'
                    : 'All real Round 1 Pool entrants from Liquipedia EVO 2026 SF6'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRosterModal(true)}
                className="px-3 py-1.5 rounded-lg bg-cyan-600/20 border border-cyan-500/40 text-cyan-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                Add Pros
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={rankSearch}
                onChange={(e) => setRankSearch(e.target.value)}
                placeholder="Search any of the 2,415 players (e.g. Shigematsu, MenaRD, Tokido, Pool A113)..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'top24', label: 'Top 24' },
                    { id: 'r3', label: 'R3' },
                    { id: 'r2', label: 'R2' },
                    { id: 'r1', label: 'R1' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRankFilter(f.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      rankFilter === f.id
                        ? 'bg-emerald-600/25 border-emerald-500 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 max-h-[60vh] overflow-y-auto pr-1">
              {leaderboard
                .map((p, idx) => ({ p, rank: idx + 1 }))
                .filter(({ p }) => {
                  const q = rankSearch.trim().toLowerCase();
                  const matchesQ =
                    !q ||
                    p.tag.toLowerCase().includes(q) ||
                    p.team.toLowerCase().includes(q) ||
                    p.country.toLowerCase().includes(q);
                  if (!matchesQ) return false;
                  if (rankFilter === 'top24') return p.rating >= 91;
                  if (rankFilter === 'r3') return p.rating >= 83 && p.rating < 91;
                  if (rankFilter === 'r2') return p.rating >= 73 && p.rating < 83;
                  if (rankFilter === 'r1') return p.rating < 73;
                  return true;
                })
                .slice(0, 80)
                .map(({ p, rank }) => (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs ${
                      p.isUser
                        ? 'bg-emerald-500/15 border-emerald-500/60 text-white font-bold'
                        : 'bg-slate-950/70 border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-slate-500 w-9 shrink-0">#{rank}</span>
                      <span className="text-base shrink-0">{p.flag}</span>
                      <div className="min-w-0">
                        <div className="truncate font-bold">{p.tag}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {p.team} &bull; OVR {p.rating} &bull; {p.evoHistory}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-cyan-400 shrink-0 ml-2">
                      {p.points} pts
                    </span>
                  </div>
                ))}
            </div>
            <p className="text-[10px] text-slate-500 text-center">
              Showing top 80 matching players — use search or stage filters to browse all {leaderboard.length.toLocaleString()} entrants.
            </p>
          </div>
        )}
      </main>

      {/* Report Match Modal */}
      {reportMatch && reportMatch.p1Id && reportMatch.p2Id && (
        <ReportMatchModal
          match={reportMatch}
          userPlayer={career.userPlayer}
          opponent={
            playersMap[
              reportMatch.p1Id === career.userPlayer.id
                ? reportMatch.p2Id
                : reportMatch.p1Id
            ]
          }
          headToHead={
            career.headToHead[
              reportMatch.p1Id === career.userPlayer.id
                ? reportMatch.p2Id
                : reportMatch.p1Id
            ]
          }
          onSubmit={(payload) => applyUserResult(reportMatch, payload)}
          onClose={() => setReportMatch(null)}
        />
      )}

      {/* Edit Profile Modal */}
      {showEditProfile && (
        <PlayerSetup
          initialPlayer={career.userPlayer}
          isModal
          onSave={handleSaveProfile}
          onClose={() => setShowEditProfile(false)}
        />
      )}

      {/* Liquipedia Roster Import Modal */}
      {showRosterModal && (
        <LiquipediaRosterModal
          pros={allPros}
          onImportPlayer={handleImportPlayer}
          onClose={() => setShowRosterModal(false)}
        />
      )}
    </div>
  );
}
