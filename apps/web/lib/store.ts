import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { makeEyocodeId } from "../../../packages/core/src/id/eyocode_id";

let connection: DatabaseSync | undefined;
function db() {
  if (connection) return connection;
  const dir = process.env.EYOCODE_DATA_DIR || path.resolve(".data");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const sql = new DatabaseSync(path.join(dir, "studio.sqlite"));
  sql.exec(`PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS links (
      id TEXT PRIMARY KEY, url TEXT UNIQUE NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP, disabled INTEGER NOT NULL DEFAULT 0
    )`);
  connection = sql;
  return sql;
}
export function storeGetUrlById(id: string) {
  return db().prepare("SELECT url FROM links WHERE id=? AND disabled=0").get(id)
    ?.url as string | undefined;
}
export function createLink(url: string) {
  const sql = db();
  for (let i = 0; i < 5; i++) {
    sql
      .prepare("INSERT OR IGNORE INTO links(id,url) VALUES(?,?)")
      .run(makeEyocodeId(randomBytes(8)), url);
    const row = sql
      .prepare("SELECT id,disabled FROM links WHERE url=?")
      .get(url);
    if (row) return row.disabled ? null : String(row.id);
  }
  throw new Error("Could not allocate ID");
}
export function ready() {
  db().prepare("SELECT id FROM links LIMIT 1").get();
}
