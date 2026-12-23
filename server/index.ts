import path from 'node:path';
import { createApp } from './app.ts';
import { config } from './config.ts';
import { migrate } from './db/migrate.ts';
import { explainConnection, openDatabase } from './db/open.ts';
import { seed } from './db/seed.ts';
import { runScheduler } from './services/overview.ts';

const db = await openDatabase().then(async (opened) => {
  await migrate(opened);
  await seed(opened);
  return opened;
}).catch((error: unknown) => {
  console.error(explainConnection(error, config.databaseUrl) ?? error);
  process.exit(1);
});

const app = createApp(db, { staticDir: path.resolve('dist') });
const server = app.listen(config.port, (error) => {
  if (error) {
    console.error(`Port ${config.port} is not available:`, error.message);
    process.exit(1);
  }
  console.log(`DreamPocket API on http://localhost:${config.port} using ${db.kind === 'pglite' ? 'embedded PostgreSQL' : 'PostgreSQL'}`);
});

let sweeping = false;
const timer = setInterval(async () => {
  if (sweeping) return;
  sweeping = true;
  await runScheduler(db).catch((error) => console.error('Scheduler failed:', error));
  sweeping = false;
}, 60_000);

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  clearInterval(timer);
  server.close();
  server.closeAllConnections();
  await db.close();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
