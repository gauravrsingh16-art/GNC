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
  bossDefeats: number;
  bestBossTimeSec: number | null;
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
  bossReached: boolean;
  bossDefeated: boolean;
  bossTimeSec: number | null;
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
  bossReached?: boolean;
  bossDefeated?: boolean;
  bossTimeSec?: number | null; // time spent in the boss arena
  trollEvents: string[];
}

export interface LeaderboardRow {
  rank: number;
  sessionId: number;
  playerId: number;
  username: string;
  beatBoss: boolean; // this player has beaten the boss at least once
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
  bossDefeats: number;
  mostCommonTroll: { trollId: string; count: number } | null;
}

export const MAX_LEVEL = 3;
export const MAX_LIVES = 3;
