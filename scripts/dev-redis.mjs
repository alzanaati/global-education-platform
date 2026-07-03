// @ts-check
/**
 * Local Redis for environments without Docker. Uses `redis-memory-server`
 * (bundled native Redis binary) on a fixed port so the API, queues, and E2E
 * tests can connect. Stays alive until the process is terminated.
 *
 * Usage: node scripts/dev-redis.mjs [port]
 */
import { RedisMemoryServer } from 'redis-memory-server';

const port = Number(process.argv[2] ?? process.env.REDIS_PORT ?? 6379);

const server = new RedisMemoryServer({ instance: { port } });

const host = await server.getHost();
const boundPort = await server.getPort();
console.log(`Redis is up on ${host}:${boundPort}`);

// Keep the process (and thus the server) alive until killed.
const shutdown = async () => {
  console.log('Stopping Redis…');
  await server.stop();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
setInterval(() => {
  // heartbeat to keep the event loop busy
}, 1 << 30);
