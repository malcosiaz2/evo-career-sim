import {
  BracketMatch,
  ProPlayer,
  RoundDetail,
  TournamentEvent,
} from '@/types/fgc';

// Standard 16-seed order: 1v16, 8v9, 5v12, 4v13, 3v14, 6v11, 7v10, 2v15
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

export function generateDoubleElimBracket(
  pros: ProPlayer[],
  userPlayer: ProPlayer,
  userProPoints: number
): { matches: BracketMatch[]; seededPlayers: ProPlayer[] } {
  // Take top 15 pros sorted by rating + points
  const sortedPros = [...pros]
    .sort((a, b) => b.points - a.points || b.rating - a.rating)
    .slice(0, 15);

  const slottedUser: ProPlayer = {
    ...userPlayer,
    points: userProPoints,
    isUser: true,
  };

  // Slot user strictly by Pro Tour Points so winning ranked-based tournaments improves your seed!
  const seededPlayers = [...sortedPros, slottedUser].sort(
    (a, b) => b.points - a.points || b.rating - a.rating
  );

  const matches: BracketMatch[] = [];

  // 1. Winners Round 1 (Top 16) - 8 matches
  for (let i = 0; i < 8; i++) {
    const [s1, s2] = SEED_PAIRINGS[i];
    const nextWinIdx = Math.floor(i / 2) + 1;
    const nextLoseIdx = Math.floor(i / 2) + 1;
    matches.push({
      id: `W1-${i + 1}`,
      roundName: 'Winners R1',
      shortLabel: 'WR1',
      side: 'winners',
      roundIndex: 1,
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

  // 2. Winners Quarterfinals - 4 matches
  const w2LoseTargets = ['L2-4', 'L2-3', 'L2-2', 'L2-1'];
  for (let i = 0; i < 4; i++) {
    const nextWinIdx = Math.floor(i / 2) + 1;
    matches.push({
      id: `W2-${i + 1}`,
      roundName: 'Winners QF',
      shortLabel: 'WQF',
      side: 'winners',
      roundIndex: 2,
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

  // 3. Winners Semifinals - 2 matches
  const w3LoseTargets = ['L4-2', 'L4-1'];
  for (let i = 0; i < 2; i++) {
    matches.push({
      id: `W3-${i + 1}`,
      roundName: 'Winners SF',
      shortLabel: 'WSF',
      side: 'winners',
      roundIndex: 3,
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

  // 4. Winners Finals - 1 match
  matches.push({
    id: 'W4-1',
    roundName: 'Winners Finals',
    shortLabel: 'WF',
    side: 'winners',
    roundIndex: 4,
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
      roundName: 'Losers R1',
      shortLabel: 'LR1',
      side: 'losers',
      roundIndex: 1,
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
      roundName: 'Losers R2',
      shortLabel: 'LR2',
      side: 'losers',
      roundIndex: 2,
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

  // 7. Losers Top 8 Qualifier - 2 matches
  for (let i = 0; i < 2; i++) {
    matches.push({
      id: `L3-${i + 1}`,
      roundName: 'Losers R3',
      shortLabel: 'LR3',
      side: 'losers',
      roundIndex: 3,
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

  // 8. Losers Quarterfinals - 2 matches
  for (let i = 0; i < 2; i++) {
    matches.push({
      id: `L4-${i + 1}`,
      roundName: 'Losers QF',
      shortLabel: 'LQF',
      side: 'losers',
      roundIndex: 4,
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

  // 9. Losers Semifinals - 1 match
  matches.push({
    id: 'L5-1',
    roundName: 'Losers SF',
    shortLabel: 'LSF',
    side: 'losers',
    roundIndex: 5,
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

  // 10. Losers Finals - 1 match
  matches.push({
    id: 'L6-1',
    roundName: 'Losers Finals',
    shortLabel: 'LF',
    side: 'losers',
    roundIndex: 6,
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

  // 11. Grand Finals - 1 match
  matches.push({
    id: 'GF-1',
    roundName: 'Grand Finals',
    shortLabel: 'GF',
    side: 'grand',
    roundIndex: 1,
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

  // 12. Grand Finals Reset - 1 match (skipped if Winners side wins GF-1)
  matches.push({
    id: 'GF-2',
    roundName: 'Grand Finals Reset',
    shortLabel: 'GFR',
    side: 'grand',
    roundIndex: 2,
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
  extra?: {
    rounds?: RoundDetail[];
    source?: 'ranked-ocr' | 'manual' | 'ai-sim';
    note?: string;
  }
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
  current.rounds = extra?.rounds;
  current.source = extra?.source;
  current.note = extra?.note;

  if (current.id === 'GF-1') {
    const resetMatch = next.find((m) => m.id === 'GF-2');
    if (resetMatch) {
      if (winnerId === current.p1Id) {
        resetMatch.status = 'skipped';
      } else {
        resetMatch.p1Id = current.p1Id;
        resetMatch.p2Id = current.p2Id;
        resetMatch.status = 'ready';
      }
    }
    return next;
  }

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

/**
 * Simulates a 3v3 Hidden Ones AI vs AI elimination match (KOF-style:
 * winner stays on stage, defeated character is replaced by the next character in order).
 */
export function simulate3v3AIMatch(
  match: BracketMatch,
  playersMap: Record<string, ProPlayer>
): { winnerId: string; p1Score: number; p2Score: number; rounds: RoundDetail[] } {
  const p1 = match.p1Id ? playersMap[match.p1Id] : null;
  const p2 = match.p2Id ? playersMap[match.p2Id] : null;
  if (!p1 || !p2) {
    throw new Error(`Cannot simulate match ${match.id} without both players`);
  }

  let p1Idx = 0; // eliminated count for p1 (opponent's score)
  let p2Idx = 0; // eliminated count for p2 (p1's score)
  const rounds: RoundDetail[] = [];

  while (p1Idx < 3 && p2Idx < 3) {
    const p1Roll = p1.rating + (Math.random() * 14 - 7);
    const p2Roll = p2.rating + (Math.random() * 14 - 7);
    const p1Won = p1Roll >= p2Roll;

    rounds.push({
      round: rounds.length + 1,
      myChar: p1.teamChars[p1Idx],
      oppChar: p2.teamChars[p2Idx],
      won: p1Won,
    });

    if (p1Won) {
      p2Idx++;
    } else {
      p1Idx++;
    }
  }

  const p1Score = p2Idx;
  const p2Score = p1Idx;
  return {
    winnerId: p1Score === 3 ? p1.id : p2.id,
    p1Score,
    p2Score,
    rounds,
  };
}

/**
 * Auto-simulates all other AI matches until the user's next fixture is ready
 * (or the entire tournament finishes if the user was eliminated).
 */
export function autoAdvanceOthers(
  matches: BracketMatch[],
  playersMap: Record<string, ProPlayer>,
  userId: string
): BracketMatch[] {
  let current = matches;
  let guard = 0;
  while (guard < 50) {
    guard++;
    const nextUser = findNextUserMatch(current, userId);
    if (nextUser && nextUser.status === 'ready') break;
    if (isTournamentComplete(current)) break;

    const readyAI = current.find(
      (m) => m.status === 'ready' && m.p1Id !== userId && m.p2Id !== userId
    );
    if (!readyAI) break;
    const res = simulate3v3AIMatch(readyAI, playersMap);
    current = advanceBracket(current, readyAI.id, res.winnerId, res.p1Score, res.p2Score, {
      rounds: res.rounds,
      source: 'ai-sim',
    });
  }
  return current;
}

export function getUserPlacement(
  matches: BracketMatch[],
  userId: string
): { placement: number; label: string; eliminatedBy: string | null } {
  const championId = getTournamentChampionId(matches);
  if (championId === userId) {
    return { placement: 1, label: '1st (Champion)', eliminatedBy: null };
  }

  const gf2 = matches.find((m) => m.id === 'GF-2');
  if (gf2 && gf2.status === 'completed' && gf2.loserId === userId) {
    return { placement: 2, label: '2nd', eliminatedBy: gf2.winnerId };
  }

  const gf1 = matches.find((m) => m.id === 'GF-1');
  if (gf1 && gf1.status === 'completed' && gf1.loserId === userId && (!gf2 || gf2.status === 'skipped')) {
    return { placement: 2, label: '2nd', eliminatedBy: gf1.winnerId };
  }

  const tiers: { ids: string[]; placement: number; label: string }[] = [
    { ids: ['L6-1'], placement: 3, label: '3rd' },
    { ids: ['L5-1'], placement: 4, label: '4th' },
    { ids: ['L4-1', 'L4-2'], placement: 5, label: '5th–6th' },
    { ids: ['L3-1', 'L3-2'], placement: 7, label: '7th–8th' },
    { ids: ['L2-1', 'L2-2', 'L2-3', 'L2-4'], placement: 9, label: '9th–12th' },
    { ids: ['L1-1', 'L1-2', 'L1-3', 'L1-4'], placement: 13, label: '13th–16th' },
  ];

  for (const tier of tiers) {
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
    1: 800,
    2: 520,
    3: 360,
    4: 260,
    5: 170,
    7: 100,
    9: 50,
    13: 20,
  };

  return {
    prize: Math.round(event.prizePool * (prizeShare[placement] ?? 0)),
    points: Math.round((basePoints[placement] ?? 15) * event.pointsMultiplier),
  };
}
