'use client';

import React, { useRef, useState } from 'react';
import {
  analyzeHiddenOnesScreenshot,
  analyzeRoundEndScreenshot,
} from '@/lib/hiddenOnesOcr';
import { BracketMatch, GameResult, ProPlayer, RoundDetail } from '@/types/fgc';
import { CheckCircle2, ImagePlus, Loader2, X } from 'lucide-react';

interface ReportMatchModalProps {
  match: BracketMatch;
  userPlayer: ProPlayer;
  opponent: ProPlayer;
  headToHead?: { wins: number; losses: number };
  onSubmit: (payload: {
    userWon: boolean;
    userScore: number;
    oppScore: number;
    games?: GameResult[];
    rounds?: RoundDetail[];
    source: 'ranked-ocr' | 'manual';
    note?: string;
  }) => void;
  onClose: () => void;
}

export default function ReportMatchModal({
  match,
  userPlayer,
  opponent,
  headToHead,
  onSubmit,
  onClose,
}: ReportMatchModalProps) {
  const bestOf: 3 | 5 =
    match.bestOf || (['W4-1', 'L6-1', 'GF-1', 'GF-2'].includes(match.id) ? 5 : 3);
  const targetGames = bestOf === 5 ? 3 : 2;
  const userIsP1 = match.p1Id === userPlayer.id;

  const setPresets =
    bestOf === 5
      ? [
          { label: 'Win 3–0', u: 3, o: 0, win: true },
          { label: 'Win 3–1', u: 3, o: 1, win: true },
          { label: 'Win 3–2', u: 3, o: 2, win: true },
          { label: 'Loss 2–3', u: 2, o: 3, win: false },
          { label: 'Loss 1–3', u: 1, o: 3, win: false },
          { label: 'Loss 0–3', u: 0, o: 3, win: false },
        ]
      : [
          { label: 'Win 2–0', u: 2, o: 0, win: true },
          { label: 'Win 2–1', u: 2, o: 1, win: true },
          { label: 'Loss 1–2', u: 1, o: 2, win: false },
          { label: 'Loss 0–2', u: 0, o: 2, win: false },
        ];

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const roundFileInputRef = useRef<HTMLInputElement | null>(null);
  const [userSetScore, setUserSetScore] = useState(targetGames);
  const [oppSetScore, setOppSetScore] = useState(0);
  const [note, setNote] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [usedOcr, setUsedOcr] = useState(false);

  // Live Set (BO3/BO5) + Current Game (3v3 KOs) state
  const [games, setGames] = useState<GameResult[]>([]);
  const [currentRounds, setCurrentRounds] = useState<RoundDetail[]>([]);

  const curUserKOs = currentRounds.filter((r) => r.won).length;
  const curOppKOs = currentRounds.filter((r) => !r.won).length;
  const liveUserGames = games.filter((g) => g.winnerId === userPlayer.id).length;
  const liveOppGames = games.filter((g) => g.winnerId === opponent.id).length;

  const finishGameAndCheckSet = (
    uKOs: number,
    oKOs: number,
    roundsList: RoundDetail[],
    sourceFlag: 'ranked-ocr' | 'manual'
  ) => {
    const gameWon = uKOs > oKOs;
    const newGame: GameResult = {
      gameNumber: games.length + 1,
      p1KOs: userIsP1 ? uKOs : oKOs,
      p2KOs: userIsP1 ? oKOs : uKOs,
      winnerId: gameWon ? userPlayer.id : opponent.id,
      rounds: roundsList,
    };

    const nextGames = [...games, newGame];
    const nextUGames = nextGames.filter((g) => g.winnerId === userPlayer.id).length;
    const nextOGames = nextGames.filter((g) => g.winnerId === opponent.id).length;

    setGames(nextGames);
    setCurrentRounds([]);
    setUserSetScore(nextUGames);
    setOppSetScore(nextOGames);

    if (nextUGames >= targetGames || nextOGames >= targetGames) {
      onSubmit({
        userWon: nextUGames >= targetGames,
        userScore: nextUGames,
        oppScore: nextOGames,
        games: nextGames,
        rounds: roundsList,
        source: sourceFlag,
        note: note.trim() || `BO${bestOf} set (${nextUGames}–${nextOGames})`,
      });
    } else {
      setStatusMsg(
        `Game ${newGame.gameNumber} complete (${uKOs}–${oKOs})! Set is now ${nextUGames}–${nextOGames}.`
      );
    }
  };

  const pushLiveRound = (won: boolean, roundNum?: number) => {
    if (liveUserGames >= targetGames || liveOppGames >= targetGames) return;
    const nextRound = roundNum ?? currentRounds.length + 1;
    const myIdx = Math.min(2, curOppKOs);
    const oppIdx = Math.min(2, curUserKOs);
    const nextRounds: RoundDetail[] = [
      ...currentRounds,
      {
        round: nextRound,
        myChar: userPlayer.teamChars[myIdx],
        oppChar: opponent.teamChars[oppIdx],
        won,
      },
    ];
    const nextUKOs = nextRounds.filter((r) => r.won).length;
    const nextOKOs = nextRounds.filter((r) => !r.won).length;

    if (nextUKOs >= 3 || nextOKOs >= 3) {
      finishGameAndCheckSet(nextUKOs, nextOKOs, nextRounds, usedOcr ? 'ranked-ocr' : 'manual');
    } else {
      setCurrentRounds(nextRounds);
    }
  };

  const handleEndMatchScreenshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setPreviewUrl(reader.result);
      setScanning(true);
      try {
        const result = await analyzeHiddenOnesScreenshot(reader.result, (msg) =>
          setStatusMsg(msg)
        );
        if (result) {
          setUsedOcr(true);
          finishGameAndCheckSet(
            result.userScore,
            result.oppScore,
            result.rounds,
            'ranked-ocr'
          );
        } else {
          setStatusMsg('Could not read 对战详情 — tap +W / +L or pick final set score.');
        }
      } catch {
        setStatusMsg('Scan failed — tap +W / +L or pick final set score.');
      } finally {
        setScanning(false);
        e.target.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRoundFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setPreviewUrl(reader.result);
      setScanning(true);
      try {
        const res = await analyzeRoundEndScreenshot(reader.result, (m) => setStatusMsg(m));
        setUsedOcr(true);
        const label = res.won ? 'WIN (orange / 胜)' : 'LOSS (gray / 败)';
        setStatusMsg(`Detected ${res.roundNumber ? `R${res.roundNumber}` : 'Round'} — ${label}`);
        pushLiveRound(res.won, res.roundNumber ?? undefined);
      } catch {
        setStatusMsg('Could not scan round screenshot — tap +W / +L.');
      } finally {
        setScanning(false);
        e.target.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      userWon: userSetScore > oppSetScore,
      userScore: userSetScore,
      oppScore: oppSetScore,
      games: games.length > 0 ? games : undefined,
      source: usedOcr ? 'ranked-ocr' : 'manual',
      note: note.trim() || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              {match.roundName} &bull; Best of {bestOf} (First to {targetGames} Games)
            </div>
            <h2 className="text-base font-black text-white flex items-center gap-1.5">
              <span>{userPlayer.flag}</span> {userPlayer.tag}
              <span className="text-slate-500 font-normal px-1">vs</span>
              <span>{opponent.flag}</span> {opponent.tag}
            </h2>
            {headToHead && (
              <p className="text-[11px] text-slate-400">
                H2H: <span className="text-emerald-400 font-bold">{headToHead.wins}W</span> –{' '}
                <span className="text-rose-400 font-bold">{headToHead.losses}L</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-5 space-y-4">
          {/* Live BO3/BO5 Set + Current Game 3v3 Tracker */}
          <div className="bg-slate-950 border border-emerald-500/30 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase text-emerald-400">
                  Set Score (BO{bestOf})
                </div>
                <div className="font-mono text-2xl font-black text-white leading-tight">
                  {liveUserGames} – {liveOppGames}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase text-amber-400">
                  Game {games.length + 1} KOs (3 = +1 Game)
                </div>
                <div className="font-mono text-xl font-black text-amber-300 leading-tight">
                  {curUserKOs} – {curOppKOs}
                </div>
              </div>
            </div>

            {games.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {games.map((g) => {
                  const uWon = g.winnerId === userPlayer.id;
                  const uKOs = userIsP1 ? g.p1KOs : g.p2KOs;
                  const oKOs = userIsP1 ? g.p2KOs : g.p1KOs;
                  return (
                    <span
                      key={g.gameNumber}
                      className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                        uWon
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      }`}
                    >
                      G{g.gameNumber}: {uKOs}–{oKOs}
                    </span>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => pushLiveRound(true)}
                className="py-2 rounded-xl bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/50 text-amber-200 text-xs font-black cursor-pointer"
              >
                + KO Win (橙/胜)
              </button>
              <button
                type="button"
                onClick={() => pushLiveRound(false)}
                className="py-2 rounded-xl bg-slate-700/40 hover:bg-slate-700/60 border border-slate-500/50 text-slate-200 text-xs font-black cursor-pointer"
              >
                + KO Loss (灰/败)
              </button>
              <button
                type="button"
                disabled={currentRounds.length === 0 && games.length === 0}
                onClick={() => {
                  if (currentRounds.length > 0) {
                    setCurrentRounds((prev) => prev.slice(0, -1));
                  } else if (games.length > 0) {
                    setGames((prev) => prev.slice(0, -1));
                  }
                }}
                className="py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-400 text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                Undo
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                ref={roundFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleRoundFile}
                className="hidden"
              />
              <button
                type="button"
                disabled={scanning}
                onClick={() => roundFileInputRef.current?.click()}
                className="py-2 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200 font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                Scan Round (第X局)
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleEndMatchScreenshot}
                className="hidden"
              />
              <button
                type="button"
                disabled={scanning}
                onClick={() => fileInputRef.current?.click()}
                className="py-2 px-2 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-[11px] text-cyan-200 font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                Scan Game (对战详情)
              </button>
            </div>

            {previewUrl && (
              <img
                src={previewUrl}
                alt="Match screenshot"
                className="w-full max-h-32 object-contain rounded-lg bg-black border border-slate-800"
              />
            )}

            {statusMsg && (
              <p className="text-xs font-semibold text-amber-300">{statusMsg}</p>
            )}
          </div>

          {/* Direct Final Set Score Override */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Or Report Final BO{bestOf} Set Score
            </div>
            <div className={`grid gap-2 ${bestOf === 5 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {setPresets.map((p) => {
                const active = userSetScore === p.u && oppSetScore === p.o;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setUserSetScore(p.u);
                      setOppSetScore(p.o);
                    }}
                    className={`py-2.5 rounded-xl border text-xs font-black transition cursor-pointer ${
                      active
                        ? p.win
                          ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200'
                          : 'bg-rose-600/30 border-rose-400 text-rose-200'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note"
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          />

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Save BO{bestOf} Set ({userSetScore}–{oppSetScore}) &amp; Update Bracket
          </button>
        </form>
      </div>
    </div>
  );
}
