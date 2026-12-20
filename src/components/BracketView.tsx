'use client';

import React from 'react';
import { BracketMatch, ProPlayer, TournamentEvent } from '@/types/fgc';
import {
  findNextUserMatch,
  getTournamentChampionId,
  getUserPlacement,
  isTournamentComplete,
} from '@/lib/bracketEngine';
import { FastForward, Play, Swords, Trophy } from 'lucide-react';

interface BracketViewProps {
  event: TournamentEvent;
  matches: BracketMatch[];
  playersMap: Record<string, ProPlayer>;
  seededPlayers: ProPlayer[];
  userId: string;
  onPlayMatch: (match: BracketMatch) => void;
  onQuickReportMatch: (match: BracketMatch, userWon: boolean, userScore: number, oppScore: number) => void;
  onSimUntilUserReady: () => void;
  onSimAllRemaining: () => void;
  onFinishTournament: () => void;
}

export default function BracketView({
  event,
  matches,
  playersMap,
  seededPlayers,
  userId,
  onPlayMatch,
  onQuickReportMatch,
  onSimUntilUserReady,
  onSimAllRemaining,
  onFinishTournament,
}: BracketViewProps) {
  const nextUserMatch = findNextUserMatch(matches, userId);
  const complete = isTournamentComplete(matches);
  const championId = getTournamentChampionId(matches);
  const userPlacement = getUserPlacement(matches, userId);
  const userSeed = seededPlayers.findIndex((p) => p.id === userId) + 1;

  const winnersRounds = [1, 2, 3, 4].map((r) =>
    matches.filter((m) => m.side === 'winners' && m.roundIndex === r)
  );
  const losersRounds = [1, 2, 3, 4, 5, 6].map((r) =>
    matches.filter((m) => m.side === 'losers' && m.roundIndex === r)
  );
  const grandMatches = matches.filter((m) => m.side === 'grand');

  const renderMatchCard = (m: BracketMatch) => {
    const p1 = m.p1Id ? playersMap[m.p1Id] : null;
    const p2 = m.p2Id ? playersMap[m.p2Id] : null;
    const involvesUser = m.p1Id === userId || m.p2Id === userId;
    const isSkipped = m.status === 'skipped';

    return (
      <div
        key={m.id}
        className={`rounded-xl border p-2.5 text-xs transition ${
          isSkipped
            ? 'bg-slate-950/30 border-slate-800/40 opacity-45'
            : involvesUser && m.status === 'ready'
            ? 'bg-rose-950/40 border-rose-500 shadow-lg shadow-rose-950/40'
            : involvesUser
            ? 'bg-slate-900 border-amber-500/50'
            : 'bg-slate-950/80 border-slate-800'
        }`}
      >
        <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1.5">
          <span className="font-bold uppercase">{m.shortLabel}</span>
          <span>{isSkipped ? 'Not Needed' : `FT${m.bestOf === 5 ? 3 : 2}`}</span>
        </div>

        {/* Player 1 */}
        <div
          className={`flex items-center justify-between py-1 px-1.5 rounded ${
            m.winnerId && m.winnerId === m.p1Id
              ? 'bg-emerald-500/10 text-emerald-300 font-bold'
              : m.p1Id === userId
              ? 'text-amber-300 font-bold'
              : 'text-slate-200'
          }`}
        >
          <span className="truncate flex items-center gap-1.5">
            {p1 ? (
              <>
                <span>{p1.flag}</span>
                <span className="truncate">{p1.tag}</span>
              </>
            ) : (
              <span className="text-slate-600 italic">TBD</span>
            )}
          </span>
          <span className="font-mono font-bold ml-2">{m.status === 'completed' ? m.p1Score : '-'}</span>
        </div>

        {/* Player 2 */}
        <div
          className={`flex items-center justify-between py-1 px-1.5 rounded mt-0.5 ${
            m.winnerId && m.winnerId === m.p2Id
              ? 'bg-emerald-500/10 text-emerald-300 font-bold'
              : m.p2Id === userId
              ? 'text-amber-300 font-bold'
              : 'text-slate-200'
          }`}
        >
          <span className="truncate flex items-center gap-1.5">
            {p2 ? (
              <>
                <span>{p2.flag}</span>
                <span className="truncate">{p2.tag}</span>
              </>
            ) : (
              <span className="text-slate-600 italic">TBD</span>
            )}
          </span>
          <span className="font-mono font-bold ml-2">{m.status === 'completed' ? m.p2Score : '-'}</span>
        </div>

        {involvesUser && m.status === 'ready' && (
          <button
            type="button"
            onClick={() => onPlayMatch(m)}
            className="mt-2 w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer"
          >
            <Play className="w-3 h-3" />
            Import Result
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Next Fixture / Action Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-rose-950/40 border border-slate-800 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <Swords className="w-4 h-4" />
            {event.name} &bull; Top 16 Double Elimination &bull; Your Seed: #{userSeed}
          </div>

          {complete ? (
            <div className="mt-1.5">
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                Champion: {championId ? playersMap[championId]?.tag : 'TBD'} &bull; Your Finish:{' '}
                <span className="text-amber-400">{userPlacement.label}</span>
              </h3>
            </div>
          ) : nextUserMatch && nextUserMatch.status === 'ready' ? (
            <div className="mt-1.5">
              <h3 className="text-xl font-black text-white">
                UP NEXT ({nextUserMatch.roundName}):{' '}
                <span className="text-amber-400">
                  {nextUserMatch.p1Id ? playersMap[nextUserMatch.p1Id]?.tag : 'TBD'}
                </span>{' '}
                vs{' '}
                <span className="text-rose-400">
                  {nextUserMatch.p2Id ? playersMap[nextUserMatch.p2Id]?.tag : 'TBD'}
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                First to {nextUserMatch.bestOf === 5 ? 3 : 2} &bull; Winner advances to{' '}
                {nextUserMatch.nextWinMatchId || 'Championship'}
              </p>
            </div>
          ) : nextUserMatch ? (
            <div className="mt-1.5">
              <h3 className="text-lg font-bold text-white">
                Waiting on opponent for {nextUserMatch.roundName}
              </h3>
              <p className="text-xs text-slate-400">
                Simulate AI bracket matches to automatically generate your next fixture.
              </p>
            </div>
          ) : (
            <div className="mt-1.5">
              <h3 className="text-lg font-bold text-white">
                Eliminated in {userPlacement.label}
              </h3>
              <p className="text-xs text-slate-400">
                Simulate the rest of Top 8 / Grand Finals to crown the champion and collect your payout.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!complete && nextUserMatch && nextUserMatch.status === 'ready' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 bg-slate-950/90 border border-slate-800 rounded-xl p-1">
                <span className="text-[10px] font-bold uppercase text-slate-400 px-2">
                  1-Tap:
                </span>
                {(nextUserMatch.bestOf === 5
                  ? [
                      { label: 'W 3-0', win: true, u: 3, o: 0 },
                      { label: 'W 3-1', win: true, u: 3, o: 1 },
                      { label: 'W 3-2', win: true, u: 3, o: 2 },
                      { label: 'L 2-3', win: false, u: 2, o: 3 },
                      { label: 'L 0-3', win: false, u: 0, o: 3 },
                    ]
                  : [
                      { label: 'W 2-0', win: true, u: 2, o: 0 },
                      { label: 'W 2-1', win: true, u: 2, o: 1 },
                      { label: 'L 1-2', win: false, u: 1, o: 2 },
                      { label: 'L 0-2', win: false, u: 0, o: 2 },
                    ]
                ).map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={() =>
                      onQuickReportMatch(nextUserMatch, btn.win, btn.u, btn.o)
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black cursor-pointer transition ${
                      btn.win
                        ? 'bg-emerald-600/25 hover:bg-emerald-600/45 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-600/25 hover:bg-rose-600/45 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onPlayMatch(nextUserMatch)}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Upload Screenshot
              </button>
            </div>
          )}

          {!complete && (!nextUserMatch || nextUserMatch.status !== 'ready') && (
            <button
              type="button"
              onClick={nextUserMatch ? onSimUntilUserReady : onSimAllRemaining}
              className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
            >
              <FastForward className="w-4 h-4" />
              {nextUserMatch ? 'Sim to My Next Fixture' : 'Sim Rest of Bracket'}
            </button>
          )}

          {complete && (
            <button
              type="button"
              onClick={onFinishTournament}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider cursor-pointer"
            >
              Collect Payout &amp; Continue Career &rarr;
            </button>
          )}
        </div>
      </div>

      {/* Winners Bracket */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
        <h4 className="text-xs font-black uppercase tracking-widest text-cyan-400 mb-4">
          Winners Bracket
        </h4>
        <div className="grid grid-cols-4 gap-4 min-w-[760px]">
          {winnersRounds.map((roundMatches, idx) => (
            <div key={idx} className="space-y-3">
              <div className="text-[11px] font-bold uppercase text-slate-400 pb-1 border-b border-slate-800">
                {roundMatches[0]?.roundName}
              </div>
              <div className="space-y-3">{roundMatches.map(renderMatchCard)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Losers Bracket */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
        <h4 className="text-xs font-black uppercase tracking-widest text-rose-400 mb-4">
          Losers Bracket
        </h4>
        <div className="grid grid-cols-6 gap-3 min-w-[1040px]">
          {losersRounds.map((roundMatches, idx) => (
            <div key={idx} className="space-y-3">
              <div className="text-[11px] font-bold uppercase text-slate-400 pb-1 border-b border-slate-800 truncate">
                {roundMatches[0]?.roundName}
              </div>
              <div className="space-y-3">{roundMatches.map(renderMatchCard)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Grand Finals */}
      <div className="bg-slate-900/60 border border-amber-500/30 rounded-2xl p-5">
        <h4 className="text-xs font-black uppercase tracking-widest text-amber-400 mb-4">
          Grand Finals Stage
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
          {grandMatches.map(renderMatchCard)}
        </div>
      </div>
    </div>
  );
}
