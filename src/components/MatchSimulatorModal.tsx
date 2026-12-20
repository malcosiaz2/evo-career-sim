'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BracketMatch,
  GameTitle,
  ProPlayer,
  TacticalStance,
} from '@/types/fgc';
import { getPlayerOverall, simulateGameRound } from '@/lib/bracketEngine';
import {
  Camera,
  CheckCircle2,
  Flame,
  ImagePlus,
  Monitor,
  Play,
  ScanText,
  Shield,
  Sparkles,
  Square,
  Swords,
  Upload,
  Zap,
} from 'lucide-react';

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

function parseOcrMatchResult(
  rawText: string,
  targetWins: number
): { userScore: number; oppScore: number; summary: string } | null {
  const text = rawText.toUpperCase();

  // Look for explicit score patterns like 2-1, 2:1, 3-2, etc.
  const scoreMatch = text.match(/([0-3])\s*[-:\/]\s*([0-3])/);
  const hasWin = /\b(VICTORY|WIN|WINNER|YOU WIN|VICTOR|K\.?O\.?)\b/.test(text) || /胜利|胜/.test(rawText);
  const hasLoss = /\b(DEFEAT|LOSE|LOSER|YOU LOSE|FAILED)\b/.test(text) || /失败|败/.test(rawText);

  if (scoreMatch) {
    const a = Number(scoreMatch[1]);
    const b = Number(scoreMatch[2]);
    if (a <= targetWins && b <= targetWins && a !== b) {
      if (hasLoss && a > b) {
        return { userScore: b, oppScore: a, summary: `Detected Defeat (${b}-${a})` };
      }
      if (hasWin && b > a) {
        return { userScore: b, oppScore: a, summary: `Detected Victory (${b}-${a})` };
      }
      return {
        userScore: a,
        oppScore: b,
        summary: `Detected score ${a}-${b}`,
      };
    }
  }

  if (hasWin && !hasLoss) {
    return {
      userScore: targetWins,
      oppScore: 0,
      summary: `Detected VICTORY (${targetWins}-0)`,
    };
  }

  if (hasLoss && !hasWin) {
    return {
      userScore: 0,
      oppScore: targetWins,
      summary: `Detected DEFEAT (0-${targetWins})`,
    };
  }

  return null;
}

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
  const userPlayer = userIsP1 ? p1 : p2;
  const oppPlayer = userIsP1 ? p2 : p1;

  const [mode, setMode] = useState<'import' | 'sim'>('import');

  // Ranked Import & Capture state
  const [selectedUserScore, setSelectedUserScore] = useState<number>(targetWins);
  const [selectedOppScore, setSelectedOppScore] = useState<number>(0);
  const [rankedNote, setRankedNote] = useState('');

  // Live Screen / Window Capture + OCR state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [autoWatch, setAutoWatch] = useState(false);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const canScreenCapture =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && 'getDisplayMedia' in navigator.mediaDevices);

  // AI Sim state
  const [p1Score, setP1Score] = useState(0);
  const [p2Score, setP2Score] = useState(0);
  const [stance, setStance] = useState<TacticalStance>('balanced');
  const [adaptStack, setAdaptStack] = useState(0);
  const [log, setLog] = useState<string[]>([
    `${match.roundName} (FT${targetWins}) — ${p1.tag} vs ${p2.tag} on main stage!`,
  ]);

  const isSimFinished = p1Score >= targetWins || p2Score >= targetWins;
  const simWinnerId = p1Score >= targetWins ? p1.id : p2Score >= targetWins ? p2.id : null;

  const stopStream = useCallback(() => {
    setAutoWatch(false);
    setIsStreaming(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, [stopStream]);

  const runOcrOnImage = useCallback(
    async (imageDataUrl: string) => {
      setIsScanning(true);
      setOcrStatus('Scanning captured match frame...');
      try {
        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker('eng');
        const {
          data: { text },
        } = await worker.recognize(imageDataUrl);
        await worker.terminate();

        const parsed = parseOcrMatchResult(text, targetWins);
        if (parsed) {
          setSelectedUserScore(parsed.userScore);
          setSelectedOppScore(parsed.oppScore);
          setOcrStatus(`${parsed.summary} — Score auto-filled!`);
          if (!rankedNote) {
            setRankedNote(`Auto-captured from match (${parsed.summary})`);
          }
          setAutoWatch(false);
        } else {
          setOcrStatus(
            'Frame captured! Could not auto-read score text — confirm your score below.'
          );
        }
      } catch {
        setOcrStatus('OCR scan failed on this frame — please select score manually.');
      } finally {
        setIsScanning(false);
      }
    },
    [rankedNote, targetWins]
  );

  const startScreenCapture = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      streamRef.current = stream;
      setIsStreaming(true);
      setOcrStatus('Game window connected! Play your ranked match, then click Snap & Detect.');

      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopStream();
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setOcrStatus('Screen capture cancelled or not permitted.');
    }
  };

  const snapFrameAndDetect = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || isScanning) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    setCapturedPreview(dataUrl);
    await runOcrOnImage(dataUrl);
  }, [isScanning, runOcrOnImage]);

  // Auto-watch interval when connected to game window
  useEffect(() => {
    if (!autoWatch || !isStreaming) return;
    const timer = setInterval(() => {
      snapFrameAndDetect();
    }, 4500);
    return () => clearInterval(timer);
  }, [autoWatch, isStreaming, snapFrameAndDetect]);

  // Support Ctrl+V paste of screenshot anywhere in the modal
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (mode !== 'import') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (!file) continue;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              setCapturedPreview(reader.result);
              runOcrOnImage(reader.result);
            }
          };
          reader.readAsDataURL(file);
          break;
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [mode, runOcrOnImage]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedPreview(reader.result);
        runOcrOnImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const scorePresets =
    targetWins === 2
      ? [
          { label: 'You Won 2 - 0', u: 2, o: 0, win: true },
          { label: 'You Won 2 - 1', u: 2, o: 1, win: true },
          { label: 'You Lost 1 - 2', u: 1, o: 2, win: false },
          { label: 'You Lost 0 - 2', u: 0, o: 2, win: false },
        ]
      : [
          { label: 'You Won 3 - 0', u: 3, o: 0, win: true },
          { label: 'You Won 3 - 1', u: 3, o: 1, win: true },
          { label: 'You Won 3 - 2', u: 3, o: 2, win: true },
          { label: 'You Lost 2 - 3', u: 2, o: 3, win: false },
          { label: 'You Lost 1 - 3', u: 1, o: 3, win: false },
          { label: 'You Lost 0 - 3', u: 0, o: 3, win: false },
        ];

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    stopStream();
    const userWon = selectedUserScore > selectedOppScore;
    const winnerId = userWon ? userPlayer.id : oppPlayer.id;
    const finalP1Score = userIsP1 ? selectedUserScore : selectedOppScore;
    const finalP2Score = userIsP1 ? selectedOppScore : selectedUserScore;

    const importLog = [
      `Imported Ranked Match Result (${match.roundName}): ${userPlayer.tag} ${selectedUserScore} - ${selectedOppScore} ${oppPlayer.tag}`,
      rankedNote.trim()
        ? `Match Note: ${rankedNote.trim()}`
        : `Bracket automatically updated for all remaining competitors.`,
    ];

    onComplete(winnerId, finalP1Score, finalP2Score, importLog);
  };

  const playOneGame = () => {
    if (isSimFinished) return;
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
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Top Broadcast Bar */}
        <div className="bg-gradient-to-r from-rose-900/50 via-slate-900 to-cyan-900/50 border-b border-slate-800 px-6 py-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
              {match.roundName} &bull; First to {targetWins}
            </span>
            <h2 className="text-lg font-black text-white">Live Match Capture &amp; Result Import</h2>
          </div>
          {headToHead && (
            <div className="text-xs px-3 py-1 rounded-full bg-slate-950 border border-slate-800 text-slate-300">
              Career H2H: <span className="text-emerald-400 font-bold">{headToHead.wins}W</span> -{' '}
              <span className="text-rose-400 font-bold">{headToHead.losses}L</span>
            </div>
          )}
        </div>

        {/* Scoreboard Header */}
        <div className="p-5 grid grid-cols-11 items-center gap-2 bg-slate-950/60 border-b border-slate-800">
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
            <span className="text-4xl font-black font-mono text-white">
              {mode === 'import' ? (userIsP1 ? selectedUserScore : selectedOppScore) : p1Score}
            </span>
            <span className="text-slate-600 font-bold text-xl">-</span>
            <span className="text-4xl font-black font-mono text-white">
              {mode === 'import' ? (userIsP1 ? selectedOppScore : selectedUserScore) : p2Score}
            </span>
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

        {/* Mode Switcher */}
        <div className="px-6 pt-4 flex gap-2 border-b border-slate-800 bg-slate-900">
          <button
            type="button"
            onClick={() => setMode('import')}
            className={`px-4 py-2 text-xs font-bold rounded-t-lg border-b-2 flex items-center gap-1.5 cursor-pointer ${
              mode === 'import'
                ? 'border-amber-400 text-amber-300 bg-slate-950/60'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Capture / Import Ranked Match
          </button>
          <button
            type="button"
            onClick={() => setMode('sim')}
            className={`px-4 py-2 text-xs font-bold rounded-t-lg border-b-2 flex items-center gap-1.5 cursor-pointer ${
              mode === 'sim'
                ? 'border-rose-500 text-rose-300 bg-slate-950/60'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            Simulate Match (AI)
          </button>
        </div>

        {mode === 'import' ? (
          <form onSubmit={handleImportSubmit} className="p-6 space-y-5 bg-slate-950/40">
            {/* Live Game Capture / Screenshot OCR Box */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                    <ImagePlus className="w-4 h-4" />
                    Mobile Screenshot / Match Capture
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {canScreenCapture
                      ? 'Upload a mobile screenshot, paste (Ctrl+V), or connect your game window to auto-detect the result.'
                      : 'Take a screenshot of your Ranked Match result on your phone and upload it below — OCR will auto-detect the score.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canScreenCapture && (!isStreaming ? (
                    <button
                      type="button"
                      onClick={startScreenCapture}
                      className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Monitor className="w-3.5 h-3.5" />
                      Connect Game Window
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={snapFrameAndDetect}
                        disabled={isScanning}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {isScanning ? 'Scanning...' : 'Snap & Detect'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAutoWatch((v) => !v)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
                          autoWatch
                            ? 'bg-emerald-600/25 border-emerald-500 text-emerald-300'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        <ScanText className="w-3.5 h-3.5" />
                        {autoWatch ? 'Auto-Watch ON' : 'Auto-Watch'}
                      </button>
                      <button
                        type="button"
                        onClick={stopStream}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600/20 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Square className="w-3 h-3" />
                        Stop
                      </button>
                    </>
                  ))}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" />
                    Upload Match Screenshot
                  </button>
                </div>
              </div>

              {/* Live Video Preview */}
              <video
                ref={videoRef}
                muted
                playsInline
                className={`w-full max-h-44 object-contain rounded-lg bg-black border border-slate-800 ${
                  isStreaming ? 'block' : 'hidden'
                }`}
              />

              {/* Captured Screenshot Preview */}
              {!isStreaming && capturedPreview && (
                <img
                  src={capturedPreview}
                  alt="Captured ranked match"
                  className="w-full max-h-40 object-contain rounded-lg bg-black border border-slate-800"
                />
              )}

              {ocrStatus && (
                <p className="text-xs text-amber-300 font-medium">{ocrStatus}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                Ranked Set Score (FT{targetWins})
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {scorePresets.map((preset) => {
                  const active =
                    selectedUserScore === preset.u && selectedOppScore === preset.o;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setSelectedUserScore(preset.u);
                        setSelectedOppScore(preset.o);
                      }}
                      className={`py-3 px-3 rounded-xl border text-xs font-black transition cursor-pointer ${
                        active
                          ? preset.win
                            ? 'bg-emerald-600/25 border-emerald-500 text-emerald-300'
                            : 'bg-rose-600/25 border-rose-500 text-rose-300'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Ranked Match Note / Replay ID (Optional)
              </label>
              <input
                type="text"
                value={rankedNote}
                onChange={(e) => setRankedNote(e.target.value)}
                placeholder="e.g. Beat Zhang Chulan 2-1 in The Hidden Ones Ranked"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  stopStream();
                  onClose();
                }}
                className="px-4 py-2.5 rounded-lg border border-slate-700 text-slate-300 text-xs font-bold hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Import Result &amp; Auto-Update Bracket
              </button>
            </div>
          </form>
        ) : (
          <>
            {!isSimFinished && (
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

            <div className="p-6 bg-slate-950 max-h-52 overflow-y-auto space-y-2">
              {log.map((line, i) => (
                <div
                  key={i}
                  className={`text-xs leading-relaxed ${
                    line.startsWith('Game ') ? 'text-amber-300 font-bold pt-1' : 'text-slate-300'
                  }`}
                >
                  {line}
                </div>
              ))}
            </div>

            <div className="px-6 py-4 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
              {!isSimFinished ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      stopStream();
                      onClose();
                    }}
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
                      {simWinnerId === p1.id ? p1.tag : p2.tag}
                    </span>{' '}
                    ({p1Score} - {p2Score})
                  </div>
                  <button
                    type="button"
                    onClick={() => simWinnerId && onComplete(simWinnerId, p1Score, p2Score, log)}
                    className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
                  >
                    Confirm &amp; Auto-Update Bracket &rarr;
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
