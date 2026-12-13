// Test and loopback harness ONLY. This is not a production D1 implementation.
// Use real SQLite semantics, including transactions, indexes and constraints.
import { DatabaseSync } from 'node:sqlite';
import { migrations } from './build-worker.mjs';

export function localD1() {
  const db = new DatabaseSync(':memory:');
  for (const [, sql] of migrations()) db.exec(sql);
  return {
    close() { db.close(); },
    prepare(sql) {
      const statement = db.prepare(sql);
      return {
        bind(...args) {
          return {
            first: () => statement.get(...args) ?? null,
            all: () => ({ results: statement.all(...args) }),
            run: () => ({ success: true, meta: statement.run(...args) })
          };
        }
      };
    },
    async batch(statements) {
      db.exec('BEGIN');
      try {
        const results = statements.map(s => s.run());
        db.exec('COMMIT');
        return results;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    }
  };
}
