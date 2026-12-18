// CLI adapter: dispatch the legacy script name in argv[0] to its runner.

import { Effect } from "effect";
import * as Result from "effect/Result";
import type * as Context from "./context.js";
import * as Forge from "./forge.js";
import * as Ops from "./ops.js";
import * as Outcome from "./outcome.js";
import { StateStore, StateStoreLive } from "./state-store.js";
import * as Sys from "./sys.js";
import * as Vcs from "./vcs.js";

const availableScripts =
  "Available: vcs-op, forge-op, do-results, do-driver, sync, done, nickel-cli\n";

/** Dispatch argv to the selected legacy script and return its exit code. */
export function dispatch(
  args: string[],
): Effect.Effect<number, never, StateStore> {
  const [script, ...rest] = args;
  if (script === undefined) {
    return Effect.gen(function* () {
      yield* Sys.stderrWrite("agency-do: no script given\n" + availableScripts);
      return 1;
    });
  }
  switch (script) {
    case "vcs-op":
      return dispatchVcs(rest);
    case "forge-op":
      return dispatchForge(rest);
    case "do-results":
      return runParsed(Ops.parseResultsOp(rest), Ops.runResultsOp);
    case "do-driver":
      return runParsedWith(
        Ops.allowsCorruptState,
        Ops.parseDriverOp(rest),
        Ops.runDriverOp,
      );
    case "sync":
      return runParsed(Ops.parseSyncOp(rest), Ops.runSyncOp);
    case "done":
      return runParsed(Ops.parseDoneOp(rest), Ops.runDoneOp);
    case "nickel-cli":
      return runParsed(Ops.parseNickelOp(rest), Ops.runNickelOp);
    default:
      return Effect.gen(function* () {
        yield* Sys.stderrWrite(
          `agency-do: unknown script '${script}'\n${availableScripts}`,
        );
        return 1;
      });
  }
}

export async function main(): Promise<void> {
  await Effect.runPromise(
    Effect.gen(function* () {
      const args = yield* Sys.argv();
      const code = yield* Effect.provide(dispatch(args), StateStoreLive);
      if (code !== 0) {
        yield* Sys.exit(code);
      }
    }),
  );
}

if (import.meta.main) {
  void main();
}

function dispatchVcs(args: string[]): Effect.Effect<number, never, StateStore> {
  const parsed = Vcs.parseVcsOp(args);
  if (Result.isFailure(parsed)) {
    const message = parsed.failure;
    return Effect.gen(function* () {
      yield* Sys.stderrWrite(message + "\n");
      return 1;
    });
  }
  return runWithContext(false, Vcs.runVcsOp, parsed.success);
}

function dispatchForge(
  args: string[],
): Effect.Effect<number, never, StateStore> {
  const parsed = Forge.parseForgeOp(args);
  if (Result.isFailure(parsed)) {
    const message = parsed.failure;
    return Effect.gen(function* () {
      yield* Sys.stderrWrite(message + "\n");
      return 1;
    });
  }
  return runWithContext(false, Forge.runForgeOp, parsed.success);
}

function runParsed<A>(
  parsed: Result.Result<A, Ops.ParseError>,
  runner: (
    context: Context.WorkflowContext,
    operation: A,
  ) => Effect.Effect<Outcome.OpOutcome, never, StateStore>,
): Effect.Effect<number, never, StateStore> {
  return runParsedWith(() => false, parsed, runner);
}

function runParsedWith<A>(
  allowCorruptState: (operation: A) => boolean,
  parsed: Result.Result<A, Ops.ParseError>,
  runner: (
    context: Context.WorkflowContext,
    operation: A,
  ) => Effect.Effect<Outcome.OpOutcome, never, StateStore>,
): Effect.Effect<number, never, StateStore> {
  if (Result.isFailure(parsed)) {
    const error = parsed.failure;
    return Effect.gen(function* () {
      yield* Sys.stderrWrite(error.message + "\n");
      return error.code;
    });
  }
  return runWithContext(
    allowCorruptState(parsed.success),
    runner,
    parsed.success,
  );
}

function runWithContext<A>(
  allowCorruptState: boolean,
  runner: (
    context: Context.WorkflowContext,
    operation: A,
  ) => Effect.Effect<Outcome.OpOutcome, never, StateStore>,
  operation: A,
): Effect.Effect<number, never, StateStore> {
  return Effect.gen(function* () {
    const run = yield* Ops.runResolved(
      false,
      allowCorruptState,
      null,
      null,
      runner,
      operation,
    );
    if (Result.isFailure(run)) {
      yield* Sys.stderrWrite(run.failure + "\n");
      return 1;
    }
    return yield* renderOutcome(run.success);
  });
}

function renderOutcome(outcome: Outcome.OpOutcome): Effect.Effect<number> {
  return Effect.gen(function* () {
    if (Outcome.Output.$is("Captured")(outcome.output)) {
      const output = outcome.output.output;
      const writeStderr =
        output.stderr === "" ? Effect.void : Sys.stderrWrite(output.stderr);
      const writeStdout =
        output.stdout === "" ? Effect.void : Sys.stdoutWrite(output.stdout);
      if (output.stderrFirst) {
        yield* writeStderr;
        yield* writeStdout;
      } else {
        yield* writeStdout;
        yield* writeStderr;
      }
    }
    return outcome.exit;
  });
}
