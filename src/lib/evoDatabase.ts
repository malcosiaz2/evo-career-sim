import { HIDDEN_ONES_CHARACTERS } from '@/data/hiddenOnesData';
import { ProPlayer } from '@/types/fgc';

export interface RawEvoPlayer {
  id: string;
  t: string; // tag
  c: string; // 2-letter country code
  p: string; // real Round 1 pool code
  r: number; // rating (46..99)
  s: number; // real stage reached (1=R1, 2=R2, 3=R3, 4=Top 24)
  w: number; // R1 wins
  l: number; // R1 losses
}

let cachedPlayers: ProPlayer[] | null = null;
let cachedRaw: RawEvoPlayer[] | null = null;

export function countryCodeToFlag(code: string): string {
  const clean = (code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return '🌐';
  const A = 0x1f1e6;
  return String.fromCodePoint(
    A + clean.charCodeAt(0) - 65,
    A + clean.charCodeAt(1) - 65
  );
}

function deterministicTeamChars(seedStr: string): [string, string, string] {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  const len = HIDDEN_ONES_CHARACTERS.length;
  const i1 = hash % len;
  const i2 = (hash >> 4) % len;
  const i3 = (hash >> 8) % len;
  const c1 = HIDDEN_ONES_CHARACTERS[i1].en;
  const c2 = HIDDEN_ONES_CHARACTERS[i2 === i1 ? (i2 + 1) % len : i2].en;
  const c3 =
    HIDDEN_ONES_CHARACTERS[
      i3 === i1 || i3 === i2 ? (i3 + 2) % len : i3
    ].en;
  return [c1, c2, c3];
}

export function rawToProPlayer(raw: RawEvoPlayer): ProPlayer {
  const pts =
    raw.s === 4
      ? 1400 + (raw.r - 90) * 180
      : raw.s === 3
      ? 700 + (raw.r - 82) * 80
      : raw.s === 2
      ? 220 + (raw.r - 72) * 40
      : Math.max(0, raw.w * 15);

  return {
    id: `evo26-${raw.id}`,
    tag: raw.t,
    country: raw.c ? raw.c.toUpperCase() : 'INT',
    flag: countryCodeToFlag(raw.c),
    team: `Pool ${raw.p}`,
    teamChars: deterministicTeamChars(raw.t + raw.id),
    rating: raw.r,
    points: Math.round(pts),
    liquipediaNote: `EVO 2026 Round 1 Pool ${raw.p} (${raw.w}W–${raw.l}L)`,
    evoHistory:
      raw.s === 4
        ? 'EVO 2026 Top 24 Finalist'
        : raw.s === 3
        ? 'EVO 2026 Round 3 Pool (Top 96)'
        : raw.s === 2
        ? 'EVO 2026 Round 2 Pool (Top 512)'
        : `EVO 2026 Round 1 Pool ${raw.p}`,
  };
}

export async function loadEvo2026Players(): Promise<ProPlayer[]> {
  if (cachedPlayers) return cachedPlayers;
  const res = await fetch('/data/evo2026_players.json');
  if (!res.ok) throw new Error('Failed to load EVO 2026 players dataset');
  const raw = (await res.json()) as RawEvoPlayer[];
  cachedRaw = raw;
  cachedPlayers = raw.map(rawToProPlayer);
  return cachedPlayers;
}

export function getCachedEvoRaw(): RawEvoPlayer[] {
  return cachedRaw || [];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Picks 15 randomized opponents for the given tournament stage:
 * - Stage 1 (R1 Pool, 2,416 players): fresh random draw from ALL 2,415 real entrants
 *   so every new career gives you a different pool & Round 1 opponent!
 * - Stage 2 (R2 Pool, Top 512): randomized mix of R2/R3 survivors + 1 top seed
 * - Stage 3 (R3 Pool, Top 96): randomized mix of R3 + Top 24 stars
 * - Stage 4 (Top 16 Finals Arena): randomized Top 24 real EVO 2026 finalists!
 */
export function pickOpponentsForStage(
  allEvoPlayers: ProPlayer[],
  stage: 1 | 2 | 3 | 4
): { opponents: ProPlayer[]; poolLabel: string } {
  const s4 = shuffle(allEvoPlayers.filter((p) => p.rating >= 91));
  const s3 = shuffle(allEvoPlayers.filter((p) => p.rating >= 83 && p.rating < 91));
  const s2 = shuffle(allEvoPlayers.filter((p) => p.rating >= 73 && p.rating < 83));
  const s1 = shuffle(allEvoPlayers.filter((p) => p.rating < 73));
  const everyone = shuffle(allEvoPlayers);

  const chosen = new Map<string, ProPlayer>();
  const addAll = (list: ProPlayer[], limit = 15) => {
    let added = 0;
    for (const p of list) {
      if (chosen.size >= 15 || added >= limit) break;
      if (!chosen.has(p.id)) {
        chosen.set(p.id, p);
        added++;
      }
    }
  };

  if (stage === 1) {
    // Pick a real random Round 1 Pool name from the dataset when available
    const realPools = Array.from(
      new Set(allEvoPlayers.map((p) => p.team).filter((t) => t.startsWith('Pool ')))
    );
    const poolLabel =
      realPools.length > 0
        ? `R1 ${realPools[Math.floor(Math.random() * realPools.length)]}`
        : `R1 Pool A${101 + Math.floor(Math.random() * 128)}`;

    // Open-bracket EVO draw: mix of R1/R2/R3/maybe 1 top seed, completely shuffled
    addAll(s2, 2);
    if (Math.random() < 0.35) addAll(s3, 1);
    addAll(s1, 15);
    addAll(everyone, 15);
    return {
      opponents: shuffle(Array.from(chosen.values()).slice(0, 15)),
      poolLabel,
    };
  }

  if (stage === 2) {
    const r2Pools = ['G210', 'G212', 'H213', 'H230', 'I210', 'I234', 'J213', 'J251', 'G234', 'G252', 'H251', 'H254', 'I212', 'I252', 'J230', 'J254'];
    const poolLabel = `R2 Pool ${r2Pools[Math.floor(Math.random() * r2Pools.length)]}`;
    addAll(s4, 1);
    addAll(s3, 4);
    addAll(s2, 15);
    addAll(everyone, 15);
    return {
      opponents: shuffle(Array.from(chosen.values()).slice(0, 15)),
      poolLabel,
    };
  }

  if (stage === 3) {
    const r3Pools = ['L210', 'L234', 'M212', 'M252'];
    const poolLabel = `R3 Pool ${r3Pools[Math.floor(Math.random() * r3Pools.length)]}`;
    addAll(s4, 4);
    addAll(s3, 15);
    addAll(everyone, 15);
    return {
      opponents: shuffle(Array.from(chosen.values()).slice(0, 15)),
      poolLabel,
    };
  }

  // Stage 4: Top 16 Finals Bracket (Arena Stage)
  addAll(s4, 15);
  addAll(s3, 15);
  addAll(everyone, 15);
  return {
    opponents: shuffle(Array.from(chosen.values()).slice(0, 15)),
    poolLabel: 'Top 16 Finals',
  };
}
