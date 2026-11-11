import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  openPersistentTaskRepository,
  openSqliteTaskRepository,
  type SqliteDriver,
  type SqlValue,
  type TaskRepository,
} from '@do/data';

/**
 * The one place that knows which storage adapter this platform gets.
 *
 * - iOS / Android: SQLite, where the five-slot rule is enforced in SQL.
 * - Web: SQLite on web needs a WASM asset pipeline; a JSON snapshot over
 *   localStorage has the same port and no build complexity. The contract test
 *   in `@do/data` runs against both.
 */
export async function openRepository(): Promise<TaskRepository> {
  if (Platform.OS === 'web') {
    return openPersistentTaskRepository({ storage: AsyncStorage });
  }

  const SQLite = await import('expo-sqlite');
  const db = await SQLite.openDatabaseAsync('do.db');

  const driver: SqliteDriver = {
    execAsync: (sql) => db.execAsync(sql),
    runAsync: async (sql, ...params: SqlValue[]) => {
      const result = await db.runAsync(sql, ...params);
      return { changes: Number(result.changes) };
    },
    getAllAsync: <T,>(sql: string, ...params: SqlValue[]) => db.getAllAsync<T>(sql, ...params),
    getFirstAsync: <T,>(sql: string, ...params: SqlValue[]) => db.getFirstAsync<T>(sql, ...params),
  };

  return openSqliteTaskRepository({ db: driver });
}
