import {
  Archetype,
  BracketMatch,
  GameTitle,
  ProPlayer,
  TacticalStance,
  TournamentEvent,
} from '@/types/fgc';

// Standard 16-seed bracket order: 1v16, 8v9, 5v12, 4v13, 3v14, 6v11, 7v10, 2v15
const SEED_PAIRINGS: [number, number][] = [
  [0, 15],
  [7, 8],
  [4, 11],
  [3, 12],
  [2, 13],
  [5, 10],
  [6, 9],
  [1, 14],
];

export function getPlayerOverall(player: ProPlayer): number {
  const { neutral, execution, defense, clutch, adaptation } = player.stats;
  return Math.round((neutral + execution + defense + clutch + adaptation) / 5);
}

export function generateDoubleElimBracket(
  pros: ProPlayer[],
  userPlayer: ProPlayer,
  userProPoints: number
): { matches: BracketMatch[]; seededPlayers: ProPlayer[] } {
  // Take top 15 pros by seedRating, sort descending
  const sortedPros = [...pros]
    .sort((a, b) => b.seedRating - a.seedRating)
    .slice(0, 15);

  // User's seedRating is derived from their overall + proPoints bonus
  const userOverall = getPlayerOverall(userPlayer);
  const userSeedScore = userOverall + Math.min(12, Math.floor(userProPoints / 120));
  const slottedUser: ProPlayer = {
    ...userPlayer,
    seedRating: userSeedScore,
    isUser: true,
  };

  // Combine and sort all 16 players by seedRating (user gets slotted naturally!)
  const seededPlayers = [...sortedPros, slottedUser].sort(
    (a, b) => b.seedRating - a.seedRating
  );

  // The Hidden Ones is 3v3 Character Elimination (first to defeat all 3 opponent characters)
  const earlyBestOf: 3 | 5 = userPlayer.game === 'THO' ? 5 : 3;

  const matches: BracketMatch[] = [];

  // 1. Winners Round 1 (Top 16) - 8 matches
  for (let i = 0; i < 8; i++) {
    const [s1, s2] = SEED_PAIRINGS[i];
    const nextWinIdx = Math.floor(i / 2) + 1;
    const nextLoseIdx = Math.floor(i / 2) + 1;
    matches.push({
      id: `W1-${i + 1}`,
      roundName: 'Winners Round 1',
      shortLabel: 'WR1',
      side: 'winners',
      roundIndex: 1,
      bestOf: earlyBestOf,
      p1Id: seededPlayers[s1].id,
      p2Id: seededPlayers[s2].id,
      p1Score: 0,
      p2Score: 0,
      winnerId: null,
      loserId: null,
      nextWinMatchId: `W2-${nextWinIdx}`,
      nextWinSlot: i % 2 === 0 ? 'p1' : 'p2',
      nextLoseMatchId: `L1-${nextLoseIdx}`,
      nextLoseSlot: i % 2 === 0 ? 'p1' : 'p2',
      status: 'ready',
    });
  }

  // 2. Winners Quarterfinals (Top 12 -> Top 8) - 4 matches
  const w2LoseTargets = ['L2-4', 'L2-3', 'L2-2', 'L2-1'];
  for (let i = 0; i < 4; i++) {
    const nextWinIdx = Math.floor(i / 2) + 1;
    matches.push({
      id: `W2-${i + 1}`,
      roundName: 'Winners Quarterfinals',
      shortLabel: 'WQF',
      side: 'winners',
      roundIndex: 2,
      bestOf: earlyBestOf,
      p1Id: null,
      p2Id: null,
      p1Score: 0,
      p2Score: 0,
      winnerId: null,
      loserId: null,
      nextWinMatchId: `W3-${nextWinIdx}`,
      nextWinSlot: i % 2 === 0 ? 'p1' : 'p2',
      nextLoseMatchId: w2LoseTargets[i],
      nextLoseSlot: 'p2',
      status: 'pending',
    });
  }

  // 3. Winners Semifinals (Top 8) - 2 matches (FT3 / bestOf 5)
  const w3LoseTargets = ['L4-2', 'L4-1'];
  for (let i = 0; i < 2; i++) {
    matches.push({
      id: `W3-${i + 1}`,
      roundName: 'Winners Semifinals',
      shortLabel: 'WSF',
      side: 'winners',
      roundIndex: 3,
      bestOf: 5,
      p1Id: null,
      p2Id: null,
      p1Score: 0,
      p2Score: 0,
      winnerId: null,
      loserId: null,
      nextWinMatchId: 'W4-1',
      nextWinSlot: i === 0 ? 'p1' : 'p2',
      nextLoseMatchId: w3LoseTargets[i],
      nextLoseSlot: 'p2',
      status: 'pending',
    });
  }

  // 4. Winners Finals - 1 match (FT3)
  matches.push({
    id: 'W4-1',
    roundName: 'Winners Finals',
    shortLabel: 'WF',
    side: 'winners',
    roundIndex: 4,
    bestOf: 5,
    p1Id: null,
    p2Id: null,
    p1Score: 0,
    p2Score: 0,
    winnerId: null,
    loserId: null,
    nextWinMatchId: 'GF-1',
    nextWinSlot: 'p1',
    nextLoseMatchId: 'L6-1',
    nextLoseSlot: 'p2',
    status: 'pending',
  });

  // 5. Losers Round 1 - 4 matches
  for (let i = 0; i < 4; i++) {
    matches.push({
      id: `L1-${i + 1}`,
      roundName: 'Losers Round 1',
      shortLabel: 'LR1',
      side: 'losers',
      roundIndex: 1,
      bestOf: earlyBestOf,
      p1Id: null,
      p2Id: null,
      p1Score: 0,
      p2Score: 0,
      winnerId: null,
      loserId: null,
      nextWinMatchId: `L2-${i + 1}`,
      nextWinSlot: 'p1',
      nextLoseMatchId: null,
      nextLoseSlot: null,
      status: 'pending',
    });
  }

  // 6. Losers Round 2 - 4 matches
  for (let i = 0; i < 4; i++) {
    const nextWinIdx = Math.floor(i / 2) + 1;
    matches.push({
      id: `L2-${i + 1}`,
      roundName: 'Losers Round 2',
      shortLabel: 'LR2',
      side: 'losers',
      roundIndex: 2,
      bestOf: earlyBestOf,
      p1Id: null,
      p2Id: null,
      p1Score: 0,
      p2Score: 0,
      winnerId: null,
      loserId: null,
      nextWinMatchId: `L3-${nextWinIdx}`,
      nextWinSlot: i % 2 === 0 ? 'p1' : 'p2',
      nextLoseMatchId: null,
      nextLoseSlot: null,
      status: 'pending',
    });
  }

  // 7. Losers Round 3 (Top 8 Qualifier) - 2 matches
  for (let i = 0; i < 2; i++) {
    matches.push({
      id: `L3-${i + 1}`,
      roundName: 'Losers Top 8 Qualifier',
      shortLabel: 'LR3',
      side: 'losers',
      roundIndex: 3,
      bestOf: earlyBestOf,
      p1Id: null,
      p2Id: null,
      p1Score: 0,
      p2Score: 0,
      winnerId: null,
      loserId: null,
      nextWinMatchId: `L4-${i + 1}`,
      nextWinSlot: 'p1',
      nextLoseMatchId: null,
      nextLoseSlot: null,
      status: 'pending',
    });
  }

  // 8. Losers Quarterfinals (Top 8) - 2 matches (FT3)
  for (let i = 0; i < 2; i++) {
    matches.push({
      id: `L4-${i + 1}`,
      roundName: 'Losers Quarterfinals',
      shortLabel: 'LQF',
      side: 'losers',
      roundIndex: 4,
      bestOf: 5,
      p1Id: null,
      p2Id: null,
      p1Score: 0,
      p2Score: 0,
      winnerId: null,
      loserId: null,
      nextWinMatchId: 'L5-1',
      nextWinSlot: i === 0 ? 'p1' : 'p2',
      nextLoseMatchId: null,
      nextLoseSlot: null,
      status: 'pending',
    });
  }

  // 9. Losers Semifinals - 1 match (FT3)
  matches.push({
    id: 'L5-1',
    roundName: 'Losers Semifinals',
    shortLabel: 'LSF',
    side: 'losers',
    roundIndex: 5,
    bestOf: 5,
    p1Id: null,
    p2Id: null,
    p1Score: 0,
    p2Score: 0,
    winnerId: null,
    loserId: null,
    nextWinMatchId: 'L6-1',
    nextWinSlot: 'p1',
    nextLoseMatchId: null,
    nextLoseSlot: null,
    status: 'pending',
  });

  // 10. Losers Finals - 1 match (FT3)
  matches.push({
    id: 'L6-1',
    roundName: 'Losers Finals',
    shortLabel: 'LF',
    side: 'losers',
    roundIndex: 6,
    bestOf: 5,
    p1Id: null,
    p2Id: null,
    p1Score: 0,
    p2Score: 0,
    winnerId: null,
    loserId: null,
    nextWinMatchId: 'GF-1',
    nextWinSlot: 'p2',
    nextLoseMatchId: null,
    nextLoseSlot: null,
    status: 'pending',
  });

  // 11. Grand Finals - 1 match (FT3)
  matches.push({
    id: 'GF-1',
    roundName: 'Grand Finals',
    shortLabel: 'GF',
    side: 'grand',
    roundIndex: 1,
    bestOf: 5,
    p1Id: null,
    p2Id: null,
    p1Score: 0,
    p2Score: 0,
    winnerId: null,
    loserId: null,
    nextWinMatchId: 'GF-2',
    nextWinSlot: 'p1',
    nextLoseMatchId: 'GF-2',
    nextLoseSlot: 'p2',
    status: 'pending',
  });

  // 12. Grand Finals Reset - 1 match (FT3, skipped if Winners side wins GF-1)
  matches.push({
    id: 'GF-2',
    roundName: 'Grand Finals Reset',
    shortLabel: 'GFR',
    side: 'grand',
    roundIndex: 2,
    bestOf: 5,
    p1Id: null,
    p2Id: null,
    p1Score: 0,
    p2Score: 0,
    winnerId: null,
    loserId: null,
    nextWinMatchId: null,
    nextWinSlot: null,
    nextLoseMatchId: null,
    nextLoseSlot: null,
    status: 'pending',
  });

  return { matches, seededPlayers };
}

export function advanceBracket(
  matches: BracketMatch[],
  matchId: string,
  winnerId: string,
  p1Score: number,
  p2Score: number,
  log?: string[]
): BracketMatch[] {
  const next = matches.map((m) => ({ ...m }));
  const current = next.find((m) => m.id === matchId);
  if (!current || !current.p1Id || !current.p2Id) return next;

  const loserId = current.p1Id === winnerId ? current.p2Id : current.p1Id;
  current.winnerId = winnerId;
  current.loserId = loserId;
  current.p1Score = p1Score;
  current.p2Score = p2Score;
  current.status = 'completed';
  current.log = log;

  // Special handling for Grand Finals: if p1 (Winners side) wins, skip GF-2!
  if (current.id === 'GF-1') {
    const resetMatch = next.find((m) => m.id === 'GF-2');
    if (resetMatch) {
      if (winnerId === current.p1Id) {
        resetMatch.status = 'skipped';
      } else {
        // Bracket Reset! Losers side won GF-1
        resetMatch.p1Id = current.p1Id;
        resetMatch.p2Id = current.p2Id;
        resetMatch.status = 'ready';
      }
    }
    return next;
  }

  // Advance winner
  if (current.nextWinMatchId && current.nextWinSlot) {
    const targetWin = next.find((m) => m.id === current.nextWinMatchId);
    if (targetWin) {
      if (current.nextWinSlot === 'p1') targetWin.p1Id = winnerId;
      else targetWin.p2Id = winnerId;
      if (targetWin.p1Id && targetWin.p2Id && targetWin.status === 'pending') {
        targetWin.status = 'ready';
      }
    }
  }

  // Drop loser to Losers Bracket
  if (current.nextLoseMatchId && current.nextLoseSlot) {
    const targetLose = next.find((m) => m.id === current.nextLoseMatchId);
    if (targetLose) {
      if (current.nextLoseSlot === 'p1') targetLose.p1Id = loserId;
      else targetLose.p2Id = loserId;
      if (targetLose.p1Id && targetLose.p2Id && targetLose.status === 'pending') {
        targetLose.status = 'ready';
      }
    }
  }

  return next;
}

export function findNextUserMatch(
  matches: BracketMatch[],
  userId: string
): BracketMatch | null {
  const ready = matches.find(
    (m) => m.status === 'ready' && (m.p1Id === userId || m.p2Id === userId)
  );
  if (ready) return ready;

  const pending = matches.find(
    (m) => m.status === 'pending' && (m.p1Id === userId || m.p2Id === userId)
  );
  return pending ?? null;
}

export function isTournamentComplete(matches: BracketMatch[]): boolean {
  const gf1 = matches.find((m) => m.id === 'GF-1');
  const gf2 = matches.find((m) => m.id === 'GF-2');
  if (!gf1 || gf1.status !== 'completed') return false;
  if (!gf2) return true;
  return gf2.status === 'completed' || gf2.status === 'skipped';
}

export function getTournamentChampionId(matches: BracketMatch[]): string | null {
  const gf2 = matches.find((m) => m.id === 'GF-2');
  if (gf2 && gf2.status === 'completed') return gf2.winnerId;
  const gf1 = matches.find((m) => m.id === 'GF-1');
  if (gf1 && gf1.status === 'completed' && gf1.winnerId === gf1.p1Id) {
    return gf1.winnerId;
  }
  return null;
}

function getArchetypeEdge(a: Archetype, b: Archetype): number {
  const edges: Record<Archetype, Archetype> = {
    Rushdown: 'Zoner',
    Zoner: 'Grappler',
    Grappler: 'Mixup',
    Mixup: 'Footsies',
    Footsies: 'Rushdown',
  };
  if (edges[a] === b) return 2.5;
  if (edges[b] === a) return -2.5;
  return 0;
}

function getStanceBonus(
  stance: TacticalStance,
  opponentArchetype: Archetype
): number {
  if (stance === 'balanced') return 0;
  if (stance === 'rushdown') {
    return opponentArchetype === 'Zoner' ? 4.5 : opponentArchetype === 'Footsies' ? -2 : 1.5;
  }
  if (stance === 'footsies') {
    return opponentArchetype === 'Rushdown' ? 4.5 : opponentArchetype === 'Mixup' ? -1.5 : 1.5;
  }
  if (stance === 'defense') {
    return opponentArchetype === 'Mixup' || opponentArchetype === 'Rushdown' ? 4 : -1;
  }
  if (stance === 'adapt') {
    return 3.5;
  }
  return 0;
}

export function simulateGameRound(
  p1: ProPlayer,
  p2: ProPlayer,
  gameNumber: number,
  gameTitle: GameTitle,
  p1Stance: TacticalStance = 'balanced',
  p2Stance: TacticalStance = 'balanced',
  p1AdaptStack = 0
): { winnerId: string; commentary: string[] } {
  const p1Base =
    getPlayerOverall(p1) +
    getArchetypeEdge(p1.archetype, p2.archetype) +
    getStanceBonus(p1Stance, p2.archetype) +
    p1AdaptStack * (p1.stats.adaptation / 35);

  const p2Base =
    getPlayerOverall(p2) +
    getArchetypeEdge(p2.archetype, p1.archetype) +
    getStanceBonus(p2Stance, p1.archetype);

  // Add realistic FGC upset variance
  const p1Roll = p1Base + (Math.random() * 18 - 9);
  const p2Roll = p2Base + (Math.random() * 18 - 9);

  const p1Wins = p1Roll >= p2Roll;
  const winner = p1Wins ? p1 : p2;
  const loser = p1Wins ? p2 : p1;
  const margin = Math.abs(p1Roll - p2Roll);

  const mechanic =
    gameTitle === 'THO'
      ? 'Qi Burst counter-hit into Outcast Ultimate'
      : gameTitle === 'SF6'
      ? 'Drive Rush confirm into Level 3 Super'
      : gameTitle === 'T8'
      ? 'Heat Dash wall-carry combo'
      : 'Red Roman Cancel wallbreak';

  const neutralCall =
    margin < 3
      ? `Last-pixel scramble! ${winner.tag} clutches the final round with a razor-sharp whiff punish.`
      : margin < 8
      ? `${winner.tag} (${winner.mains[0]}) downloads ${loser.tag}'s timing and lands a ${mechanic}.`
      : `Dominant game by ${winner.tag}! ${loser.tag} gets locked in the corner with relentless pressure.`;

  const commentary = [
    `Game ${gameNumber}: ${p1.tag} (${p1.mains[0]}) vs ${p2.tag} (${p2.mains[0]})`,
    neutralCall,
  ];

  return {
    winnerId: winner.id,
    commentary,
  };
}

export function simulateFullMatch(
  match: BracketMatch,
  playersMap: Record<string, ProPlayer>,
  gameTitle: GameTitle
): { winnerId: string; p1Score: number; p2Score: number; log: string[] } {
  const p1 = match.p1Id ? playersMap[match.p1Id] : null;
  const p2 = match.p2Id ? playersMap[match.p2Id] : null;
  if (!p1 || !p2) {
    throw new Error(`Cannot simulate match ${match.id} without both players`);
  }

  const targetWins = match.bestOf === 5 ? 3 : 2;
  let p1Score = 0;
  let p2Score = 0;
  let gameNum = 1;
  const log: string[] = [];

  while (p1Score < targetWins && p2Score < targetWins) {
    const res = simulateGameRound(p1, p2, gameNum, gameTitle);
    if (res.winnerId === p1.id) p1Score++;
    else p2Score++;
    log.push(...res.commentary);
    gameNum++;
  }

  return {
    winnerId: p1Score >= targetWins ? p1.id : p2.id,
    p1Score,
    p2Score,
    log,
  };
}

export function getUserPlacement(
  matches: BracketMatch[],
  userId: string
): { placement: number; label: string; eliminatedBy: string | null } {
  const championId = getTournamentChampionId(matches);
  if (championId === userId) {
    return { placement: 1, label: '1st (EVO Champion)', eliminatedBy: null };
  }

  const gf2 = matches.find((m) => m.id === 'GF-2');
  if (gf2 && gf2.status === 'completed' && gf2.loserId === userId) {
    return { placement: 2, label: '2nd', eliminatedBy: gf2.winnerId };
  }

  const gf1 = matches.find((m) => m.id === 'GF-1');
  if (gf1 && gf1.status === 'completed' && gf1.loserId === userId && (!gf2 || gf2.status === 'skipped')) {
    return { placement: 2, label: '2nd', eliminatedBy: gf1.winnerId };
  }

  const eliminationRounds: { ids: string[]; placement: number; label: string }[] = [
    { ids: ['L6-1'], placement: 3, label: '3rd' },
    { ids: ['L5-1'], placement: 4, label: '4th' },
    { ids: ['L4-1', 'L4-2'], placement: 5, label: '5th–6th' },
    { ids: ['L3-1', 'L3-2'], placement: 7, label: '7th–8th' },
    { ids: ['L2-1', 'L2-2', 'L2-3', 'L2-4'], placement: 9, label: '9th–12th' },
    { ids: ['L1-1', 'L1-2', 'L1-3', 'L1-4'], placement: 13, label: '13th–16th' },
  ];

  for (const tier of eliminationRounds) {
    for (const id of tier.ids) {
      const m = matches.find((x) => x.id === id);
      if (m && m.status === 'completed' && m.loserId === userId) {
        return {
          placement: tier.placement,
          label: tier.label,
          eliminatedBy: m.winnerId,
        };
      }
    }
  }

  return { placement: 16, label: 'In Progress', eliminatedBy: null };
}

export function calculatePayoutAndPoints(
  placement: number,
  event: TournamentEvent
): { prize: number; points: number } {
  const prizeShare: Record<number, number> = {
    1: 0.4,
    2: 0.2,
    3: 0.15,
    4: 0.1,
    5: 0.06,
    7: 0.015,
    9: 0,
    13: 0,
  };
  const basePoints: Record<number, number> = {
    1: 1000,
    2: 650,
    3: 450,
    4: 320,
    5: 200,
    7: 120,
    9: 60,
    13: 25,
  };

  const share = prizeShare[placement] ?? 0;
  const pts = basePoints[placement] ?? 20;

  return {
    prize: Math.round(event.prizePool * share),
    points: Math.round(pts * event.pointsMultiplier),
  };
}
