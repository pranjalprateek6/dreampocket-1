import path from 'node:path';
import { createApp } from '../../server/app.ts';
import { openPglite } from '../../server/db/client.ts';
import { migrate } from '../../server/db/migrate.ts';
import { seed } from '../../server/db/seed.ts';

const db = await openPglite();
await migrate(db);
await seed(db);
// Every test signs in from one address, so the login limiter is off here. tests/server covers it.
createApp(db, { rateLimit: false, staticDir: path.resolve('dist') }).listen(Number(process.env.E2E_PORT));
