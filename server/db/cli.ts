import fs from 'node:fs/promises';
import { config } from '../config.ts';
import { migrate } from './migrate.ts';
import { explainConnection, openDatabase } from './open.ts';
import { seed } from './seed.ts';

const command = process.argv[2];

if (command === 'reset') {
  // Dropping a shared database by accident is not recoverable, so this only touches the embedded one.
  if (config.databaseUrl) {
    console.error('db:reset only clears the embedded database. DATABASE_URL is set, so drop and recreate that database yourself.');
    process.exit(1);
  }
  await fs.rm(config.pgliteDir, { recursive: true, force: true });
  console.log('Embedded database cleared.');
} else if (command !== 'migrate' && command !== 'seed') {
  console.error('Usage: cli.ts migrate | seed | reset');
  process.exit(1);
}

try {
  const db = await openDatabase();
  const applied = await migrate(db);
  console.log(applied.length ? `Applied ${applied.join(', ')}` : 'The schema is up to date.');
  if (command !== 'migrate') {
    await seed(db);
    console.log('Sample data is ready.');
  }
  await db.close();
} catch (error) {
  console.error(explainConnection(error, config.databaseUrl) ?? error);
  process.exit(1);
}
