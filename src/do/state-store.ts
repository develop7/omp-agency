// State store: the per-worktree SQLite snapshot seam.
// Readers use readOnly and never create a file or schema. Writers enable WAL
// (retrying lock-upgrade contention within the busy timeout) and FULL
// durability; schema setup is idempotent inside BEGIN IMMEDIATE so a
// second first-writer rechecks the version after waiting instead of failing on
// a duplicate table. `withTransaction` binds the open transaction's connection
// for the action's reads and writes, replacing the old FFI-level transactions
// map; nested transactions are refused.

import { createHash } from "node:crypto";
import { mkdirSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { performance } from "node:perf_hooks";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Context, Layer } from "effect";
import type { StoreIdentity } from "./context.js";
import { errorText } from "./outcome.js";
import { isEnoent } from "./sys.js";

const UPSERT_SQL =
  "INSERT INTO run(workspace_path, state_json) VALUES (?, ?) ON CONFLICT(workspace_path) DO UPDATE SET state_json = excluded.state_json";
const SCHEMA_SQL =
  "CREATE TABLE IF NOT EXISTS run (workspace_path TEXT PRIMARY KEY, state_json TEXT NOT NULL) STRICT";
const BUSY_TIMEOUT_MS = 5000;
const WAL_RETRY_DELAY_MS = 10;
const sleepBuffer = new Int32Array(new SharedArrayBuffer(4));

type ImmediateFailure = "schema initialization" | "write" | "transaction";

/** Run `body` inside one BEGIN IMMEDIATE/COMMIT, rolling back on failure. */
function runImmediate<A>(
  db: DatabaseSync,
  options: {
    dbPath: string;
    failure: ImmediateFailure;
    wrapBegin: boolean;
  },
  body: () => A,
): A {
  try {
    db.exec("BEGIN IMMEDIATE");
  } catch (error) {
    if (!options.wrapBegin) throw error;
    throw new Error(
      `state: unable to begin mutation at ${options.dbPath}; another mutation may be running or the WAL is contended: ${errorText(error)}`,
      { cause: error },
    );
  }
  try {
    const result = body();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch (rollbackError) {
      throw new Error(
        `state: ${options.failure} failed at ${options.dbPath}: ${errorText(error)}; rollback failed: ${errorText(rollbackError)}`,
        { cause: error },
      );
    }
    throw error;
  }
}

function stateLocation(root: string | null, workspace: string): StoreIdentity {
  const workspacePath = realpathSync.native(workspace);
  const configured = root || process.env.AGENCY_STATE_DIR;
  const agentRoot = process.env.PI_CODING_AGENT_DIR;
  const home = homedir();
  const fallback =
    process.platform === "win32"
      ? join(
          process.env.LOCALAPPDATA || join(home, "AppData", "Local"),
          "omp",
          "agency",
        )
      : process.platform === "darwin"
        ? join(home, "Library", "Application Support", "omp", "agency")
        : join(
            process.env.XDG_STATE_HOME || join(home, ".local", "state"),
            "omp",
            "agency",
          );
  const directory = resolve(
    configured || (agentRoot ? join(agentRoot, "agency") : fallback),
  );
  const filename = `${createHash("sha256").update(workspacePath).digest("hex")}.db`;
  return { dbPath: join(directory, filename), workspacePath };
}

function pragmaValue(
  db: DatabaseSync,
  statement: string,
  field: string,
): unknown {
  const row = db.prepare(statement).get() as
    Record<string, unknown> | undefined;
  return row?.[field];
}

/** Whether `error` is SQLite's busy result, including extended busy codes. */
function isSqliteBusy(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("errcode" in error))
    return false;
  return typeof error.errcode === "number" && (error.errcode & 0xff) === 5;
}

function sleepSync(ms: number): void {
  Atomics.wait(sleepBuffer, 0, 0, ms);
}

/**
 * Switch a fresh store to WAL, retrying lock-upgrade contention within one
 * monotonic budget. SQLite's busy handler is disabled during the transition so
 * busy_timeout cannot add a second independent wait to each attempt.
 */
function enableWal(db: DatabaseSync, dbPath: string): void {
  const deadline = performance.now() + BUSY_TIMEOUT_MS;
  db.exec("PRAGMA busy_timeout = 0");
  for (;;) {
    let journalMode: unknown;
    try {
      journalMode = pragmaValue(
        db,
        "PRAGMA journal_mode = WAL",
        "journal_mode",
      );
    } catch (error) {
      if (!isSqliteBusy(error) || performance.now() >= deadline) throw error;
      sleepSync(
        Math.min(WAL_RETRY_DELAY_MS, Math.max(1, deadline - performance.now())),
      );
      continue;
    }
    if (
      typeof journalMode === "string" &&
      journalMode.toLowerCase() === "wal"
    ) {
      db.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
      return;
    }
    throw new Error(`state: SQLite WAL mode unavailable at ${dbPath}`);
  }
}

/** Whether `path` exists; non-ENOENT lookup failures remain errors. */
function pathExists(path: string): boolean {
  try {
    statSync(path);
    return true;
  } catch (error) {
    if (isEnoent(error)) return false;
    throw error;
  }
}

function schemaVersion(db: DatabaseSync): number {
  const value = pragmaValue(db, "PRAGMA user_version", "user_version");
  return typeof value === "number" ? value : 0;
}

function openState(location: StoreIdentity, create: boolean): DatabaseSync {
  if (create)
    mkdirSync(dirname(location.dbPath), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(location.dbPath, { readOnly: !create });
  try {
    db.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
    const version = schemaVersion(db);
    if (version !== 1 && (version > 1 || !create))
      throw new Error(
        `state: unsupported schema version ${version} at ${location.dbPath}`,
      );
    if (!create) return db;
    enableWal(db, location.dbPath);
    db.exec("PRAGMA synchronous = FULL");
    if (version < 1) {
      runImmediate(
        db,
        {
          dbPath: location.dbPath,
          failure: "schema initialization",
          wrapBegin: false,
        },
        () => {
          const currentVersion = schemaVersion(db);
          if (currentVersion === 0) {
            db.exec(SCHEMA_SQL);
            db.exec("PRAGMA user_version = 1");
          } else if (currentVersion !== 1) {
            throw new Error(
              `state: unsupported schema version ${currentVersion} at ${location.dbPath}`,
            );
          }
        },
      );
    }
    return db;
  } catch (error) {
    try {
      db.close();
    } catch {
      // Preserve the original open failure; the handle may already be closed.
    }
    throw error;
  }
}

function readRow(db: DatabaseSync, workspacePath: string): string | null {
  const row = db
    .prepare("SELECT state_json FROM run WHERE workspace_path = ?")
    .get(workspacePath) as { state_json?: unknown } | undefined;
  if (row === undefined) return null;
  if (typeof row.state_json !== "string") {
    const kind =
      row.state_json === null
        ? "NULL"
        : row.state_json instanceof Uint8Array
          ? "BLOB"
          : typeof row.state_json;
    throw new Error(
      `corrupt state row for workspace ${workspacePath}: state_json is not TEXT (got ${kind})`,
    );
  }
  return row.state_json;
}

/** The state persistence seam. One implementation serves every worktree;
 * tests substitute their own record. */
export type StateStoreShape = {
  /** Resolve the external database path and canonical worktree identity once. */
  resolve(root: string | null, workspace: string): StoreIdentity;
  /** Read the one current snapshot; a missing store yields null. */
  read(location: StoreIdentity): string | null;
  /** Persist the current snapshot. */
  write(location: StoreIdentity, json: string): void;
  /**
   * Run `action` inside one SQLite immediate transaction, with `action`'s
   * reads and writes bound to the open connection. Nested transactions are
   * refused. A thrown action rolls back and rethrows.
   */
  withTransaction<A>(
    location: StoreIdentity,
    action: (tx: StateStoreShape) => A,
  ): A;
};

/** The default SQLite-backed state store implementation. */
export const stateStoreImpl: StateStoreShape = {
  resolve: stateLocation,
  read(location) {
    let db: DatabaseSync | undefined;
    try {
      if (!pathExists(location.dbPath)) return null;
      db = openState(location, false);
      return readRow(db, location.workspacePath);
    } catch (error) {
      throw new Error(
        `state: cannot read ${location.dbPath}: ${errorText(error)}`,
        { cause: error },
      );
    } finally {
      db?.close();
    }
  },
  write(location, json) {
    const db = openState(location, true);
    try {
      runImmediate(
        db,
        { dbPath: location.dbPath, failure: "write", wrapBegin: false },
        () => {
          db.prepare(UPSERT_SQL).run(location.workspacePath, json);
        },
      );
    } finally {
      db.close();
    }
  },
  withTransaction(location, action) {
    const db = openState(location, true);
    try {
      return runImmediate(
        db,
        { dbPath: location.dbPath, failure: "transaction", wrapBegin: true },
        () => {
          const tx: StateStoreShape = {
            resolve: stateLocation,
            read(txLocation) {
              if (txLocation.dbPath !== location.dbPath)
                throw new Error(
                  `state: transaction bound to ${location.dbPath}; cannot read ${txLocation.dbPath}`,
                );
              return readRow(db, txLocation.workspacePath);
            },
            write(txLocation, json) {
              if (txLocation.dbPath !== location.dbPath)
                throw new Error(
                  `state: transaction bound to ${location.dbPath}; cannot write ${txLocation.dbPath}`,
                );
              db.prepare(UPSERT_SQL).run(txLocation.workspacePath, json);
            },
            withTransaction(txLocation) {
              throw new Error(
                `state: nested transaction at ${txLocation.dbPath}`,
              );
            },
          };
          return action(tx);
        },
      );
    } finally {
      db.close();
    }
  },
};

/** Effect service tag for the workflow state store. */
export class StateStore extends Context.Service<StateStore, StateStoreShape>()(
  "agency/StateStore",
) {}

/** Layer providing the default SQLite-backed state store. */
export const StateStoreLive = Layer.succeed(StateStore, stateStoreImpl);
