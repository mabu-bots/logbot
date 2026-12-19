import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Logger } from "./logger.js";
import { createLogger } from "./logger.js";

// ------------------------------------------------------------
// Startup backup and integrity checks for logbot.db. The database
// format is unchanged from the previous implementation, so an
// existing production database opens unconverted.
// ------------------------------------------------------------

// ==================
// 1. 定数
// ==================
export const DB_FILE_NAME = "logbot.db";

// =====================================
// 2. 起動時バックアップと整合性チェック
// =====================================

export interface DatabaseIntegrityResult {
  exists: boolean;
  ok: boolean;
  result: string;
}

// ------------------------------------------------------------
// 🕐 タイムスタンプ形式（例：20261123T010203Z）
// 📝 バックアップのディレクトリ名が文字列ソートで時系列順に並ぶ
// ------------------------------------------------------------
export function backupTimestamp(date = new Date()): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

// ----------------------------------------------------
// 🔍 DB ファイルの整合性チェック（読み取り専用で開く）
// ----------------------------------------------------
export function integrityCheckDatabaseFile(dbPath: string): DatabaseIntegrityResult {
  if (!existsSync(dbPath)) return { exists: false, ok: true, result: "new database" };
  let db: DatabaseSync | null = null;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    const row = db.prepare("PRAGMA integrity_check").get() as
      { integrity_check?: string } | undefined;
    const result = row?.integrity_check ?? "unknown";
    return { exists: true, ok: result === "ok", result };
  } catch (error) {
    return {
      exists: true,
      ok: false,
      result: error instanceof Error ? error.message : String(error),
    };
  } finally {
    db?.close();
  }
}

// ------------------------------------------------------------
// 💾 書き込み用に開く前に DB を backups/<タイムスタンプ>/ へコピーする
// 📝 WAL を先にチェックポイントしてコピーを自己完結させる。
// チェックポイントに失敗した場合は -wal / -shm のサイドカーも一緒にコピーする。
// ------------------------------------------------------------
export function backupDatabaseFile(
  dbPath: string,
  backupDir: string,
  timestamp: string,
  logger: Logger = createLogger(),
): string | null {
  if (!existsSync(dbPath)) return null;

  const directory = join(backupDir, timestamp);
  mkdirSync(directory, { recursive: true });

  let checkpointed = false;
  try {
    const db = new DatabaseSync(dbPath);
    try {
      db.exec("PRAGMA busy_timeout = 5000");
      db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
      checkpointed = true;
    } finally {
      db.close();
    }
  } catch (error) {
    logger.warn(
      `logbot.db WAL checkpoint failed; backing up sidecar files as-is: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  const destination = join(directory, DB_FILE_NAME);
  copyFileSync(dbPath, destination);
  if (!checkpointed) {
    for (const suffix of ["-wal", "-shm"]) {
      const sidecar = `${dbPath}${suffix}`;
      if (existsSync(sidecar)) copyFileSync(sidecar, `${destination}${suffix}`);
    }
  }
  return destination;
}

// ------------------------------------------------------------
// 🧹 古いバックアップ世代を削除する（保持世代数を超えた分だけ）
// ------------------------------------------------------------
export function pruneDatabaseBackups(backupDir: string, retention: number): void {
  if (!existsSync(backupDir)) return;
  const dirs = readdirSync(backupDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .reverse();
  for (const dir of dirs.slice(retention)) {
    rmSync(join(backupDir, dir), { recursive: true, force: true });
  }
}
