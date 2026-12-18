// Tool adapter for the agency drivers: run one model-facing tool through the
// same parsers and runners as the CLI. The adapter chooses whether
// pass-through subprocesses inherit or capture their streams through the
// request's captureOutput flag.

import { Data, Effect } from "effect";
import * as Match from "effect/Match";
import * as Result from "effect/Result";
import * as Context from "./context.js";
import * as Forge from "./forge.js";
import * as Ops from "./ops.js";
import * as Outcome from "./outcome.js";
import type { StateStore } from "./state-store.js";
import { StateStoreLive } from "./state-store.js";
import * as Vcs from "./vcs.js";

/** One model-facing tool invocation: tool name, raw args, and output mode. */
export type ApiRequest = {
  tool: string;
  args: string[];
  captureOutput: boolean;
  stateRoot?: string | null;
  workspaceDir?: string | null;
};

/** Structured tool result: exit code, captured streams, and semantic value. */
export type ToolResult = {
  exit: number;
  stdout: string;
  stderr: string;
  value: unknown;
};

const resultsOperationNames = ["step-start", "step-end", "step"];
const driverOperationNames = Ops.driverOperationNames;

const agencyDriverUsage = `agency_driver: operation required (${[...driverOperationNames, "sync", ...resultsOperationNames].join("|")})`;

function messageParseError(message: string): Ops.ParseError {
  return { code: 1, message };
}

function outcomeResult(outcome: Outcome.OpOutcome): ToolResult {
  return Match.valueTags(outcome.output, {
    Captured: (captured) => ({
      exit: outcome.exit,
      stdout: captured.output.stdout,
      stderr: captured.output.stderr,
      value: outcome.value,
    }),
    Passthrough: () => ({
      exit: outcome.exit,
      stdout: "",
      stderr: "",
      value: outcome.value,
    }),
  });
}

function failureResult(exit: number, message: string): ToolResult {
  return { exit, stdout: "", stderr: message + "\n", value: null };
}

function parseMessageError<A>(
  parsed: Result.Result<A, string>,
): Result.Result<A, Ops.ParseError> {
  return Result.mapError(parsed, messageParseError);
}

// Which tool-side admission class a VCS operation belongs to. Fetch mutates
// remote-tracking refs but belongs to neither tool's admission; Refresh and
// FastForward are internal driver operations rejected by both tools.
type VcsAccess = Data.TaggedEnum<{
  Read: {};
  Write: {};
  Fetch: {};
  Neither: {};
}>;
const VcsAccess = Data.taggedEnum<VcsAccess>();

function classifyVcsOperation(operation: Vcs.VcsOp): VcsAccess {
  return Match.valueTags(operation, {
    Detect: () => VcsAccess.Read(),
    Fetch: () => VcsAccess.Fetch(),
    RemoteUrl: () => VcsAccess.Read(),
    HeadRevision: () => VcsAccess.Read(),
    HeadCommitSha: () => VcsAccess.Read(),
    DefaultBranch: () => VcsAccess.Read(),
    CurrentBranch: () => VcsAccess.Read(),
    Base: () => VcsAccess.Read(),
    Dirty: () => VcsAccess.Read(),
    WorkingCopyStatus: () => VcsAccess.Read(),
    DiffRange: () => VcsAccess.Read(),
    DiffNames: () => VcsAccess.Read(),
    DiffStat: () => VcsAccess.Read(),
    NewFiles: () => VcsAccess.Read(),
    LogRange: () => VcsAccess.Read(),
    LogHead: () => VcsAccess.Read(),
    Branch: () => VcsAccess.Write(),
    Commit: () => VcsAccess.Write(),
    Push: () => VcsAccess.Write(),
    FixCommit: () => VcsAccess.Write(),
    RefreshDefaultBranch: () => VcsAccess.Neither(),
    FastForwardIfSafe: () => VcsAccess.Neither(),
  });
}

function parseVcsRead(args: string[]): Result.Result<Vcs.VcsOp, string> {
  const parsed = Vcs.parseVcsOp(args);
  if (Result.isFailure(parsed)) return parsed;
  const operation = parsed.success;
  return Match.valueTags(classifyVcsOperation(operation), {
    Read: () => Result.succeed(operation),
    // Fetch mutates remote-tracking refs, so vcs_read rejects it with a
    // dedicated redirect to sync rather than the generic write-only message.
    Fetch: () =>
      Result.fail(
        "vcs_read: fetch updates remote-tracking refs; use agency_driver sync instead",
      ),
    Write: () =>
      Result.fail(
        "vcs_read: mutating operation rejected; use vcs_write instead",
      ),
    Neither: () =>
      Result.fail(
        "vcs_read: mutating operation rejected; use vcs_write instead",
      ),
  });
}

function parseVcsWrite(args: string[]): Result.Result<Vcs.VcsOp, string> {
  const parsed = Vcs.parseVcsOp(args);
  if (Result.isFailure(parsed)) return parsed;
  const operation = parsed.success;
  return Match.valueTags(classifyVcsOperation(operation), {
    Write: () => Result.succeed(operation),
    Read: () =>
      Result.fail(
        "vcs_write: read-only operation rejected; use vcs_read instead",
      ),
    Fetch: () =>
      Result.fail(
        "vcs_write: read-only operation rejected; use vcs_read instead",
      ),
    Neither: () =>
      Result.fail(
        "vcs_write: read-only operation rejected; use vcs_read instead",
      ),
  });
}

function runParsed<A>(
  parsed: Result.Result<A, Ops.ParseError>,
  runner: (
    context: Context.WorkflowContext,
    operation: A,
  ) => Effect.Effect<Outcome.OpOutcome, never, StateStore>,
  request: ApiRequest,
): Effect.Effect<ToolResult, never, StateStore> {
  return runParsedWith(
    request.captureOutput,
    () => false,
    parsed,
    runner,
    request,
  );
}

function runParsedWith<A>(
  captureOutput: boolean,
  allowCorruptState: (operation: A) => boolean,
  parsed: Result.Result<A, Ops.ParseError>,
  runner: (
    context: Context.WorkflowContext,
    operation: A,
  ) => Effect.Effect<Outcome.OpOutcome, never, StateStore>,
  request: ApiRequest,
): Effect.Effect<ToolResult, never, StateStore> {
  if (Result.isFailure(parsed)) {
    return Effect.succeed(
      failureResult(parsed.failure.code, parsed.failure.message),
    );
  }
  const operation = parsed.success;
  return runOperation(
    captureOutput,
    allowCorruptState(operation),
    runner,
    operation,
    request,
  );
}

function runOperation<A>(
  captureOutput: boolean,
  allowCorruptState: boolean,
  runner: (
    context: Context.WorkflowContext,
    operation: A,
  ) => Effect.Effect<Outcome.OpOutcome, never, StateStore>,
  operation: A,
  request: ApiRequest,
): Effect.Effect<ToolResult, never, StateStore> {
  return Effect.gen(function* () {
    const run = yield* Ops.runResolved(
      captureOutput,
      allowCorruptState,
      request.stateRoot ?? null,
      request.workspaceDir ?? null,
      runner,
      operation,
    );
    return Result.isFailure(run)
      ? failureResult(1, run.failure)
      : outcomeResult(run.success);
  });
}

export async function runTool(request: ApiRequest): Promise<ToolResult> {
  const effect = ((): Effect.Effect<ToolResult, never, StateStore> => {
    switch (request.tool) {
      case "vcs_read": {
        const parsed = parseVcsRead(request.args);
        return Result.isFailure(parsed)
          ? Effect.succeed(failureResult(1, parsed.failure))
          : runOperation(
              request.captureOutput,
              false,
              Vcs.runVcsOp,
              parsed.success,
              request,
            );
      }
      case "vcs_write": {
        const parsed = parseVcsWrite(request.args);
        return Result.isFailure(parsed)
          ? Effect.succeed(failureResult(1, parsed.failure))
          : runOperation(
              request.captureOutput,
              false,
              Vcs.runVcsOp,
              parsed.success,
              request,
            );
      }
      case "forge":
        return runParsed(
          parseMessageError(Forge.parseForgeOp(request.args)),
          (context, operation: Forge.ForgeOp) =>
            Forge.ForgeOp.$is("Supports")(operation)
              ? Effect.succeed(
                  Outcome.withValue(
                    Forge.supports(context.forge, operation.name),
                    Outcome.success,
                  ),
                )
              : Forge.runForgeOp(context, operation),
          request,
        );
      case "agency_driver": {
        const [operation, ...operands] = request.args;
        if (operation === undefined) {
          return Effect.succeed(failureResult(1, agencyDriverUsage));
        }
        if (operation === "sync") {
          // Sync consumes only its operands.
          return dispatchWith(
            () => false,
            Ops.parseSyncOp,
            Ops.runSyncOp,
            operands,
            request,
          );
        }
        if (resultsOperationNames.includes(operation)) {
          // Re-add the op for the legacy results parser.
          return dispatchWith(
            () => false,
            Ops.parseResultsOp,
            Ops.runResultsOp,
            [operation, ...operands],
            request,
          );
        }
        if (driverOperationNames.includes(operation)) {
          // Re-add the op for the legacy driver parser.
          return dispatchWith(
            Ops.allowsCorruptState,
            Ops.parseDriverOp,
            Ops.runDriverOp,
            [operation, ...operands],
            request,
          );
        }
        return Effect.succeed(failureResult(1, agencyDriverUsage));
      }
      default:
        return Effect.succeed(
          failureResult(1, `agency: unknown tool '${request.tool}'`),
        );
    }
  })();
  return Effect.runPromise(Effect.provide(effect, StateStoreLive));
}

function dispatchWith<A>(
  allowCorruptState: (operation: A) => boolean,
  parser: (args: string[]) => Result.Result<A, Ops.ParseError>,
  runner: (
    context: Context.WorkflowContext,
    operation: A,
  ) => Effect.Effect<Outcome.OpOutcome, never, StateStore>,
  args: string[],
  request: ApiRequest,
): Effect.Effect<ToolResult, never, StateStore> {
  return runParsedWith(
    request.captureOutput,
    allowCorruptState,
    parser(args),
    runner,
    request,
  );
}
