import initSqlJs, { type Database as SqlDatabase, type SqlJsStatic, type SqlValue } from "sql.js";
import {
  accessSync,
  closeSync,
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync
} from "node:fs";
import { dirname, resolve } from "node:path";
import { env } from "../config/env.js";
import { defaultSettings, schemaSql } from "./schema.js";

type BindParams = Record<string, unknown> | unknown[] | unknown;

let sqlModule: SqlJsStatic | undefined;
let db: PolyDatabase | undefined;
let initPromise: Promise<void> | undefined;
let dbLock: { file: string; fd: number } | undefined;
let lastDatabaseError: string | undefined;

export function databasePath(): string {
  const value = env.DATABASE_URL;
  if (value.startsWith("file:")) {
    return resolve(process.cwd(), value.replace("file:", ""));
  }
  if (value.startsWith("postgres://") || value.startsWith("postgresql://")) {
    throw new Error("PostgreSQL URL detected. Add a Postgres adapter before using this DATABASE_URL.");
  }
  return resolve(process.cwd(), value);
}

export async function initDatabase(): Promise<void> {
  if (db) return;
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const file = databasePath();
    mkdirSync(dirname(file), { recursive: true });
    acquireDatabaseLock(file);
    sqlModule = sqlModule ?? (await initSqlJs());
    const initialData = existsSync(file) ? readFileSync(file) : undefined;
    db = new PolyDatabase(new sqlModule.Database(initialData), file);
    db.exec(schemaSql);
    const now = new Date().toISOString();
    const insert = db.prepare("INSERT OR IGNORE INTO bot_settings (key, value, updated_at) VALUES (?, ?, ?)");
    for (const [key, value] of Object.entries(defaultSettings)) {
      insert.run(key, value, now);
    }
    db.exec(`
      DELETE FROM positions WHERE market_id LIKE 'mock_%';
      DELETE FROM trades WHERE market_id LIKE 'mock_%';
      DELETE FROM simulated_trades WHERE market_id LIKE 'mock_%';
      DELETE FROM copy_trades WHERE market_id LIKE 'mock_%';
      DELETE FROM price_snapshots WHERE market_id LIKE 'mock_%';
      DELETE FROM markets WHERE id LIKE 'mock_%';
    `);
    db.persist();
  })();
  return initPromise;
}

export function getDb(): PolyDatabase {
  if (!db) {
    throw new Error("Database is not initialized. Call initDatabase() before using repositories.");
  }
  return db;
}

export function closeDatabase(): void {
  try {
    db?.close();
  } finally {
    db = undefined;
    initPromise = undefined;
    releaseDatabaseLock();
  }
}

export function diagnoseDatabaseFile(): {
  dbPath: string;
  exists: boolean;
  readable: boolean;
  writable: boolean;
  lockPath: string;
  lockExists: boolean;
  lockOwnerPid?: number;
  lastError?: string;
} {
  const dbPath = databasePath();
  const lockPath = `${dbPath}.lock`;
  const exists = existsSync(dbPath);
  const lockExists = existsSync(lockPath);
  const lockOwnerPid = readLockPid(lockPath);
  return {
    dbPath,
    exists,
    readable: canAccess(dbPath, constants.R_OK),
    writable: canAccess(exists ? dbPath : dirname(dbPath), constants.W_OK),
    lockPath,
    lockExists,
    lockOwnerPid,
    lastError: lastDatabaseError
  };
}

export async function resetSimulationDatabaseFile(): Promise<{ ok: true; dbPath: string; backupPath?: string }> {
  closeDatabase();
  const dbPath = databasePath();
  mkdirSync(dirname(dbPath), { recursive: true });
  const lockPath = `${dbPath}.lock`;
  if (existsSync(lockPath)) {
    const pid = readLockPid(lockPath);
    if (pid && pid !== process.pid && isProcessRunning(pid)) {
      throw new Error(`Database is locked by running process ${pid}. Stop PolyBot before resetting the DB.`);
    }
    unlinkSync(lockPath);
  }
  let backupPath: string | undefined;
  if (existsSync(dbPath)) {
    backupPath = `${dbPath}.${new Date().toISOString().replace(/[:.]/g, "-")}.bak`;
    renameSync(dbPath, backupPath);
  }
  await initDatabase();
  return { ok: true, dbPath, backupPath };
}

export class PolyDatabase {
  constructor(
    private readonly database: SqlDatabase,
    private readonly file: string
  ) {}

  prepare(sql: string): PolyStatement {
    return new PolyStatement(this.database, sql, () => this.persist());
  }

  exec(sql: string): void {
    try {
      this.database.exec(sql);
      this.persist();
      lastDatabaseError = undefined;
    } catch (error) {
      recordDatabaseError(error);
      throw error;
    }
  }

  pragma(_sql: string): void {
    return;
  }

  persist(): void {
    const tmpFile = `${this.file}.${process.pid}.${Date.now()}.tmp`;
    const data = Buffer.from(this.database.export());
    for (let attempt = 0; attempt < 8; attempt += 1) {
      try {
        writeFileSync(tmpFile, data);
        replaceFile(tmpFile, this.file);
        lastDatabaseError = undefined;
        return;
      } catch (error) {
        lastDatabaseError = error instanceof Error ? error.message : String(error);
        if (attempt === 7) throw error;
        sleepSync(40 * (attempt + 1));
      } finally {
        try {
          if (existsSync(tmpFile)) unlinkSync(tmpFile);
        } catch {
          // Best effort cleanup. A later persist uses a unique temp file.
        }
      }
    }
  }

  close(): void {
    try {
      this.persist();
      this.database.close();
    } catch (error) {
      recordDatabaseError(error);
      throw error;
    }
  }
}

function acquireDatabaseLock(file: string): void {
  if (dbLock) return;
  const lockFile = `${file}.lock`;
  if (existsSync(lockFile)) {
    const pid = readLockPid(lockFile);
    if (!pid || !isProcessRunning(pid)) {
      try {
        unlinkSync(lockFile);
      } catch {
        // If the stale lock cannot be removed, openSync below will surface the real OS error.
      }
    }
  }
  try {
    const fd = openSync(lockFile, "wx");
    writeFileSync(fd, `${process.pid}`);
    dbLock = { file: lockFile, fd };
    lastDatabaseError = undefined;
  } catch (error) {
    lastDatabaseError = error instanceof Error ? error.message : String(error);
    throw new Error(`Database file is already locked: ${file}. Stop the other PolyBot backend process first.`);
  }
}

function releaseDatabaseLock(): void {
  if (!dbLock) return;
  try {
    closeSync(dbLock.fd);
  } catch {
    // Ignore close errors during shutdown.
  }
  try {
    unlinkSync(dbLock.file);
  } catch {
    // Ignore lock cleanup errors during shutdown.
  }
  dbLock = undefined;
}

function replaceFile(tmpFile: string, targetFile: string): void {
  try {
    renameSync(tmpFile, targetFile);
    return;
  } catch {
    copyFileSync(tmpFile, targetFile);
    rmSync(tmpFile, { force: true });
  }
}

function canAccess(path: string, mode: number): boolean {
  try {
    accessSync(path, mode);
    return true;
  } catch {
    return false;
  }
}

function readLockPid(lockPath: string): number | undefined {
  try {
    const parsed = Number(readFileSync(lockPath, "utf8"));
    return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function isProcessRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function recordDatabaseError(error: unknown): void {
  lastDatabaseError = error instanceof Error ? error.message : String(error);
}

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

class PolyStatement {
  constructor(
    private readonly database: SqlDatabase,
    private readonly sql: string,
    private readonly persist: () => void
  ) {}

  run(...args: BindParams[]): { changes: number } {
    let statement: ReturnType<SqlDatabase["prepare"]> | undefined;
    try {
      statement = this.database.prepare(this.sql);
      statement.bind(this.normalizeArgs(args));
      while (statement.step()) {
        // Exhaust statement for INSERT ... RETURNING compatibility.
      }
      this.persist();
      lastDatabaseError = undefined;
      return { changes: this.database.getRowsModified() };
    } catch (error) {
      recordDatabaseError(error);
      throw error;
    } finally {
      statement?.free();
    }
  }

  all(...args: BindParams[]): Array<Record<string, unknown>> {
    let statement: ReturnType<SqlDatabase["prepare"]> | undefined;
    try {
      statement = this.database.prepare(this.sql);
      statement.bind(this.normalizeArgs(args));
      const rows: Array<Record<string, unknown>> = [];
      while (statement.step()) {
        rows.push(statement.getAsObject() as Record<string, unknown>);
      }
      lastDatabaseError = undefined;
      return rows;
    } catch (error) {
      recordDatabaseError(error);
      throw error;
    } finally {
      statement?.free();
    }
  }

  get(...args: BindParams[]): Record<string, unknown> | undefined {
    let statement: ReturnType<SqlDatabase["prepare"]> | undefined;
    try {
      statement = this.database.prepare(this.sql);
      statement.bind(this.normalizeArgs(args));
      const row = statement.step() ? (statement.getAsObject() as Record<string, unknown>) : undefined;
      lastDatabaseError = undefined;
      return row;
    } catch (error) {
      recordDatabaseError(error);
      throw error;
    } finally {
      statement?.free();
    }
  }

  private normalizeArgs(args: BindParams[]): SqlValue[] | Record<string, SqlValue> {
    if (args.length === 0) return [];
    if (args.length > 1) return args.map((value) => toSqlValue(value));
    const [first] = args;
    if (Array.isArray(first)) return first.map(toSqlValue);
    if (first && typeof first === "object" && !(first instanceof Uint8Array)) {
      const input = first as Record<string, unknown>;
      const placeholders = Array.from(this.sql.matchAll(/[@:$][A-Za-z_][A-Za-z0-9_]*/g)).map((match) => match[0]);
      const params: Record<string, SqlValue> = {};
      for (const placeholder of placeholders) {
        const key = placeholder.slice(1);
        params[placeholder] = toSqlValue(input[key] ?? input[placeholder]);
      }
      return params;
    }
    return [toSqlValue(first)];
  }
}

function toSqlValue(value: unknown): SqlValue {
  if (value === undefined) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value === null || typeof value === "number" || typeof value === "string" || value instanceof Uint8Array) return value;
  return value as SqlValue;
}
