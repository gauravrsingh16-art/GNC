import { PrismaClient } from '@prisma/client';
import { LEVELS } from '../../shared/levels';
import { TROLL_IDS } from './trollIds';

const prisma = new PrismaClient();

// Deterministic PRNG so the seed is stable between runs.
let s = 1337;
const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

function countItems(layout: string) {
  return [...layout].filter((c) => c === '.' || c === 'o').length;
}

async function main() {
  await prisma.trollEvent.deleteMany();
  await prisma.gameSession.deleteMany();
  await prisma.player.deleteMany();
  await prisma.level.deleteMany();

  for (const l of LEVELS) {
    await prisma.level.create({ data: { number: l.number, name: l.name, layout: l.layout, enemyCount: l.enemyCount, enemySpeed: l.enemySpeed } });
  }

  const itemsPerLevel = LEVELS.map((l) => countItems(l.layout));
  const names = ['maze_runner', 'coinhoarder', 'pixelpanda', 'turbo_tom', 'quietfox', 'nadia_k', 'lagspike', 'ghostdodger'];
  // Skill 0..1 shapes how far each sample player tends to get.
  const skills = [0.9, 0.7, 0.55, 0.8, 0.35, 0.65, 0.25, 0.75];

  for (let i = 0; i < names.length; i++) {
    const player = await prisma.player.create({
      data: { username: names[i], createdAt: new Date(Date.now() - (20 + i) * 86400000) },
    });
    const games = 3 + Math.floor(rand() * 5);
    for (let g = 0; g < games; g++) {
      const roll = rand() * 0.6 + skills[i] * 0.6;
      const levelReached = roll > 0.95 ? 3 : roll > 0.6 ? 2 : 1;
      const won = levelReached === 3 && rand() < skills[i];
      let items = 0;
      for (let l = 0; l < levelReached - 1; l++) items += itemsPerLevel[l];
      const partial = won ? itemsPerLevel[levelReached - 1] : Math.floor(itemsPerLevel[levelReached - 1] * (0.3 + rand() * 0.6));
      items += partial;
      const score = items * 10 + Math.floor(rand() * 5) * 50 + (won ? 500 : 0);
      const livesLeft = won ? 1 + Math.floor(rand() * 3) : 0;
      const durationSec = Math.round(items * (0.45 + rand() * 0.4)) + 20;
      const trollCount = 2 + Math.floor(rand() * 6) + levelReached;
      // Spread sessions over the last 14 days, a few today.
      const daysAgo = g === 0 && i % 2 === 0 ? 0 : Math.floor(rand() * 14);
      const createdAt = new Date(Date.now() - daysAgo * 86400000 - Math.floor(rand() * 8) * 3600000);
      await prisma.gameSession.create({
        data: {
          playerId: player.id,
          score,
          levelReached,
          itemsCollected: items,
          livesLeft,
          durationSec,
          won,
          timesTrolled: trollCount,
          createdAt,
          trollEvents: { create: Array.from({ length: trollCount }, () => ({ trollId: pick(TROLL_IDS), createdAt })) },
        },
      });
    }
  }
  const [p, gs, te] = await Promise.all([prisma.player.count(), prisma.gameSession.count(), prisma.trollEvent.count()]);
  console.log(`Seeded ${LEVELS.length} levels, ${p} players, ${gs} sessions, ${te} troll events.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
