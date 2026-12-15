import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { h, ok, HttpError } from '../http';
import { MAX_LEVEL, MAX_LIVES, type CreateSessionInput } from '../../../shared/types';

export const sessions = Router();

const schema = z.object({
  playerId: z.number().int().positive(),
  score: z.number().int().min(0).max(100000),
  levelReached: z.number().int().min(1).max(MAX_LEVEL),
  itemsCollected: z.number().int().min(0).max(1000),
  livesLeft: z.number().int().min(0).max(MAX_LIVES),
  durationSec: z.number().int().min(1).max(60 * 60 * 6),
  won: z.boolean(),
  bossReached: z.boolean().default(false),
  bossDefeated: z.boolean().default(false),
  bossTimeSec: z.number().int().min(1).max(60 * 60 * 6).nullable().default(null),
  trollEvents: z.array(z.string().regex(/^[a-z0-9-]{2,40}$/, 'Invalid troll id')).max(500),
});

sessions.post('/', h(async (req, res) => {
  const input = schema.parse(req.body) as CreateSessionInput;

  // Reject values the game cannot produce.
  const levels = await prisma.level.findMany({ orderBy: { number: 'asc' } });
  const itemsPer = levels.map((l) => [...l.layout].filter((c) => c === '.' || c === 'o').length);
  // Fake-win troll can add one extra coin per level.
  const maxItems = itemsPer.slice(0, input.levelReached).reduce((a, b) => a + b + 1, 0);
  const problems: string[] = [];
  if (input.itemsCollected > maxItems) problems.push(`itemsCollected exceeds ${maxItems} for level ${input.levelReached}`);
  if (input.score > maxItems * 50 + 1000) problems.push('score is higher than possible for items collected');
  if (input.won && input.levelReached !== MAX_LEVEL) problems.push('cannot win before reaching the final level');
  if (input.won && input.livesLeft === 0) problems.push('cannot win with 0 lives');
  if (!input.won && input.livesLeft > 0 && input.levelReached === MAX_LEVEL && input.itemsCollected >= maxItems) problems.push('inconsistent result');
  if (input.durationSec < Math.floor(input.itemsCollected / 12)) problems.push('duration too short for items collected');
  if (input.bossReached && input.levelReached !== MAX_LEVEL) problems.push('cannot reach the boss before the final level');
  if (input.bossDefeated && !(input.bossReached && input.won)) problems.push('beating the boss requires reaching it and winning');
  if (input.bossReached !== (input.bossTimeSec !== null)) problems.push('bossTimeSec must be set only when the boss was reached');
  if (input.bossTimeSec !== null && input.bossTimeSec > input.durationSec) problems.push('boss time is longer than the run');
  if (problems.length) throw new HttpError(422, 'Impossible session values', problems);

  const player = await prisma.player.findUnique({ where: { id: input.playerId } });
  if (!player) throw new HttpError(404, 'Player not found');

  const { trollEvents, ...data } = input;
  const created = await prisma.gameSession.create({
    data: {
      ...data,
      timesTrolled: trollEvents.length,
      trollEvents: { create: trollEvents.map((trollId) => ({ trollId })) },
    },
  });
  return ok(res, { ...created, trolls: trollEvents }, 201);
}));
