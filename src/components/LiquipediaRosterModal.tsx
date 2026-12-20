'use client';

import React, { useState } from 'react';
import { Archetype, GameTitle, ProPlayer } from '@/types/fgc';
import { GAME_META } from '@/data/liquipediaPlayers';
import { getPlayerOverall } from '@/lib/bracketEngine';
import { ExternalLink, Plus, Search, X } from 'lucide-react';

interface LiquipediaSearchResult {
  title: string;
  description: string;
  url: string;
}

interface LiquipediaRosterModalProps {
  game: GameTitle;
  pros: ProPlayer[];
  onImportPlayer: (player: ProPlayer) => void;
  onClose: () => void;
}

export default function LiquipediaRosterModal({
  game,
  pros,
  onImportPlayer,
  onClose,
}: LiquipediaRosterModalProps) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<LiquipediaSearchResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [importedMsg, setImportedMsg] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(`/api/liquipedia?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json();
      setResults(data.results || []);
      if (data.error) setError(data.error);
    } catch {
      setError('Failed to search Liquipedia.');
    } finally {
      setSearching(false);
    }
  };

  const handleImport = (item: LiquipediaSearchResult) => {
    const cleanTag = item.title.replace(/\s*\(.*?\)\s*/g, '').trim();
    const chars = GAME_META[game].characters;
    const archetypes: Archetype[] = ['Footsies', 'Rushdown', 'Mixup', 'Zoner', 'Grappler'];
    const randomArch = archetypes[Math.floor(Math.random() * archetypes.length)];
    const randomChar = chars[Math.floor(Math.random() * chars.length)];
    const base = 88 + Math.floor(Math.random() * 8);

    const imported: ProPlayer = {
      id: `liq-${cleanTag.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now()}`,
      tag: cleanTag,
      country: 'International',
      flag: '🌐',
      team: 'Liquipedia Import',
      game,
      mains: [randomChar],
      archetype: randomArch,
      seedRating: base,
      stats: {
        neutral: base,
        execution: base - 1,
        defense: base - 1,
        clutch: base + 1,
        adaptation: base,
      },
      liquipediaNote: item.description || 'Imported from Liquipedia Fighters Wiki',
      evoHistory: 'Liquipedia Verified Competitor',
    };

    onImportPlayer(imported);
    setImportedMsg(`Imported ${cleanTag} into your ${GAME_META[game].shortName} pro pool!`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div>
            <h2 className="text-lg font-black text-white">
              Liquipedia {GAME_META[game].name} Pro Pool
            </h2>
            <p className="text-xs text-slate-400">
              Real EVO competitors from Liquipedia + live wiki search &amp; import
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* Live Liquipedia Search */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 mb-2">
              Search &amp; Import from Liquipedia Fighters Wiki
            </h3>
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search a pro player (e.g. Daigo, Justin Wong, SonicFox, Infiltration)..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-4 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
              >
                {searching ? 'Searching...' : 'Search'}
              </button>
            </form>

            {error && <p className="text-xs text-amber-400 mt-2">{error}</p>}
            {importedMsg && <p className="text-xs text-emerald-400 mt-2">{importedMsg}</p>}

            {results.length > 0 && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {results.map((r) => (
                  <div
                    key={r.url}
                    className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg p-2.5"
                  >
                    <div className="min-w-0">
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-bold text-white hover:text-cyan-400 flex items-center gap-1 truncate"
                      >
                        {r.title}
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                      <p className="text-[11px] text-slate-400 truncate">{r.description}</p>
                    </div>
                    <button
                      onClick={() => handleImport(r)}
                      className="shrink-0 px-2.5 py-1.5 rounded bg-emerald-600/20 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Current Roster Grid */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Active Bracket Competitors ({pros.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pros.map((p) => (
                <div
                  key={p.id}
                  className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-base">{p.flag}</span>
                      <span className="font-bold text-white truncate">{p.tag}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {p.team}
                      </span>
                    </div>
                    <p className="text-xs text-amber-400/90 mt-1">
                      {p.mains.join(' / ')} &bull; {p.archetype}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {p.liquipediaNote}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-black text-white font-mono">
                      {getPlayerOverall(p)}
                    </div>
                    <div className="text-[10px] uppercase text-slate-500">OVR</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
