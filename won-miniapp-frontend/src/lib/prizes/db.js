import Database from "better-sqlite3";

let dbInstance = null;
let migrated = false;

const createPrizesTableSQL = `
CREATE TABLE IF NOT EXISTS prizes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  map INTEGER,
  row INTEGER,
  col INTEGER,
  takenByFid INTEGER,
  prizeType INTEGER,
  prizeRarity INTEGER,
  availableTokens TEXT,
  openedAt INTEGER DEFAULT 0
);`;

const createTokenBalancesTableSQL = `
CREATE TABLE IF NOT EXISTS tokenBalances (
  address TEXT PRIMARY KEY,
  balance TEXT
);
`

const createFreeOpensTableSQL = `
CREATE TABLE IF NOT EXISTS freeOpens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fid INTEGER NOT NULL,
  openedAt INTEGER NOT NULL
);
`;

const createFreeOpensIndexSQL = `
CREATE INDEX IF NOT EXISTS idx_freeOpens_fid ON freeOpens (fid, openedAt DESC);
`;

const createPrizesIndexSQL = `
CREATE INDEX IF NOT EXISTS idx_prizes_map_row_col ON prizes (map, row, col, id DESC);
`;

function ensureDb() {
  const DB_PATH = process.env.DB_PATH ?? "";

  if (!DB_PATH) {
    throw new Error("DB_PATH is not set");
  }

  if (!dbInstance) {
    dbInstance = new Database(DB_PATH);
    // Enable WAL mode for better concurrent read performance
    dbInstance.pragma("journal_mode = WAL");
    // Optimize for performance
    dbInstance.pragma("synchronous = NORMAL");
    dbInstance.pragma("cache_size = -64000"); // 64MB cache
  }
  if (!migrated) {
    dbInstance.exec(createPrizesTableSQL);
    dbInstance.exec(createTokenBalancesTableSQL);
    dbInstance.exec(createFreeOpensTableSQL);
    dbInstance.exec(createPrizesIndexSQL);
    dbInstance.exec(createFreeOpensIndexSQL);
    migrated = true;
  }
  return dbInstance;
}

export function getPrizesDb() {
  return ensureDb();
}
