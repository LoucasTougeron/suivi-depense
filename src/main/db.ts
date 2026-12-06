import Database from 'better-sqlite3'
import { DEFAULT_ACCOUNT, DEFAULT_CATEGORIES } from '@shared/defaults'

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
  },
  // v2 : comptes / moyens de paiement, épargnes, objectifs et crédits.
  (db) => {
    db.exec(`
      CREATE TABLE accounts (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT    NOT NULL,
        kind        TEXT    NOT NULL DEFAULT 'checking',
        color       TEXT    NOT NULL,
        sort_order  INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE savings (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        name             TEXT    NOT NULL,
        color            TEXT    NOT NULL,
        initial_balance  INTEGER NOT NULL DEFAULT 0,
        monthly          INTEGER,
        sort_order       INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE goals (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT    NOT NULL,
        target      INTEGER NOT NULL CHECK (target > 0),
        deadline    TEXT,
        saving_id   INTEGER REFERENCES savings(id) ON DELETE SET NULL,
        saved       INTEGER NOT NULL DEFAULT 0,
        sort_order  INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE debts (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        name             TEXT    NOT NULL,
        color            TEXT    NOT NULL,
        amount           INTEGER NOT NULL CHECK (amount > 0),
        remaining_start  INTEGER NOT NULL,
        rate             REAL    NOT NULL DEFAULT 0,
        monthly_payment  INTEGER NOT NULL,
        sort_order       INTEGER NOT NULL DEFAULT 0
      );

      -- Un mouvement lié à une épargne ou à un crédit disparaît avec lui ; un compte supprimé le laisse sans compte.
      ALTER TABLE transactions ADD COLUMN account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL;
      ALTER TABLE transactions ADD COLUMN saving_id  INTEGER REFERENCES savings(id)  ON DELETE CASCADE;
      ALTER TABLE transactions ADD COLUMN debt_id    INTEGER REFERENCES debts(id)    ON DELETE CASCADE;
      ALTER TABLE recurring    ADD COLUMN account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL;
      ALTER TABLE recurring    ADD COLUMN saving_id  INTEGER REFERENCES savings(id)  ON DELETE CASCADE;
      ALTER TABLE recurring    ADD COLUMN debt_id    INTEGER REFERENCES debts(id)    ON DELETE CASCADE;
    `)
    // Les mouvements existants sont rattachés au compte par défaut.
    const info = db
      .prepare('INSERT INTO accounts (name, kind, color, sort_order) VALUES (?, ?, ?, 0)')
      .run(DEFAULT_ACCOUNT.name, DEFAULT_ACCOUNT.kind, DEFAULT_ACCOUNT.color)
    db.prepare('UPDATE transactions SET account_id = ?').run(info.lastInsertRowid)
    db.prepare('UPDATE recurring SET account_id = ?').run(info.lastInsertRowid)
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
