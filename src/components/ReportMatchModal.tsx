'use client';

import React, { useRef, useState } from 'react';
import { formatCharLabel } from '@/data/hiddenOnesData';
import {
  analyzeHiddenOnesScreenshot,
  analyzeRoundEndScreenshot,
  ParsedMatchScreenshot,
} from '@/lib/hiddenOnesOcr';
import { BracketMatch, ProPlayer, RoundDetail } from '@/types/fgc';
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
    rounds?: RoundDetail[];
    source: 'ranked-ocr' | 'manual';
    note?: string;
  }) => void;
  onClose: () => void;
}

const SCORE_PRESETS = [
  { label: 'Win 3 – 0', u: 3, o: 0, win: true },
  { label: 'Win 3 – 1', u: 3, o: 1, win: true },
  { label: 'Win 3 – 2', u: 3, o: 2, win: true },
  { label: 'Loss 2 – 3', u: 2, o: 3, win: false },
  { label: 'Loss 1 – 3', u: 1, o: 3, win: false },
  { label: 'Loss 0 – 3', u: 0, o: 3, win: false },
];

export default function ReportMatchModal({
  match,
  userPlayer,
  opponent,
  headToHead,
  onSubmit,
  onClose,
}: ReportMatchModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const roundFileInputRef = useRef<HTMLInputElement | null>(null);
  const [userScore, setUserScore] = useState(3);
  const [oppScore, setOppScore] = useState(1);
  const [note, setNote] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedMatchScreenshot | null>(null);
  const [liveRounds, setLiveRounds] = useState<RoundDetail[]>([]);

  const liveWins = liveRounds.filter((r) => r.won).length;
  const liveLosses = liveRounds.filter((r) => !r.won).length;

  const pushLiveRound = (won: boolean, roundNum?: number) => {
    setLiveRounds((prev) => {
      const w = prev.filter((r) => r.won).length;
      const l = prev.filter((r) => !r.won).length;
      if (w >= 3 || l >= 3) return prev;
      const nextRound = roundNum ?? prev.length + 1;
      const myIdx = Math.min(2, l);
      const oppIdx = Math.min(2, w);
      const next: RoundDetail[] = [
        ...prev,
        {
          round: nextRound,
          myChar: userPlayer.teamChars[myIdx],
          oppChar: opponent.teamChars[oppIdx],
          won,
        },
      ];
      const nextW = next.filter((r) => r.won).length;
      const nextL = next.filter((r) => !r.won).length;
      setUserScore(nextW);
      setOppScore(nextL);
      if (nextW === 3 || nextL === 3) {
        onSubmit({
          userWon: nextW === 3,
          userScore: nextW,
          oppScore: nextL,
          rounds: next,
          source: 'ranked-ocr',
          note: note.trim() || `Live 3v3 tracker (${nextW}-${nextL})`,
        });
      }
      return next;
    });
  };

  const handleRoundFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      setPreviewUrl(dataUrl);
      setScanning(true);
      try {
        const res = await analyzeRoundEndScreenshot(dataUrl, (m) => setStatusMsg(m));
        const label = res.won ? 'WIN (orange / 胜)' : 'LOSS (gray / 败)';
        setStatusMsg(
          `Detected ${res.roundNumber ? `Round ${res.roundNumber}` : 'Round'} — ${label}`
        );
        pushLiveRound(res.won, res.roundNumber ?? undefined);
      } catch {
        setStatusMsg('Could not scan round screenshot — tap +W / +L below.');
      } finally {
        setScanning(false);
        e.target.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      setPreviewUrl(dataUrl);
      setScanning(true);
      setParsed(null);
      try {
        const result = await analyzeHiddenOnesScreenshot(dataUrl, (msg) =>
          setStatusMsg(msg)
        );
        if (result) {
          setParsed(result);
          setUserScore(result.userScore);
          setOppScore(result.oppScore);
          setStatusMsg(
            `Detected ${result.verdictLabel} (${result.userScore}–${result.oppScore})${
              result.confidence === 'high' ? ' ✓' : ' — please double-check'
            }`
          );
        } else {
          setStatusMsg(
            'Could not auto-read Chinese result text — please pick your score below.'
          );
        }
      } catch {
        setStatusMsg('Scan error — please pick your score below.');
      } finally {
        setScanning(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const userWon = userScore > oppScore;
    onSubmit({
      userWon,
      userScore,
      oppScore,
      rounds: parsed?.rounds,
      source: parsed ? 'ranked-ocr' : 'manual',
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
              {match.roundName} &bull; 3v3 Elimination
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

        <form onSubmit={handleConfirm} className="p-5 space-y-5">
          {/* Live Per-KO 3v3 Round Tracker */}
          <div className="bg-slate-950 border border-emerald-500/30 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-black uppercase tracking-wider text-emerald-400">
                Live Round Tracker (Auto-finishes at 3)
              </div>
              <div className="font-mono text-sm font-black text-white">
                {liveWins} – {liveLosses}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => pushLiveRound(true)}
                className="py-2 rounded-xl bg-amber-600/25 hover:bg-amber-600/40 border border-amber-500/50 text-amber-200 text-xs font-black cursor-pointer"
              >
                + Round Win (橙/胜)
              </button>
              <button
                type="button"
                onClick={() => pushLiveRound(false)}
                className="py-2 rounded-xl bg-slate-700/40 hover:bg-slate-700/60 border border-slate-500/50 text-slate-200 text-xs font-black cursor-pointer"
              >
                + Round Loss (灰/败)
              </button>
              <button
                type="button"
                disabled={liveRounds.length === 0}
                onClick={() => setLiveRounds((prev) => prev.slice(0, -1))}
                className="py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-400 text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                Undo
              </button>
            </div>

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
              className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 font-semibold cursor-pointer disabled:opacity-50"
            >
              Upload Single Round Screenshot (第X局 · 胜/败)
            </button>

            {liveRounds.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {liveRounds.map((r, i) => (
                  <span
                    key={i}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      r.won
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-slate-700/40 text-slate-300 border border-slate-600/40'
                    }`}
                  >
                    R{r.round} {r.won ? '胜' : '败'}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Screenshot Upload (Chinese OCR tuned for 对战详情) */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={scanning}
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3.5 px-4 rounded-xl bg-cyan-600/20 hover:bg-cyan-600/30 border border-dashed border-cyan-500/60 text-cyan-200 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-60"
            >
              {scanning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Scanning screenshot...
                </>
              ) : (
                <>
                  <ImagePlus className="w-4 h-4" />
                  Upload Match Screenshot (对战详情)
                </>
              )}
            </button>
            <p className="text-[11px] text-slate-400 text-center">
              Reads <strong>惜败 / 得胜 / 落败</strong> rounds &amp; Chinese character names directly from your phone screenshot.
            </p>

            {previewUrl && (
              <img
                src={previewUrl}
                alt="Match result screenshot"
                className="w-full max-h-40 object-contain rounded-lg bg-black border border-slate-800"
              />
            )}

            {statusMsg && (
              <p
                className={`text-xs font-semibold ${
                  parsed ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {statusMsg}
              </p>
            )}

            {/* Parsed 5-Round Breakdown */}
            {parsed && parsed.rounds.length > 0 && (
              <div className="border-t border-slate-800 pt-2.5 space-y-1">
                {parsed.rounds.map((r) => (
                  <div
                    key={r.round}
                    className="flex items-center justify-between text-[11px] bg-slate-900/80 px-2.5 py-1.5 rounded-lg"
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
                      R{r.round} {r.won ? '得胜' : '落败'}
                    </span>
                    <span className="text-slate-300 truncate max-w-[38%] text-right">
                      {formatCharLabel(r.oppChar)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 1-Tap Score Grid */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Final 3v3 Score
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SCORE_PRESETS.map((p) => {
                const active = userScore === p.u && oppScore === p.o;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setUserScore(p.u);
                      setOppScore(p.o);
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

          {/* Optional Note */}
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note (e.g. Opponent in-game name: 异人TEJYN770)"
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          />

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Save Result ({userScore}–{oppScore}) &amp; Update Bracket
          </button>
        </form>
      </div>
    </div>
  );
}
