'use client';

import React, { useState } from 'react';
import {
  BracketMatch,
  GameTitle,
  ProPlayer,
  TacticalStance,
} from '@/types/fgc';
import { getPlayerOverall, simulateGameRound } from '@/lib/bracketEngine';
import { Flame, Play, Shield, Sparkles, Swords, Zap } from 'lucide-react';

interface MatchSimulatorModalProps {
  match: BracketMatch;
  p1: ProPlayer;
  p2: ProPlayer;
  gameTitle: GameTitle;
  headToHead?: { wins: number; losses: number };
  onComplete: (
    winnerId: string,
    p1Score: number,
    p2Score: number,
    log: string[]
  ) => void;
  onClose: () => void;
}

const STANCES: {
  id: TacticalStance;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'balanced', label: 'Balanced', hint: 'Standard gameplan, no risk', icon: Swords },
  { id: 'rushdown', label: 'Rushdown', hint: 'Strong vs Zoners, risky vs Footsies', icon: Flame },
  { id: 'footsies', label: 'Footsies', hint: 'Strong vs Rushdown, whiffs vs Mixup', icon: Zap },
  { id: 'defense', label: 'Turtle / Bait', hint: 'Strong vs Mixup & Rushdown', icon: Shield },
  { id: 'adapt', label: 'Download', hint: 'Reads opponent habits (+Adapt stack)', icon: Sparkles },
];

export default function MatchSimulatorModal({
  match,
  p1,
  p2,
  gameTitle,
  headToHead,
  onComplete,
  onClose,
}: MatchSimulatorModalProps) {
  const targetWins = match.bestOf === 5 ? 3 : 2;
  const userIsP1 = Boolean(p1.isUser);
  const [p1Score, setP1Score] = useState(0);
  const [p2Score, setP2Score] = useState(0);
  const [stance, setStance] = useState<TacticalStance>('balanced');
  const [adaptStack, setAdaptStack] = useState(0);
  const [log, setLog] = useState<string[]>([
    `${match.roundName} (FT${targetWins}) — ${p1.tag} vs ${p2.tag} on main stage!`,
  ]);

  const isFinished = p1Score >= targetWins || p2Score >= targetWins;
  const winnerId = p1Score >= targetWins ? p1.id : p2Score >= targetWins ? p2.id : null;

  const playOneGame = () => {
    if (isFinished) return;
    const gameNum = p1Score + p2Score + 1;
    const p1Stance = userIsP1 ? stance : 'balanced';
    const p2Stance = !userIsP1 ? stance : 'balanced';

    const result = simulateGameRound(
      p1,
      p2,
      gameNum,
      gameTitle,
      p1Stance,
      p2Stance,
      stance === 'adapt' ? adaptStack + 1 : adaptStack
    );

    if (stance === 'adapt') {
      setAdaptStack((s) => Math.min(3, s + 1));
    }

    if (result.winnerId === p1.id) {
      setP1Score((s) => s + 1);
    } else {
      setP2Score((s) => s + 1);
    }

    setLog((prev) => [...prev, ...result.commentary]);
  };

  const quickSimRest = () => {
    let s1 = p1Score;
    let s2 = p2Score;
    let stack = adaptStack;
    const extraLog: string[] = [];

    while (s1 < targetWins && s2 < targetWins) {
      const gameNum = s1 + s2 + 1;
      const p1Stance = userIsP1 ? stance : 'balanced';
      const p2Stance = !userIsP1 ? stance : 'balanced';
      const res = simulateGameRound(
        p1,
        p2,
        gameNum,
        gameTitle,
        p1Stance,
        p2Stance,
        stance === 'adapt' ? stack + 1 : stack
      );
      if (stance === 'adapt') stack = Math.min(3, stack + 1);
      if (res.winnerId === p1.id) s1++;
      else s2++;
      extraLog.push(...res.commentary);
    }

    setP1Score(s1);
    setP2Score(s2);
    setAdaptStack(stack);
    setLog((prev) => [...prev, ...extraLog]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl">
        {/* Top Broadcast Bar */}
        <div className="bg-gradient-to-r from-rose-900/50 via-slate-900 to-cyan-900/50 border-b border-slate-800 px-6 py-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
              {match.roundName} &bull; First to {targetWins}
            </span>
            <h2 className="text-lg font-black text-white">Live Tournament Stage</h2>
          </div>
          {headToHead && (
            <div className="text-xs px-3 py-1 rounded-full bg-slate-950 border border-slate-800 text-slate-300">
              Career H2H: <span className="text-emerald-400 font-bold">{headToHead.wins}W</span> -{' '}
              <span className="text-rose-400 font-bold">{headToHead.losses}L</span>
            </div>
          )}
        </div>

        {/* Scoreboard */}
        <div className="p-6 grid grid-cols-11 items-center gap-2 bg-slate-950/60 border-b border-slate-800">
          <div className="col-span-4 text-left">
            <div className="flex items-center gap-2">
              <span className="text-xl">{p1.flag}</span>
              <span className={`font-black text-lg truncate ${p1.isUser ? 'text-amber-400' : 'text-white'}`}>
                {p1.tag}
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate">
              {p1.team} &bull; {p1.mains[0]} ({p1.archetype})
            </p>
            <p className="text-[11px] text-cyan-400 font-mono mt-0.5">
              OVR {getPlayerOverall(p1)}
            </p>
          </div>

          <div className="col-span-3 flex items-center justify-center gap-3">
            <span className="text-4xl font-black font-mono text-white">{p1Score}</span>
            <span className="text-slate-600 font-bold text-xl">-</span>
            <span className="text-4xl font-black font-mono text-white">{p2Score}</span>
          </div>

          <div className="col-span-4 text-right">
            <div className="flex items-center justify-end gap-2">
              <span className={`font-black text-lg truncate ${p2.isUser ? 'text-amber-400' : 'text-white'}`}>
                {p2.tag}
              </span>
              <span className="text-xl">{p2.flag}</span>
            </div>
            <p className="text-xs text-slate-400 truncate">
              {p2.mains[0]} ({p2.archetype}) &bull; {p2.team}
            </p>
            <p className="text-[11px] text-cyan-400 font-mono mt-0.5">
              OVR {getPlayerOverall(p2)}
            </p>
          </div>
        </div>

        {/* Tactical Stance Selector */}
        {!isFinished && (
          <div className="px-6 py-4 border-b border-slate-800 bg-slate-900/50">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
              Select Mid-Set Gameplan
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {STANCES.map((s) => {
                const Icon = s.icon;
                const active = stance === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStance(s.id)}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-rose-600/20 border-rose-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Icon className="w-3.5 h-3.5 text-amber-400" />
                      {s.label}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1 leading-tight">{s.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Commentary Feed */}
        <div className="p-6 bg-slate-950 max-h-52 overflow-y-auto space-y-2">
          {log.map((line, i) => (
            <div
              key={i}
              className={`text-xs leading-relaxed ${
                line.startsWith('Game ')
                  ? 'text-amber-300 font-bold pt-1'
                  : 'text-slate-300'
              }`}
            >
              {line}
            </div>
          ))}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          {!isFinished ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Back to Bracket
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={quickSimRest}
                  className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Quick Sim Set
                </button>
                <button
                  type="button"
                  onClick={playOneGame}
                  className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Play Game {p1Score + p2Score + 1}
                </button>
              </div>
            </>
          ) : (
            <div className="w-full flex items-center justify-between">
              <div className="text-sm font-bold text-emerald-400">
                Set Complete! Winner:{' '}
                <span className="text-white">
                  {winnerId === p1.id ? p1.tag : p2.tag}
                </span>{' '}
                ({p1Score} - {p2Score})
              </div>
              <button
                type="button"
                onClick={() => winnerId && onComplete(winnerId, p1Score, p2Score, log)}
                className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
              >
                Confirm &amp; Advance Bracket &rarr;
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
