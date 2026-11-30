import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { createDb } from './client.ts';
import { createStore, type Store } from './repo.ts';

export async function openStore(url: string, authToken?: string): Promise<Store> {
  const db = createDb(url, authToken);
  const migrationsFolder = fileURLToPath(new URL('../migrations', import.meta.url));
  await migrate(db, { migrationsFolder });
  const store = createStore(db);
  await store.seed();
  return store;
}

export { createDb, type Db } from './client.ts';
export { createStore, newId, type Store } from './repo.ts';
export * from './schema.ts';
