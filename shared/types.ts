// Shared types between client and server.

export type Period = 'today' | 'week' | 'all';

export interface ApiOk<T> {
  ok: true;
  data: T;
}
export interface ApiErr {
  ok: false;
  error: { message: string; details?: unknown };
}
export type ApiResponse<T> = ApiOk<T> | ApiErr;

export interface PlayerDTO {
  id: number;
  username: string;
  createdAt: string;
}

export interface PlayerStatsDTO {
  player: PlayerDTO;
  games: number;
  bestScore: number;
  wins: number;
  highestLevel: number;
  totalTrolled: number;
  trollCounts: { trollId: string; count: number }[];
}

export interface LevelDTO {
  id: number;
  number: number;
  name: string;
  layout: string;
  enemyCount: number;
  enemySpeed: number;
}

export interface SessionDTO {
  id: number;
  playerId: number;
  score: number;
  levelReached: number;
  itemsCollected: number;
  livesLeft: number;
  durationSec: number;
  won: boolean;
  timesTrolled: number;
  createdAt: string;
  trolls?: string[];
}

export interface CreateSessionInput {
  playerId: number;
  score: number;
  levelReached: number;
  itemsCollected: number;
  livesLeft: number;
  durationSec: number;
  won: boolean;
  trollEvents: string[];
}

export interface LeaderboardRow {
  rank: number;
  sessionId: number;
  playerId: number;
  username: string;
  score: number;
  levelReached: number;
  won: boolean;
  timesTrolled: number;
  createdAt: string;
}

export interface GlobalStatsDTO {
  games: number;
  players: number;
  wins: number;
  topScore: number;
  totalTrolls: number;
  mostCommonTroll: { trollId: string; count: number } | null;
}

export const MAX_LEVEL = 3;
export const MAX_LIVES = 3;
