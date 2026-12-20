'use client';

import React, { useState } from 'react';
import {
  HIDDEN_ONES_CHARACTERS,
  REGIONS,
  formatCharLabel,
} from '@/data/hiddenOnesData';
import { ProPlayer } from '@/types/fgc';
import { Swords, X } from 'lucide-react';

interface PlayerSetupProps {
  initialPlayer?: ProPlayer;
  isModal?: boolean;
  onSave: (player: ProPlayer) => void;
  onClose?: () => void;
}

export default function PlayerSetup({
  initialPlayer,
  isModal = false,
  onSave,
  onClose,
}: PlayerSetupProps) {
  const defaultRegionIdx = initialPlayer
    ? Math.max(
        0,
        REGIONS.findIndex((r) => r.name === initialPlayer.country)
      )
    : 0; // Index 0 is Vietnam

  const [tag, setTag] = useState(initialPlayer?.tag || '');
  const [regionIdx, setRegionIdx] = useState(defaultRegionIdx);
  const [team, setTeam] = useState(initialPlayer?.team || 'Free Agent');
  const [char1, setChar1] = useState(
    initialPlayer?.teamChars[0] || HIDDEN_ONES_CHARACTERS[0].en
  ); // Feng Baobao
  const [char2, setChar2] = useState(
    initialPlayer?.teamChars[1] || HIDDEN_ONES_CHARACTERS[1].en
  ); // Xia He
  const [char3, setChar3] = useState(
    initialPlayer?.teamChars[2] || HIDDEN_ONES_CHARACTERS[2].en
  ); // Ling Jiu

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const region = REGIONS[regionIdx] || REGIONS[0];
    const cleanTag = tag.trim() || 'Player';
    const player: ProPlayer = {
      id: initialPlayer?.id || `user-${Date.now()}`,
      tag: cleanTag,
      country: region.name,
      flag: region.flag,
      team: team.trim() || 'Free Agent',
      teamChars: [char1, char2, char3],
      rating: initialPlayer?.rating || 85,
      points: initialPlayer?.points || 0,
      liquipediaNote: initialPlayer?.liquipediaNote || 'The Hidden Ones Competitor',
      evoHistory: initialPlayer?.evoHistory || 'Active Career',
      isUser: true,
    };
    onSave(player);
  };

  const formContent = (
    <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      <div className="bg-gradient-to-r from-emerald-900/40 via-slate-900 to-rose-900/30 border-b border-slate-800 px-6 py-5 flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 text-emerald-400 text-[11px] font-bold uppercase tracking-widest mb-1">
            <Swords className="w-3.5 h-3.5" />
            The Hidden Ones &bull; 3v3 Career
          </div>
          <h1 className="text-2xl font-black text-white">
            {initialPlayer ? 'Edit Player Profile' : 'Start Your Pro Career'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Play ranked in <strong>The Hidden Ones</strong>, report your result, and everyone else in the EVO bracket updates automatically.
          </p>
        </div>
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Player Tag
          </label>
          <input
            type="text"
            maxLength={20}
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            placeholder="e.g. Malcosiaz"
            required
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Region
            </label>
            <select
              value={regionIdx}
              onChange={(e) => setRegionIdx(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              {REGIONS.map((r, idx) => (
                <option key={r.code} value={idx}>
                  {r.flag} {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Team (Optional)
            </label>
            <input
              type="text"
              maxLength={20}
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              placeholder="Free Agent"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
            Your 3-Character Team (Order)
          </label>
          <div className="space-y-2">
            {[
              { label: '1st', val: char1, set: setChar1 },
              { label: '2nd', val: char2, set: setChar2 },
              { label: '3rd', val: char3, set: setChar3 },
            ].map((slot) => (
              <div key={slot.label} className="flex items-center gap-2">
                <span className="w-10 text-xs font-bold text-slate-400 uppercase shrink-0">
                  {slot.label}
                </span>
                <select
                  value={slot.val}
                  onChange={(e) => slot.set(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {HIDDEN_ONES_CHARACTERS.map((c) => (
                    <option key={c.en} value={c.en}>
                      {formatCharLabel(c.en)}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-black text-sm uppercase tracking-wider shadow-lg cursor-pointer transition"
        >
          {initialPlayer ? 'Save Profile' : 'Start Career →'}
        </button>
      </form>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
        {formContent}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090b10] text-slate-100 flex items-center justify-center p-4">
      {formContent}
    </div>
  );
}
