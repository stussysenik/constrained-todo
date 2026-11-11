import type { SqliteDriver } from './sqlite';

export interface Migration {
  readonly id: string;
  readonly sql: string;
}

/**
 * Append-only. Never edit an applied migration: add a new one. The schema is
 * designed for a future sync layer (client-generated ids, `updated_at`) even
 * though the app is local-first today.
 */
export const MIGRATIONS: readonly Migration[] = [
  {
    id: '0001_init',
    sql: `
      CREATE TABLE IF NOT EXISTS tasks (
        id          TEXT    PRIMARY KEY NOT NULL,
        title       TEXT    NOT NULL,
        status      TEXT    NOT NULL CHECK (status IN ('active', 'done', 'abandoned')),
        created_at  INTEGER NOT NULL,
        resolved_at INTEGER,
        position    INTEGER NOT NULL DEFAULT 0,
        updated_at  INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS tasks_status_position ON tasks (status, position);
      CREATE INDEX IF NOT EXISTS tasks_resolved_at ON tasks (resolved_at DESC);
      CREATE UNIQUE INDEX IF NOT EXISTS tasks_one_active_per_position
        ON tasks (position) WHERE status = 'active';
    `,
  },
];

/**
 * Applies pending migrations in order, each inside its own transaction, and
 * records them. Re-running on an up-to-date database is a no-op.
 */
export async function migrate(db: SqliteDriver, migrations: readonly Migration[] = MIGRATIONS): Promise<string[]> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id         TEXT PRIMARY KEY NOT NULL,
      applied_at INTEGER NOT NULL
    );
  `);

  const applied = new Set(
    (await db.getAllAsync<{ id: string }>('SELECT id FROM schema_migrations')).map((row) => row.id),
  );
  const ran: string[] = [];

  for (const migration of migrations) {
    if (applied.has(migration.id)) continue;
    await db.execAsync('BEGIN IMMEDIATE');
    try {
      await db.execAsync(migration.sql);
      await db.runAsync('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)', migration.id, Date.now());
      await db.execAsync('COMMIT');
      ran.push(migration.id);
    } catch (error) {
      await db.execAsync('ROLLBACK');
      throw error;
    }
  }

  return ran;
}
