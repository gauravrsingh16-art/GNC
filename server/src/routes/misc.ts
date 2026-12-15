import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { h, ok } from '../http';

export const misc = Router();

misc.get('/levels', h(async (_req, res) => {
  const levels = await prisma.level.findMany({ orderBy: { number: 'asc' } });
  return ok(res, levels);
}));

const periodSchema = z.enum(['today', 'week', 'all']).default('all');

misc.get('/leaderboard', h(async (req, res) => {
  const period = periodSchema.parse(req.query.period ?? 'all');
  let since: Date | undefined;
  if (period === 'today') {
    since = new Date();
    since.setHours(0, 0, 0, 0);
  } else if (period === 'week') {
    since = new Date(Date.now() - 7 * 86400000);
  }
  const rows = await prisma.gameSession.findMany({
    where: since ? { createdAt: { gte: since } } : undefined,
    orderBy: [{ score: 'desc' }, { createdAt: 'asc' }],
    take: 20,
    include: { player: { select: { username: true, sessions: { where: { bossDefeated: true }, select: { id: true }, take: 1 } } } },
  });
  return ok(res, rows.map((r, i) => ({
    rank: i + 1,
    sessionId: r.id,
    playerId: r.playerId,
    username: r.player.username,
    beatBoss: r.player.sessions.length > 0,
    score: r.score,
    levelReached: r.levelReached,
    won: r.won,
    timesTrolled: r.timesTrolled,
    createdAt: r.createdAt,
  })));
}));

misc.get('/stats/global', h(async (_req, res) => {
  const [games, players, wins, agg, top] = await Promise.all([
    prisma.gameSession.count(),
    prisma.player.count({ where: { sessions: { some: {} } } }),
    prisma.gameSession.count({ where: { won: true } }),
    prisma.gameSession.aggregate({ _max: { score: true } }),
    prisma.trollEvent.groupBy({ by: ['trollId'], _count: { trollId: true }, orderBy: { _count: { trollId: 'desc' } }, take: 1 }),
  ]);
  const [totalTrolls, bossDefeats] = await Promise.all([
    prisma.trollEvent.count(),
    prisma.gameSession.count({ where: { bossDefeated: true } }),
  ]);
  return ok(res, {
    games,
    players,
    wins,
    topScore: agg._max.score ?? 0,
    totalTrolls,
    bossDefeats,
    mostCommonTroll: top[0] ? { trollId: top[0].trollId, count: top[0]._count.trollId } : null,
  });
}));
