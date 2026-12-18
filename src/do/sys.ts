// Sys: the small Node capability surface used by the agency-do core.
// Process execution lives in exec.ts as the single primitive owning the
// pinned contract; timestamps live in iso.ts. The rest are trivial
// capabilities kept injectable for tests.

import { readFileSync, realpathSync, statSync } from "node:fs";
import { Effect } from "effect";

/** Process result and diagnostics types re-exported from the exec primitive. */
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

/** Whether a Node error carries the ENOENT (missing file) code. */
export function isEnoent(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  return error.code === "ENOENT";
}

/** Read a UTF-8 file synchronously, mapping read errors to the error channel. */
export const readUtf8 = (path: string): Effect.Effect<string, unknown> =>
  Effect.try({
    try: () => readFileSync(path, "utf8"),
    catch: (error) => error,
  });

/** Canonical native resolution, mapping resolution errors to the error channel. */
export const realpath = (path: string): Effect.Effect<string, unknown> =>
  Effect.try({
    try: () => realpathSync.native(path),
    catch: (error) => error,
  });

/** Read an environment variable, returning an empty string when unset. */
export const getEnv = (key: string): Effect.Effect<string> =>
  Effect.sync(() => process.env[key] ?? "");

/** The process arguments after the script name. */
export const argv = (): Effect.Effect<string[]> =>
  Effect.sync(() => process.argv.slice(2));

/** Terminate the process with the given exit code. */
export const exit = (code: number): Effect.Effect<void> =>
  Effect.sync(() => {
    process.exit(code);
  });

/** The current working directory. */
export const cwd = (): Effect.Effect<string> =>
  Effect.sync(() => process.cwd());

/** Write text to standard output. */
export const stdoutWrite = (value: string): Effect.Effect<void> =>
  Effect.sync(() => {
    process.stdout.write(value);
  });

/** Write text to standard error. */
export const stderrWrite = (value: string): Effect.Effect<void> =>
  Effect.sync(() => {
    process.stderr.write(value);
  });

/** The bundle's own directory (the FFI module lived at the bundle root). */
export const bundleDir = (): Effect.Effect<string> =>
  Effect.sync(
    () => import.meta.dirname ?? new URL(".", import.meta.url).pathname,
  );
