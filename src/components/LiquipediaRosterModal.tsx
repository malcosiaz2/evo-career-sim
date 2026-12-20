'use client';

import React, { useState } from 'react';
import {
  HIDDEN_ONES_CHARACTERS,
  formatCharLabel,
} from '@/data/hiddenOnesData';
import { ProPlayer } from '@/types/fgc';
import { ExternalLink, Plus, Search, X } from 'lucide-react';

interface LiquipediaSearchResult {
  title: string;
  description: string;
  url: string;
}

interface LiquipediaRosterModalProps {
  pros: ProPlayer[];
  onImportPlayer: (player: ProPlayer) => void;
  onClose: () => void;
}

export default function LiquipediaRosterModal({
  pros,
  onImportPlayer,
  onClose,
}: LiquipediaRosterModalProps) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<LiquipediaSearchResult[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/liquipedia?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json();
      setResults(data.results || []);
      if (data.error) setMsg(data.error);
    } catch {
      setMsg('Could not reach Liquipedia right now.');
    } finally {
      setSearching(false);
    }
  };

  const handleImport = (item: LiquipediaSearchResult) => {
    const cleanTag = item.title.replace(/\s*\(.*?\)\s*/g, '').trim();
    const pick = () =>
      HIDDEN_ONES_CHARACTERS[Math.floor(Math.random() * HIDDEN_ONES_CHARACTERS.length)].en;

    const imported: ProPlayer = {
      id: `liq-${cleanTag.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now()}`,
      tag: cleanTag,
      country: 'International',
      flag: '🌐',
      team: 'Liquipedia Import',
      teamChars: [pick(), pick(), pick()],
      rating: 89 + Math.floor(Math.random() * 6),
      points: 1100 + Math.floor(Math.random() * 600),
      liquipediaNote: item.description || 'Imported from Liquipedia Fighters Wiki',
      evoHistory: 'Liquipedia Competitor',
    };

    onImportPlayer(imported);
    setMsg(`Added ${cleanTag} to your Hidden Ones pro pool!`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/70">
          <div>
            <h2 className="text-base font-black text-white">Liquipedia Pro Pool</h2>
            <p className="text-xs text-slate-400">
              Search &amp; add extra FGC players into The Hidden Ones tournaments
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Liquipedia (e.g. Daigo, Fuudo, Rangchu)..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {searching ? '...' : 'Search'}
            </button>
          </form>

          {msg && <p className="text-xs text-emerald-400">{msg}</p>}

          {results.length > 0 && (
            <div className="space-y-2">
              {results.map((r) => (
                <div
                  key={r.url}
                  className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl p-2.5"
                >
                  <div className="min-w-0">
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold text-white hover:text-cyan-400 flex items-center gap-1 truncate"
                    >
                      {r.title}
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <p className="text-[11px] text-slate-400 truncate">{r.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleImport(r)}
                    className="shrink-0 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active Pros ({pros.length})
            </h3>
            {pros.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <span>{p.flag}</span>
                    <span>{p.tag}</span>
                    <span className="text-[10px] text-slate-400 font-normal">{p.team}</span>
                  </div>
                  <p className="text-[10px] text-amber-400/90 truncate mt-0.5">
                    {p.teamChars.map((c) => formatCharLabel(c).split(' · ')[0]).join(' / ')}
                  </p>
                </div>
                <span className="font-mono font-bold text-cyan-400 shrink-0 ml-2">
                  {p.points} pts
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
