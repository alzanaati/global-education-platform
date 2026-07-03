// @ts-check
/**
 * Local PostgreSQL manager for environments without Docker. Uses
 * `embedded-postgres` (a bundled native Postgres 18 binary) to run a real
 * server, so Prisma migrations, seeds, and E2E tests work end-to-end.
 *
 * Usage:
 *   node scripts/dev-db.mjs start   # initialise (first run) + start server
 *   node scripts/dev-db.mjs stop    # stop the server
 *   node scripts/dev-db.mjs status  # print whether it is reachable
 *
 * Data persists under .docker-data/embedded-postgres (git-ignored). Connection
 * parameters mirror the defaults in .env.example.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Optional local-only dependency (not part of the app or its tests, and not
// installed in production/CI builds). Install on demand for the no-Docker flow:
//   npm i -D -w @gep/api embedded-postgres
let EmbeddedPostgres;
try {
  ({ default: EmbeddedPostgres } = await import('embedded-postgres'));
} catch {
  console.error(
    'Local dev DB helper requires `embedded-postgres`.\n' +
      'Install it once:  npm i -D -w @gep/api embedded-postgres\n' +
      '(Or run a real Postgres via docker/docker-compose.dev.yml.)',
  );
  process.exit(1);
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const dataDir = join(root, '.docker-data', 'embedded-postgres');

const config = {
  databaseDir: dataDir,
  user: process.env.POSTGRES_USER ?? 'gep',
  password: process.env.POSTGRES_PASSWORD ?? 'gep',
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  persistent: true,
};

const DB_NAME = process.env.POSTGRES_DB ?? 'gep';

async function start() {
  const pg = new EmbeddedPostgres(config);
  const firstRun = !existsSync(join(dataDir, 'PG_VERSION'));

  if (firstRun) {
    console.log('Initialising a fresh PostgreSQL data directory…');
    await pg.initialise();
  }

  console.log(`Starting PostgreSQL on port ${config.port}…`);
  await pg.start();

  // Ensure the application database exists (createDatabase is idempotent-ish).
  try {
    await pg.createDatabase(DB_NAME);
    console.log(`Created database "${DB_NAME}".`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/already exists/i.test(message)) {
      console.log(`Database "${DB_NAME}" already exists.`);
    } else {
      throw err;
    }
  }

  console.log('PostgreSQL is up and running.');
  console.log(
    `  DATABASE_URL=postgresql://${config.user}:${config.password}@localhost:${config.port}/${DB_NAME}?schema=public`,
  );
}

async function stop() {
  const pg = new EmbeddedPostgres(config);
  await pg.stop();
  console.log('PostgreSQL stopped.');
}

const command = process.argv[2] ?? 'start';
try {
  if (command === 'start') await start();
  else if (command === 'stop') await stop();
  else {
    console.error(`Unknown command: ${command}. Use start | stop.`);
    process.exit(1);
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
