// Exec: the single process primitive owning the pinned contract.
// - captured output is UTF-8 with a 64 MiB cap (spawnSync maxBuffer);
// - a missing executable is a normal command failure — `code: 1` with the
//   system message on stderr when the child wrote nothing;
// - a signaled child reports code 1 (status is null);
// - the four legacy exec variants are thin wrappers over the primitive.
// Built on node:child_process spawnSync so these semantics stay verbatim.

import { spawnSync, type SpawnSyncOptions } from "node:child_process";
import { Effect } from "effect";
import { errorText } from "./outcome.js";

const maxBuffer = 64 * 1024 * 1024;

/** Captured output and the exit status of a synchronous child process. */
export type ExecResult = {
  code: number;
  stdout: string;
  stderr: string;
};

/** Status and spawn diagnostics for a child whose streams are inherited. */
export type InheritResult = {
  code: number;
  error: string | null;
};

type ProcessOptions = {
  workspaceDir: string | null;
  command: string;
  args: string[];
  input?: string;
  inherit: boolean;
};

function text(value: string | Buffer | null | undefined): string {
  if (value == null) return "";
  return typeof value === "string" ? value : value.toString("utf8");
}

function runProcess(options: ProcessOptions): {
  status: number | null;
  stdout: string;
  stderr: string;
  error: string | null;
} {
  const base: SpawnSyncOptions = {
    ...(options.workspaceDir === null ? {} : { cwd: options.workspaceDir }),
    ...(options.input === undefined
      ? {}
      : { input: Buffer.from(options.input, "utf8") }),
  };
  if (options.inherit) {
    base.stdio =
      options.input === undefined
        ? ["inherit", "inherit", "inherit"]
        : ["pipe", "inherit", "inherit"];
  } else {
    base.encoding = "utf8";
    base.maxBuffer = maxBuffer;
  }
  const result = spawnSync(options.command, options.args, base);
  return {
    status: result.status,
    stdout: text(result.stdout),
    stderr: text(result.stderr),
    error: result.error === undefined ? null : errorText(result.error),
  };
}

/** Run a command with UTF-8 captured output (optionally supplying stdin text). */
export function exec(
  workspaceDir: string | null,
  command: string,
  args: string[],
  input?: string,
): Effect.Effect<ExecResult> {
  return Effect.sync(() => {
    const raw = runProcess({
      workspaceDir,
      command,
      args,
      input,
      inherit: false,
    });
    if (raw.error !== null)
      return {
        code: 1,
        stdout: raw.stdout,
        stderr: raw.stderr === "" ? raw.error : raw.stderr,
      };
    return { code: raw.status ?? 1, stdout: raw.stdout, stderr: raw.stderr };
  });
}

/**
 * Run a command with all child streams inherited (optionally supplying stdin
 * text on a pipe). A spawn failure is returned separately because Node does
 * not write it to inherited stderr.
 */
export function execInherit(
  workspaceDir: string | null,
  command: string,
  args: string[],
  input?: string,
): Effect.Effect<InheritResult> {
  return Effect.sync(() => {
    const raw = runProcess({
      workspaceDir,
      command,
      args,
      input,
      inherit: true,
    });
    return { code: raw.status ?? 1, error: raw.error };
  });
}

/** Execute a command in an explicit workspace directory, capturing output. */
export function execAt(
  workspaceDir: string | null,
  command: string,
  args: string[],
): Effect.Effect<ExecResult> {
  return exec(workspaceDir, command, args);
}

/** Execute a command in an explicit workspace with stdin input, capturing output. */
export function execInputAt(
  workspaceDir: string | null,
  command: string,
  args: string[],
  input: string,
): Effect.Effect<ExecResult> {
  return exec(workspaceDir, command, args, input);
}

/** Execute a command in an explicit workspace with inherited streams. */
export function execInheritAt(
  workspaceDir: string | null,
  command: string,
  args: string[],
): Effect.Effect<InheritResult> {
  return execInherit(workspaceDir, command, args);
}
