import Database from 'better-sqlite3'
import { DEFAULT_CATEGORIES } from '@shared/defaults'

export type DB = Database.Database

/** Migrations versionnées via PRAGMA user_version. Ne jamais modifier une migration publiée : en ajouter une. */
const MIGRATIONS: ((db: DB) => void)[] = [
  (db) => {
    db.exec(`
      CREATE TABLE categories (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT    NOT NULL,
        color       TEXT    NOT NULL,
        icon        TEXT    NOT NULL,
        budget      INTEGER,
        sort_order  INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE recurring (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        type            TEXT    NOT NULL CHECK (type IN ('expense', 'income')),
        amount          INTEGER NOT NULL CHECK (amount > 0),
        category_id     INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        note            TEXT    NOT NULL DEFAULT '',
        day_of_month    INTEGER NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
        start_month     TEXT    NOT NULL,
        last_generated  TEXT,
        active          INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE transactions (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        type          TEXT    NOT NULL CHECK (type IN ('expense', 'income')),
        amount        INTEGER NOT NULL CHECK (amount > 0),
        category_id   INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        date          TEXT    NOT NULL,
        note          TEXT    NOT NULL DEFAULT '',
        recurring_id  INTEGER REFERENCES recurring(id) ON DELETE SET NULL,
        created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX idx_transactions_date ON transactions(date);

      CREATE TABLE settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `)
    const insert = db.prepare('INSERT INTO categories (name, color, icon, budget, sort_order) VALUES (?, ?, ?, ?, ?)')
    DEFAULT_CATEGORIES.forEach((c, i) => insert.run(c.name, c.color, c.icon, c.budget, i))
  }
]

export function migrate(db: DB): void {
  const version = db.pragma('user_version', { simple: true }) as number
  for (let v = version; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      MIGRATIONS[v](db)
      db.pragma(`user_version = ${v + 1}`)
    })()
  }
}

export function openDatabase(file: string): DB {
  const db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate(db)
  return db
}
