import axios from 'axios';
import { useEffect, useState } from 'react';
import type {
  CreateSessionInput, GlobalStatsDTO, LeaderboardRow, LevelDTO, Period, PlayerDTO, PlayerStatsDTO, SessionDTO,
} from '../../../shared/types';

const http = axios.create({ baseURL: '/api', timeout: 8000 });

async function unwrap<T>(p: Promise<any>): Promise<T> {
  try {
    return (await p).data.data;
  } catch (e: any) {
    const err = e.response?.data?.error;
    const field = err?.details?.fieldErrors && (Object.values(err.details.fieldErrors).flat()[0] as string);
    throw new Error(field ?? err?.message ?? 'Cannot reach the game server. Check that it is running.');
  }
}

export const api = {
  player: (username: string) => unwrap<PlayerDTO>(http.post('/players', { username })),
  playerStats: (id: number) => unwrap<PlayerStatsDTO>(http.get(`/players/${id}`)),
  history: (id: number) => unwrap<SessionDTO[]>(http.get(`/players/${id}/history`)),
  levels: () => unwrap<LevelDTO[]>(http.get('/levels')),
  saveSession: (s: CreateSessionInput) => unwrap<SessionDTO>(http.post('/sessions', s)),
  leaderboard: (period: Period) => unwrap<LeaderboardRow[]>(http.get('/leaderboard', { params: { period } })),
  globalStats: () => unwrap<GlobalStatsDTO>(http.get('/stats/global')),
};

// Loads on mount and whenever deps change. Ignores answers that arrive too late.
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, set] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  useEffect(() => {
    let live = true;
    set({ data: null, error: null });
    load().then(
      (data) => live && set({ data, error: null }),
      (e) => live && set({ data: null, error: e.message }),
    );
    return () => {
      live = false;
    };
  }, deps);
  return state;
}

export const fmtTime = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
