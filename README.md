# Maze Chase: Troll Mode

A browser maze game. Collect every item in three mazes while enemies hunt you down and the game itself lies to you. It can always be won.

## Setup

Requires Node 20 or newer.

```
npm run setup   # installs everything, creates the SQLite database, adds the levels
npm run dev     # API on http://localhost:4000, game on http://localhost:5173
```

Other scripts: `npm run typecheck`, `npm run build`, and `npm run db:seed --prefix server` to reload the levels after editing them (saved runs are kept).

## Controls

| Input | Action |
| --- | --- |
| Arrow keys or WASD | Move. Press early to queue the next turn |
| Esc or P | Pause and resume |
| Shift+B | Jump to the boss for practice. These runs are not saved |
| On-screen D-pad | Move on touch screens |

## Rules

- Coins are worth 10 points, power gems 50.
- Getting caught costs one of your 3 lives and resets positions. You blink for 1.5 seconds and cannot be caught while you do.
- Collect every item to finish a level. After level 3 comes the Troll King: collect power cores to bring his health to 0 and win.
- From 50% health he throws fireballs. From 25% he is 15% faster and slams the ground. Leave the red circle before it closes. Lose all 3 lives and the run is over.
- Finished runs are saved automatically. Quitting from the pause menu discards the run.

| Level | Enemies | Enemy speed (player is 6.6 tiles per second) |
| --- | --- | --- |
| 1. The Warm Up | 1 | 4.2 |
| 2. Double Trouble | 2 | 4.35 |
| 3. Troll Bridge | 3 | 4.4 |

## Trolls

| Id | What it does | Trigger |
| --- | --- | --- |
| `fake-gem` | One gem per level reverses your controls for 5s | onPickup |
| `fake-speed` | A glowing boost speeds up the enemies for 5s | onPickup |
| `runaway-coin` | The last coin runs away until cornered | onNearWin |
| `fake-win` | Shows "You Win", then adds one more coin. Once per level | onNearWin |
| `fake-wall` | Three wall tiles in a slightly different shade can be walked through | onLevelStart |
| `invisible-wall` | One floor tile stops you once, then shows itself and lets you pass | onLevelStart |
| `sleeping-enemy` | An enemy sleeps 3s, then sprints at double speed for 2s | onTimer |
| `screen-flip` | The maze turns upside down for 4s. Once per level | onTimer |
| `lying-hud` | Shows 1 life or a draining score, then corrects itself | onTimer |
| `fake-game-over` | Shows "Game Over" while you still have lives | onDeath |
| `moving-play-button` | The Play button dodges the cursor twice | onUI |
| `pause-swap` | Resume and Quit swap places on first hover | onUI |
| `fake-loading` | Loading stalls at 99% for 1.5s | onUI |
| `troll-toggle` | "Disable Troll Mode" turns itself back on | onUI |
| `fake-defeat` | The boss falls, then gets back up with 10% health and one more core appears. Once per fight | onNearWin |
| `decoy-core` | One power core per fight is fake and reverses your controls for 3s | onPickup |
| `boss-taunts` | The boss comments on your performance every 10s | onLevelStart |

Fairness rules in the code:

- Only one timed gameplay troll runs at a time, and all of them end when you lose a life.
- Boosted enemies stay slightly slower than you.
- Screen flips, sprints and the invisible wall only start when no enemy is close.
- The runaway coin is slower than you and gives up after 14 seconds.
- Quit asks for confirmation, so the swapped buttons cannot end a run by accident.

### Adding a troll

1. Create a file in `client/src/game/trolls/list/` that exports a `Troll` (see `trolls/types.ts`).
2. Add it to the array in `client/src/game/trolls/registry.ts`.

Counting, the toast, saving and the profile chart pick it up automatically. The API accepts any well-formed troll id.

## API

Success responses are `{ "ok": true, "data": ... }`. Errors are `{ "ok": false, "error": { "message", "details" } }`.

| Route | Purpose |
| --- | --- |
| `POST /api/players` | Get or create a player. Body: `{ username }` |
| `GET /api/players/:id` | Totals: games, best score, wins, highest level, times trolled, count per troll |
| `GET /api/players/:id/history` | Last 50 runs, newest first |
| `GET /api/levels` | Level layouts and enemy settings |
| `POST /api/sessions` | Save a run with its `trollEvents` array. Impossible values return 422 |
| `GET /api/leaderboard?period=today\|week\|all` | Top 20 runs by score |
| `GET /api/stats/global` | Games, players, wins, top score, trolls fired, most common troll |

## Database

SQLite through Prisma, stored in `server/prisma/dev.db`.

- **Player**: id, username (unique), createdAt
- **Level**: id, number (unique), name, layout, enemyCount, enemySpeed
- **GameSession**: id, playerId, score, levelReached, itemsCollected, livesLeft, durationSec, won, timesTrolled, bossReached, bossDefeated, bossTimeSec (null if the boss was not reached), createdAt
- **TrollEvent**: id, sessionId, trollId, createdAt

The seed only writes the 3 levels. Every player, score and statistic in the app comes from real games.

Level layouts live in `shared/levels.ts`. After editing them, run `npx tsx prisma/verify-levels.ts` inside `server` to check that every tile is reachable, then reseed.

## Structure

```
shared/            types and level layouts used by both sides
server/prisma/     schema, seed, level check
server/src/        Express app, routes, error handling
client/src/game/   Phaser scene, grid and BFS, typed event bus, trolls
client/src/pages/  Home, Play, Leaderboard, Profile, Settings
```
