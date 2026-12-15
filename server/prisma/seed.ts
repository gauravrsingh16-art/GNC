import { PrismaClient } from '@prisma/client';
import { LEVELS } from '../../shared/levels';

const prisma = new PrismaClient();

// Writes the levels only. Players and saved runs are never touched, so this is safe to run again.
async function main() {
  for (const { number, name, layout, enemyCount, enemySpeed } of LEVELS) {
    const data = { name, layout, enemyCount, enemySpeed };
    await prisma.level.upsert({ where: { number }, update: data, create: { number, ...data } });
  }
  console.log(`Seeded ${LEVELS.length} levels.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
