export interface HiddenOnesCharacter {
  en: string;
  zh: string;
}

export interface RegionOption {
  name: string;
  flag: string;
  code: string;
}

export interface RoundDetail {
  round: number;
  myChar: string;
  oppChar: string;
  won: boolean;
}

export interface GameResult {
  gameNumber: number;
  p1KOs: number;
  p2KOs: number;
  winnerId: string;
  rounds?: RoundDetail[];
}

export interface ProPlayer {
  id: string;
  tag: string;
  realName?: string;
  country: string;
  flag: string;
  team: string;
  teamChars: [string, string, string];
  rating: number;
  points: number;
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
  games?: GameResult[];
  rounds?: RoundDetail[];
  source?: 'ranked-ocr' | 'manual' | 'ai-sim';
  note?: string;
}

export interface TournamentEvent {
  id: string;
  name: string;
  tier: 'Regional' | 'Premier' | 'Major' | 'EVO';
  location: string;
  prizePool: number;
  entrantsCount: number;
  pointsMultiplier: number;
}

export interface CareerRecord {
  eventId: string;
  eventName: string;
  seasonYear: number;
  placement: number;
  placementLabel: string;
  prizeWon: number;
  pointsEarned: number;
  wins: number;
  losses: number;
  notableWins: string[];
  eliminatedBy: string | null;
  championTag: string;
}

export interface RankedMatchEntry {
  id: string;
  timestamp: string;
  eventName: string;
  seasonYear: number;
  roundName: string;
  opponentId: string;
  opponentTag: string;
  opponentFlag: string;
  opponentInGameName?: string;
  userScore: number;
  oppScore: number;
  won: boolean;
  source: 'ranked-ocr' | 'manual';
  bestOf?: 3 | 5;
  games?: GameResult[];
  rounds?: RoundDetail[];
  note?: string;
}

export type EvoStage = 1 | 2 | 3 | 4;

export interface ActiveTournament {
  eventIndex: number;
  seasonYear: number;
  stage: EvoStage; // 1=R1 Pool (2,416), 2=R2 Pool (512), 3=R3 Pool (96), 4=Top 16 Finals
  poolLabel: string;
  seededPlayers: ProPlayer[];
  matches: BracketMatch[];
  lastUserResult?: {
    roundName: string;
    oppTag: string;
    userScore: number;
    oppScore: number;
    bestOf: 3 | 5;
    won: boolean;
    games?: GameResult[];
    rounds?: RoundDetail[];
    source: 'ranked-ocr' | 'manual';
  };
}

export interface CareerState {
  userPlayer: ProPlayer;
  seasonYear: number;
  eventIndex: number;
  proPoints: number;
  totalWins: number;
  totalLosses: number;
  history: CareerRecord[];
  matchLog: RankedMatchEntry[];
  headToHead: Record<string, { wins: number; losses: number }>;
  customPlayers: ProPlayer[];
  activeTournament: ActiveTournament | null;
}
