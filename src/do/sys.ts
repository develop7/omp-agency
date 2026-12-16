// Sys: the small Node capability surface used by the agency-do core.
// Process execution lives in exec.ts as the single primitive owning the
// pinned contract; timestamps live in iso.ts. The rest are trivial
// capabilities kept injectable for tests.

import { readFileSync, realpathSync, statSync } from "node:fs";
import { Effect } from "effect";

export type { ExecResult, InheritResult } from "./exec.js";
export { execAt, execInheritAt, execInputAt } from "./exec.js";

/** Missing or unreadable paths are not directories: VCS precedence continues. */
export const isDir = (path: string): Effect.Effect<boolean> =>
  Effect.sync(() => {
    try {
      return statSync(path).isDirectory();
    } catch {
      return false;
    }
  });

export const readUtf8 = (path: string): Effect.Effect<string> =>
  Effect.sync(() => readFileSync(path, "utf8"));

/** Canonical native resolution: the store identity depends on it. */
export const realpath = (path: string): Effect.Effect<string> =>
  Effect.sync(() => realpathSync.native(path));

export const getEnv = (key: string): Effect.Effect<string> =>
  Effect.sync(() => process.env[key] ?? "");

export const argv = (): Effect.Effect<string[]> =>
  Effect.sync(() => process.argv.slice(2));

export const exit = (code: number): Effect.Effect<void> =>
  Effect.sync(() => {
    process.exit(code);
  });

export const cwd = (): Effect.Effect<string> =>
  Effect.sync(() => process.cwd());

export const stdoutWrite = (value: string): Effect.Effect<void> =>
  Effect.sync(() => {
    process.stdout.write(value);
  });

export const stderrWrite = (value: string): Effect.Effect<void> =>
  Effect.sync(() => {
    process.stderr.write(value);
  });

/** The bundle's own directory (the FFI module lived at the bundle root). */
export const bundleDir = (): Effect.Effect<string> =>
  Effect.sync(
    () => import.meta.dirname ?? new URL(".", import.meta.url).pathname,
  );
