'use client';

import React, { useState } from 'react';
import { formatCharLabel } from '@/data/hiddenOnesData';
import {
  ActiveTournament,
  BracketMatch,
  ProPlayer,
  TournamentEvent,
} from '@/types/fgc';
import {
  findNextUserMatch,
  getTournamentChampionId,
  getUserPlacement,
  isTournamentComplete,
} from '@/lib/bracketEngine';
import { ImagePlus, Swords, Trophy, X } from 'lucide-react';

interface BracketViewProps {
  event: TournamentEvent;
  tournament: ActiveTournament;
  playersMap: Record<string, ProPlayer>;
  userId: string;
  onOpenReportModal: (match: BracketMatch) => void;
  onQuickReport: (match: BracketMatch, userWon: boolean, userScore: number, oppScore: number) => void;
  onFinishTournament: () => void;
}

const QUICK_SCORES = [
  { label: 'W 3-0', win: true, u: 3, o: 0 },
  { label: 'W 3-1', win: true, u: 3, o: 1 },
  { label: 'W 3-2', win: true, u: 3, o: 2 },
  { label: 'L 2-3', win: false, u: 2, o: 3 },
  { label: 'L 1-3', win: false, u: 1, o: 3 },
  { label: 'L 0-3', win: false, u: 0, o: 3 },
];

export default function BracketView({
  event,
  tournament,
  playersMap,
  userId,
  onOpenReportModal,
  onQuickReport,
  onFinishTournament,
}: BracketViewProps) {
  const { matches, seededPlayers, lastUserResult } = tournament;
  const [inspectMatch, setInspectMatch] = useState<BracketMatch | null>(null);

  const nextUserMatch = findNextUserMatch(matches, userId);
  const complete = isTournamentComplete(matches);
  const championId = getTournamentChampionId(matches);
  const userPlacement = getUserPlacement(matches, userId);
  const userSeed = seededPlayers.findIndex((p) => p.id === userId) + 1;

  const oppId =
    nextUserMatch && nextUserMatch.status === 'ready'
      ? nextUserMatch.p1Id === userId
        ? nextUserMatch.p2Id
        : nextUserMatch.p1Id
      : null;
  const opp = oppId ? playersMap[oppId] : null;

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
      <button
        type="button"
        key={m.id}
        onClick={() => {
          if (involvesUser && m.status === 'ready') {
            onOpenReportModal(m);
          } else if (m.status === 'completed') {
            setInspectMatch(m);
          }
        }}
        className={`w-full text-left rounded-xl border p-2.5 text-xs transition ${
          isSkipped
            ? 'bg-slate-950/30 border-slate-800/40 opacity-40 cursor-default'
            : involvesUser && m.status === 'ready'
            ? 'bg-emerald-950/40 border-emerald-500 shadow-lg shadow-emerald-950/40 cursor-pointer'
            : involvesUser
            ? 'bg-slate-900 border-amber-500/50 cursor-pointer'
            : m.status === 'completed'
            ? 'bg-slate-950/80 border-slate-800 hover:border-slate-700 cursor-pointer'
            : 'bg-slate-950/60 border-slate-800/80 cursor-default'
        }`}
      >
        <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
          <span className="font-bold uppercase">{m.shortLabel}</span>
          <span>{isSkipped ? 'Skip' : m.source === 'ranked-ocr' ? 'OCR' : '3v3'}</span>
        </div>

        <div
          className={`flex items-center justify-between py-0.5 px-1.5 rounded ${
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
          <span className="font-mono font-bold ml-2">
            {m.status === 'completed' ? m.p1Score : '-'}
          </span>
        </div>

        <div
          className={`flex items-center justify-between py-0.5 px-1.5 rounded mt-0.5 ${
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
          <span className="font-mono font-bold ml-2">
            {m.status === 'completed' ? m.p2Score : '-'}
          </span>
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* UP NEXT Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
            <Swords className="w-3.5 h-3.5" />
            {event.name} {tournament.seasonYear} &bull; Seed #{userSeed}/16
          </span>
          <span className="text-[11px] text-slate-400">
            {event.location} &bull; ${event.prizePool.toLocaleString()}
          </span>
        </div>

        {complete ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                Finished: <span className="text-amber-400">{userPlacement.label}</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Champion: {championId ? `${playersMap[championId]?.flag} ${playersMap[championId]?.tag}` : 'TBD'}
              </p>
            </div>
            <button
              type="button"
              onClick={onFinishTournament}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-black text-xs uppercase tracking-wider cursor-pointer"
            >
              Finish &amp; Next Tournament →
            </button>
          </div>
        ) : nextUserMatch && nextUserMatch.status === 'ready' && opp ? (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase text-amber-400">
                  Up Next &bull; {nextUserMatch.roundName}
                </div>
                <h3 className="text-xl font-black text-white flex items-center gap-2 mt-0.5">
                  <span>{opp.flag}</span>
                  <span>{opp.tag}</span>
                  <span className="text-xs font-semibold text-slate-400">{opp.team}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {opp.teamChars.map((c) => formatCharLabel(c).split(' · ')[0]).join(' / ')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onOpenReportModal(nextUserMatch)}
                className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                Upload Screenshot (对战详情)
              </button>
            </div>

            {/* 1-Tap Quick Score Strip */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {QUICK_SCORES.map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => onQuickReport(nextUserMatch, btn.win, btn.u, btn.o)}
                  className={`py-2 rounded-xl text-xs font-black border cursor-pointer transition ${
                    btn.win
                      ? 'bg-emerald-600/20 hover:bg-emerald-600/40 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-600/20 hover:bg-rose-600/40 border-rose-500/40 text-rose-300'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              After you report your ranked match, all other players update automatically and your next fixture is generated.
            </p>
          </div>
        ) : null}

        {/* Last Reported Match Pill */}
        {lastUserResult && !complete && (
          <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-400">
              Last match ({lastUserResult.roundName}):{' '}
              <strong className={lastUserResult.won ? 'text-emerald-400' : 'text-rose-400'}>
                {lastUserResult.won ? 'WIN' : 'LOSS'} {lastUserResult.userScore}–{lastUserResult.oppScore}
              </strong>{' '}
              vs {lastUserResult.oppTag}
              {lastUserResult.source === 'ranked-ocr' ? ' (Screenshot OCR)' : ''}
            </span>
          </div>
        )}
      </div>

      {/* Winners Bracket */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 overflow-x-auto">
        <h4 className="text-[11px] font-black uppercase tracking-widest text-cyan-400 mb-3">
          Winners Bracket
        </h4>
        <div className="grid grid-cols-4 gap-3 min-w-[720px]">
          {winnersRounds.map((roundMatches, idx) => (
            <div key={idx} className="space-y-2.5">
              <div className="text-[10px] font-bold uppercase text-slate-400 pb-1 border-b border-slate-800">
                {roundMatches[0]?.roundName}
              </div>
              <div className="space-y-2.5">{roundMatches.map(renderMatchCard)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Losers Bracket */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 overflow-x-auto">
        <h4 className="text-[11px] font-black uppercase tracking-widest text-rose-400 mb-3">
          Losers Bracket
        </h4>
        <div className="grid grid-cols-6 gap-2.5 min-w-[980px]">
          {losersRounds.map((roundMatches, idx) => (
            <div key={idx} className="space-y-2.5">
              <div className="text-[10px] font-bold uppercase text-slate-400 pb-1 border-b border-slate-800 truncate">
                {roundMatches[0]?.roundName}
              </div>
              <div className="space-y-2.5">{roundMatches.map(renderMatchCard)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Grand Finals */}
      <div className="bg-slate-900/60 border border-amber-500/30 rounded-2xl p-4">
        <h4 className="text-[11px] font-black uppercase tracking-widest text-amber-400 mb-3">
          Grand Finals
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
          {grandMatches.map(renderMatchCard)}
        </div>
      </div>

      {/* Inspect Match Modal */}
      {inspectMatch && inspectMatch.p1Id && inspectMatch.p2Id && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase text-amber-400">
                  {inspectMatch.roundName}
                </div>
                <div className="text-base font-black text-white">
                  {playersMap[inspectMatch.p1Id]?.tag} {inspectMatch.p1Score} – {inspectMatch.p2Score}{' '}
                  {playersMap[inspectMatch.p2Id]?.tag}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectMatch(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {inspectMatch.rounds && inspectMatch.rounds.length > 0 && (
              <div className="space-y-1.5">
                {inspectMatch.rounds.map((r) => (
                  <div
                    key={r.round}
                    className="flex items-center justify-between text-xs bg-slate-950 px-3 py-2 rounded-lg"
                  >
                    <span className="text-slate-300 truncate max-w-[38%]">
                      {formatCharLabel(r.myChar)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-black text-[10px] ${
                        r.won
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      R{r.round} {r.won ? 'P1' : 'P2'}
                    </span>
                    <span className="text-slate-300 truncate max-w-[38%] text-right">
                      {formatCharLabel(r.oppChar)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {inspectMatch.note && (
              <p className="text-xs text-slate-400">{inspectMatch.note}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
