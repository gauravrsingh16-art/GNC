import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { h, ok, parseId, HttpError } from '../http';

export const players = Router();

const createSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, 'Username must be at least 2 characters')
    .max(20, 'Username must be at most 20 characters')
    .regex(/^[a-zA-Z0-9_\-]+$/, 'Letters, numbers, _ and - only'),
});

// Get or create by username.
players.post('/', h(async (req, res) => {
  const { username } = createSchema.parse(req.body);
  const existing = await prisma.player.findUnique({ where: { username } });
  if (existing) return ok(res, existing);
  const created = await prisma.player.create({ data: { username } });
  return ok(res, created, 201);
}));

players.get('/:id', h(async (req, res) => {
  const id = parseId(req.params.id);
  const player = await prisma.player.findUnique({ where: { id } });
  if (!player) throw new HttpError(404, 'Player not found');
  const [agg, wins, trollGroups, boss] = await Promise.all([
    prisma.gameSession.aggregate({
      where: { playerId: id },
      _count: true,
      _max: { score: true, levelReached: true },
      _sum: { timesTrolled: true },
    }),
    prisma.gameSession.count({ where: { playerId: id, won: true } }),
    prisma.trollEvent.groupBy({
      by: ['trollId'],
      where: { session: { playerId: id } },
      _count: { trollId: true },
      orderBy: { _count: { trollId: 'desc' } },
    }),
    prisma.gameSession.aggregate({ where: { playerId: id, bossDefeated: true }, _count: true, _min: { bossTimeSec: true } }),
  ]);
  return ok(res, {
    player,
    games: agg._count,
    bestScore: agg._max.score ?? 0,
    wins,
    highestLevel: agg._max.levelReached ?? 0,
    totalTrolled: agg._sum.timesTrolled ?? 0,
    bossDefeats: boss._count,
    bestBossTimeSec: boss._min.bossTimeSec,
    trollCounts: trollGroups.map((g) => ({ trollId: g.trollId, count: g._count.trollId })),
  });
}));

players.get('/:id/history', h(async (req, res) => {
  const id = parseId(req.params.id);
  const player = await prisma.player.findUnique({ where: { id } });
  if (!player) throw new HttpError(404, 'Player not found');
  const sessions = await prisma.gameSession.findMany({
    where: { playerId: id },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: { trollEvents: { select: { trollId: true } } },
  });
  return ok(res, sessions.map(({ trollEvents, ...s }) => ({ ...s, trolls: trollEvents.map((t) => t.trollId) })));
}));
