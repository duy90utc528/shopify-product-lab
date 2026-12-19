// SQLite adapter for tests and the single-user loopback workspace.
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { migrations } from './build-worker.mjs';

function transaction(db, run) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = run();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try { db.exec('ROLLBACK'); } catch { /* SQLite may already have rolled back. */ }
    throw err;
  }
}

const ledger = 'CREATE TABLE IF NOT EXISTS onelab_local_migrations (name TEXT PRIMARY KEY NOT NULL, checksum TEXT NOT NULL)';
const normalizeSql = sql => sql.replace(/\r\n/g, '\n');
function migrationFiles() {
  return new Map(migrations().map(([name, sql]) => [name, {
    sql, checksum: createHash('sha256').update(normalizeSql(sql)).digest('hex')
  }]));
}

function appliedMigrations(db, files) {
  const applied = new Map(db.prepare('SELECT name, checksum FROM onelab_local_migrations').all().map(row => [row.name, row.checksum]));
  for (const [name, checksum] of applied) {
    if (files.get(name)?.checksum !== checksum) throw Error('The local database requires the matching OneLab migrations.');
  }
  if ([...files.keys()].slice(0, applied.size).some(name => !applied.has(name))) {
    throw Error('The local database has a gap in its migration history.');
  }
  return applied;
}

function migrate(db) {
  const files = migrationFiles();
  transaction(db, () => {
    db.exec(ledger);
    const applied = appliedMigrations(db, files);
    const insert = db.prepare('INSERT INTO onelab_local_migrations (name, checksum) VALUES (?, ?)');
    for (const [name, { sql, checksum }] of files) {
      if (applied.has(name)) continue;
      db.exec(sql);
      insert.run(name, checksum);
    }
  });
}
const snapshot = (db, file) => db.prepare('VACUUM INTO ?').run(file);

function schema(db) {
  const query = `SELECT type, name, tbl_name, sql FROM sqlite_schema WHERE name NOT GLOB 'sqlite_*' ORDER BY type, name`;
  return JSON.stringify(db.prepare(query).all().map(row => ({ ...row, sql: row.sql == null ? null : normalizeSql(row.sql) })));
}

function verifyLocalSnapshot(file) {
  const db = new DatabaseSync(file, { readOnly: true, allowExtension: false });
  try {
    db.exec('PRAGMA trusted_schema = OFF');
    if (db.prepare('PRAGMA integrity_check(1)').get().integrity_check !== 'ok') throw Error('The SQLite backup failed its integrity check.');
    const files = migrationFiles();
    const applied = appliedMigrations(db, files);
    if (!applied.size) throw Error('The backup has no OneLab migration history.');
    const reference = new DatabaseSync(':memory:');
    try {
      reference.exec(ledger);
      for (const [name, { sql }] of files) if (applied.has(name)) reference.exec(sql);
      if (schema(db) !== schema(reference)) throw Error('The backup schema differs from the OneLab migrations.');
    } finally { reference.close(); }
  } finally { db.close(); }
}

export function copyLocalSnapshot(source, destination) {
  verifyLocalSnapshot(source);
  const db = new DatabaseSync(source, { readOnly: true, allowExtension: false });
  try {
    db.exec('PRAGMA trusted_schema = OFF; PRAGMA busy_timeout = 5000');
    snapshot(db, destination);
  } finally { db.close(); }
  const restored = new DatabaseSync(destination, { allowExtension: false });
  try {
    restored.exec('PRAGMA trusted_schema = OFF');
    migrate(restored);
  } finally { restored.close(); }
  verifyLocalSnapshot(destination);
}

export function localD1(location = ':memory:') {
  const db = new DatabaseSync(location);
  try {
    db.exec('PRAGMA busy_timeout = 5000');
    migrate(db);
  } catch (err) {
    db.close();
    throw err;
  }
  return {
    close() { db.close(); },
    snapshot(file) { snapshot(db, file); },
    transaction(run) { return transaction(db, run); },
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
      return transaction(db, () => statements.map(s => s.run()));
    }
  };
}
