// Test worker for the WAL contention regression test. It imports the
// TypeScript state store, observes the first SQLITE_BUSY result from
// PRAGMA journal_mode = WAL, and reports it so the test can release the
// lock holder only after a real busy attempt occurred.

import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { parentPort, workerData } from "node:worker_threads";

// Node resolves source imports written as .js to .ts under type stripping.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (specifier.endsWith(".js") && context.parentURL) {
        const candidate = new URL(
          specifier.replace(/\.js$/, ".ts"),
          context.parentURL,
        );
        if (existsSync(candidate)) return nextResolve(candidate.href, context);
      }
      throw error;
    }
  },
});

function isBusy(error) {
  return (
    typeof error === "object" &&
    error !== null &&
    typeof error.errcode === "number" &&
    (error.errcode & 0xff) === 5
  );
}

let notified = false;
const originalPrepare = DatabaseSync.prototype.prepare;
DatabaseSync.prototype.prepare = function (statement) {
  const prepared = originalPrepare.call(this, statement);
  if (
    typeof statement !== "string" ||
    !/journal_mode\s*=\s*WAL/i.test(statement)
  )
    return prepared;
  return new Proxy(prepared, {
    get(target, property) {
      if (property === "get") {
        return (...args) => {
          try {
            return target.get(...args);
          } catch (error) {
            if (!notified && isBusy(error)) {
              notified = true;
              parentPort.postMessage("wal-busy");
            }
            throw error;
          }
        };
      }
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
};

const { stateStoreImpl } = await import(workerData.moduleUrl);
const location = {
  dbPath: workerData.dbPath,
  workspacePath: workerData.workspacePath,
};

let started = false;
parentPort.on("message", (message) => {
  if (message !== "go" || started) return;
  started = true;
  try {
    stateStoreImpl.write(location, workerData.payload);
    parentPort.postMessage("done");
  } catch (error) {
    parentPort.postMessage({
      error: error instanceof Error ? error.message : String(error),
    });
  }
});
parentPort.postMessage("ready");
