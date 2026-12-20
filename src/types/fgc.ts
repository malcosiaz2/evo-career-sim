export type GameTitle = 'THO' | 'SF6' | 'T8' | 'GGST';

export type Archetype = 'Rushdown' | 'Footsies' | 'Zoner' | 'Grappler' | 'Mixup';

export type TacticalStance = 'balanced' | 'rushdown' | 'footsies' | 'defense' | 'adapt';

export interface PlayerStats {
  neutral: number;
  execution: number;
  defense: number;
  clutch: number;
  adaptation: number;
}

export interface ProPlayer {
  id: string;
  tag: string;
  realName?: string;
  country: string;
  flag: string;
  team: string;
  game: GameTitle;
  mains: string[];
  archetype: Archetype;
  seedRating: number;
  stats: PlayerStats;
  liquipediaNote: string;
  evoHistory: string;
  isUser?: boolean;
}

export type BracketSide = 'winners' | 'losers' | 'grand';

export interface BracketMatch {
  id: string;
  roundName: string;
  shortLabel: string;
  side: BracketSide;
  roundIndex: number;
  bestOf: 3 | 5;
  p1Id: string | null;
  p2Id: string | null;
  p1Score: number;
  p2Score: number;
  winnerId: string | null;
  loserId: string | null;
  nextWinMatchId: string | null;
  nextWinSlot: 'p1' | 'p2' | null;
  nextLoseMatchId: string | null;
  nextLoseSlot: 'p1' | 'p2' | null;
  status: 'pending' | 'ready' | 'completed' | 'skipped';
  log?: string[];
}

export interface TournamentEvent {
  id: string;
  name: string;
  tier: 'Major' | 'Premier' | 'EVO';
  location: string;
  prizePool: number;
  entrantsCount: number;
  pointsMultiplier: number;
}

export interface CareerRecord {
  eventId: string;
  eventName: string;
  seasonYear: number;
  game: GameTitle;
  placement: number;
  placementLabel: string;
  prizeWon: number;
  pointsEarned: number;
  notableWins: string[];
  eliminatedBy: string | null;
}

export interface CareerState {
  userPlayer: ProPlayer;
  seasonYear: number;
  eventIndex: number;
  cash: number;
  proPoints: number;
  stamina: number;
  hype: number;
  sponsors: string[];
  history: CareerRecord[];
  headToHead: Record<string, { wins: number; losses: number }>;
  customPlayers: ProPlayer[];
}
