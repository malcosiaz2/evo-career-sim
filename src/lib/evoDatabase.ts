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

/**
 * Picks 15 realistic opponents for the given tournament stage:
 * - Stage 1 (R1 Pool, 2,415 players): mostly R1/R2 entrants + 1–2 seeded favorites
 * - Stage 2 (R2 Pool, Top 512): R2/R3 entrants + 2 top contenders
 * - Stage 3 (R3 Pool, Top 96): mostly R3 + Top 24 stars
 * - Stage 4 (Top 16 Finals Arena): Top 24 real EVO 2026 finalists!
 */
export function pickOpponentsForStage(
  allEvoPlayers: ProPlayer[],
  stage: 1 | 2 | 3 | 4
): { opponents: ProPlayer[]; poolLabel: string } {
  const pickRandom = (arr: ProPlayer[], count: number): ProPlayer[] => {
    const copy = [...arr];
    const out: ProPlayer[] = [];
    for (let i = 0; i < count && copy.length > 0; i++) {
      const idx = Math.floor(Math.random() * copy.length);
      out.push(copy.splice(idx, 1)[0]);
    }
    return out;
  };

  const s4 = allEvoPlayers.filter((p) => p.rating >= 91);
  const s3 = allEvoPlayers.filter((p) => p.rating >= 83 && p.rating < 91);
  const s2 = allEvoPlayers.filter((p) => p.rating >= 73 && p.rating < 83);
  const s1 = allEvoPlayers.filter((p) => p.rating < 73);

  const chosen = new Map<string, ProPlayer>();
  const addAll = (list: ProPlayer[]) => {
    for (const p of list) {
      if (chosen.size < 15 && !chosen.has(p.id)) chosen.set(p.id, p);
    }
  };

  if (stage === 1) {
    const r1Pools = ['A113', 'A120', 'B114', 'B131', 'C118', 'D112', 'E124', 'F119'];
    const poolLabel = `R1 Pool ${r1Pools[Math.floor(Math.random() * r1Pools.length)]}`;
    addAll(pickRandom(s2, 2));
    addAll(pickRandom(s3, 1));
    addAll(pickRandom(s1, 15));
    addAll(pickRandom(allEvoPlayers, 15));
    return { opponents: Array.from(chosen.values()).slice(0, 15), poolLabel };
  }

  if (stage === 2) {
    const r2Pools = ['G210', 'G212', 'H213', 'H230', 'I210', 'I234', 'J213', 'J251'];
    const poolLabel = `R2 Pool ${r2Pools[Math.floor(Math.random() * r2Pools.length)]}`;
    addAll(pickRandom(s4, 1));
    addAll(pickRandom(s3, 4));
    addAll(pickRandom(s2, 15));
    addAll(pickRandom(allEvoPlayers, 15));
    return { opponents: Array.from(chosen.values()).slice(0, 15), poolLabel };
  }

  if (stage === 3) {
    const r3Pools = ['L210', 'L234', 'M212', 'M252'];
    const poolLabel = `R3 Pool ${r3Pools[Math.floor(Math.random() * r3Pools.length)]}`;
    addAll(pickRandom(s4, 4));
    addAll(pickRandom(s3, 15));
    addAll(pickRandom(allEvoPlayers, 15));
    return { opponents: Array.from(chosen.values()).slice(0, 15), poolLabel };
  }

  // Stage 4: Top 16 Finals Bracket (Arena Stage)
  addAll(pickRandom(s4, 15));
  addAll(pickRandom(s3, 15));
  addAll(pickRandom(allEvoPlayers, 15));
  return { opponents: Array.from(chosen.values()).slice(0, 15), poolLabel: 'Top 16 Finals' };
}
