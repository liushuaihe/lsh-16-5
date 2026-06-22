import initSqlJs, { type Database } from "sql.js"
import path from "path"
import fs from "fs"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let db: Database

const DB_PATH = path.join(__dirname, "..", "data", "marketplace.db")

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  balance INTEGER NOT NULL DEFAULT 10000,
  createdAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  rarity TEXT NOT NULL CHECK(rarity IN ('N','R','SR','SSR')),
  basePrice INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS user_cards (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id),
  cardId TEXT NOT NULL REFERENCES cards(id),
  listed INTEGER NOT NULL DEFAULT 0,
  acquiredAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK(type IN ('buy','sell')),
  cardId TEXT NOT NULL REFERENCES cards(id),
  price INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  remainingQuantity INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('PENDING','MATCHED','SETTLING','SETTLED','FAILED','CANCELLED')),
  createdAt INTEGER NOT NULL,
  cooldownUntil INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  buyOrderId TEXT NOT NULL REFERENCES orders(id),
  sellOrderId TEXT NOT NULL REFERENCES orders(id),
  cardId TEXT NOT NULL REFERENCES cards(id),
  price INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  createdAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS pity_counters (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id),
  packId TEXT NOT NULL,
  srCount INTEGER NOT NULL DEFAULT 0,
  ssrCount INTEGER NOT NULL DEFAULT 0
);
`

const SEED_CARDS = `
INSERT OR IGNORE INTO cards (id, name, rarity, basePrice) VALUES
  ('card_001_n', '烈焰龙', 'N', 200),
  ('card_001_r', '烈焰龙', 'R', 800),
  ('card_001_sr', '烈焰龙', 'SR', 2000),
  ('card_001', '烈焰龙', 'SSR', 5000),
  ('card_002_n', '暗影刺客', 'N', 180),
  ('card_002_r', '暗影刺客', 'R', 720),
  ('card_002_sr', '暗影刺客', 'SR', 1800),
  ('card_002', '暗影刺客', 'SSR', 4500),
  ('card_003_n', '圣光骑士', 'N', 160),
  ('card_003_r', '圣光骑士', 'R', 640),
  ('card_003', '圣光骑士', 'SR', 2000),
  ('card_003_sr2', '圣光骑士', 'SSR', 5200),
  ('card_004_n', '冰霜法师', 'N', 150),
  ('card_004_r', '冰霜法师', 'R', 600),
  ('card_004', '冰霜法师', 'SR', 1800),
  ('card_004_sr2', '冰霜法师', 'SSR', 4800),
  ('card_005_n', '森林游侠', 'N', 140),
  ('card_005_r', '森林游侠', 'R', 560),
  ('card_005', '森林游侠', 'SR', 1500),
  ('card_005_sr2', '森林游侠', 'SSR', 4200),
  ('card_006_n', '铁盾战士', 'N', 120),
  ('card_006', '铁盾战士', 'R', 800),
  ('card_006_sr', '铁盾战士', 'SR', 2200),
  ('card_006_sr2', '铁盾战士', 'SSR', 5500),
  ('card_007_n', '风行猎手', 'N', 110),
  ('card_007', '风行猎手', 'R', 700),
  ('card_007_sr', '风行猎手', 'SR', 1900),
  ('card_007_sr2', '风行猎手', 'SSR', 4900),
  ('card_008_n', '地灵术士', 'N', 100),
  ('card_008', '地灵术士', 'R', 600),
  ('card_008_sr', '地灵术士', 'SR', 1700),
  ('card_008_sr2', '地灵术士', 'SSR', 4500),
  ('card_009', '见习学徒', 'N', 200),
  ('card_009_r', '见习学徒', 'R', 750),
  ('card_009_sr', '见习学徒', 'SR', 1950),
  ('card_009_sr2', '见习学徒', 'SSR', 4700),
  ('card_010', '村庄守卫', 'N', 150),
  ('card_010_r', '村庄守卫', 'R', 650),
  ('card_010_sr', '村庄守卫', 'SR', 1750),
  ('card_010_sr2', '村庄守卫', 'SSR', 4400),
  ('card_011', '流浪商人', 'N', 100),
  ('card_011_r', '流浪商人', 'R', 550),
  ('card_011_sr', '流浪商人', 'SR', 1550),
  ('card_011_sr2', '流浪商人', 'SSR', 4000),
  ('card_012_n', '深渊领主', 'N', 250),
  ('card_012_r', '深渊领主', 'R', 1000),
  ('card_012_sr', '深渊领主', 'SR', 2500),
  ('card_012', '深渊领主', 'SSR', 6000);
`

const SEED_USERS = `
INSERT OR IGNORE INTO users (id, username, balance, createdAt) VALUES
  ('user_001', 'TraderAlice', 50000, 0),
  ('user_002', 'CardHunter', 50000, 0),
  ('user_003', 'PackLover', 50000, 0);
`

function saveToFile(database: Database) {
  const data = database.export()
  const buffer = Buffer.from(data)
  const dir = path.dirname(DB_PATH)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  fs.writeFileSync(DB_PATH, buffer)
}

export async function initDB(): Promise<Database> {
  const SQL = await initSqlJs()

  const dir = path.dirname(DB_PATH)
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH)
    db = new SQL.Database(fileBuffer)
  } else {
    db = new SQL.Database()
    db.run(SCHEMA)
    db.run(SEED_CARDS)
    db.run(SEED_USERS)
    saveToFile(db)
  }

  return db
}

export function getDB(): Database {
  if (!db) throw new Error("Database not initialized")
  return db
}

export function persist(): void {
  if (db) saveToFile(db)
}

export function query<T = Record<string, unknown>>(sql: string, params?: unknown[]): T[] {
  const database = getDB()
  const stmt = database.prepare(sql)
  if (params) stmt.bind(params)
  const results: T[] = []
  while (stmt.step()) {
    results.push(stmt.getAsObject() as T)
  }
  stmt.free()
  return results
}

export function run(sql: string, params?: unknown[]): void {
  const database = getDB()
  database.run(sql, params)
}

export function transaction<T>(fn: () => T): T {
  const database = getDB()
  database.run("BEGIN TRANSACTION")
  try {
    const result = fn()
    database.run("COMMIT")
    persist()
    return result
  } catch (err) {
    try { database.run("ROLLBACK") } catch {}
    console.error("Transaction failed:", err)
    throw err
  }
}
