// Operation algebra, parsers, context resolution and dispatch (ported from
// Agency.Scripts.Do.Ops). Parse failures carry the legacy script's exit
// status and stderr text.

import { Effect } from "effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Args from "./args.js";
import * as Context from "./context.js";
import type { WorkflowContext } from "./context.js";
import * as DoneReport from "./done-summary.js";
import * as Forge from "./forge.js";
import * as NickelRuntime from "./nickel-runtime.js";
import * as Outcome from "./outcome.js";
import { errorText } from "./outcome.js";
import * as Results from "./results.js";
import * as State from "./state.js";
import type { StateStore } from "./state-store.js";
import * as SyncWorkflow from "./sync.js";
import * as Sys from "./sys.js";
import * as Vcs from "./vcs.js";
import { jobOutcomeNames, stepStatuses } from "../status-vocabulary.js";
import { workflowEntryPoints, workflowSteps } from "../workflow-vocabulary.js";

// Parse failures carry the legacy script's exit status and stderr text.
export type ParseError = {
  code: number;
  message: string;
};

// do-results command algebra.
export type ResultsOp =
  | { readonly _tag: "ResultsInit" }
  | { readonly _tag: "ResultsStepStart"; readonly name: string }
  | {
      readonly _tag: "ResultsStepEnd";
      readonly status: string;
      readonly verification: string;
      readonly reason: Option.Option<string>;
    }
  | {
      readonly _tag: "ResultsStep";
      readonly name: string;
      readonly status: string;
      readonly verification: string;
      readonly startedAt: string;
      readonly completedAt: string;
      readonly reason: Option.Option<string>;
    }
  | {
      readonly _tag: "ResultsSet";
      readonly field: string;
      readonly value: string;
    };

/** Options for driver init: mode switches, seed, and task label. */
export type DriverInitOptions = {
  review: boolean;
  noVcs: boolean;
  minimal: boolean;
  restart: boolean;
  from: string;
  task: string;
};

/** Options for starting a worker job: id, name, step, and time budget. */
export type DriverJobStartOptions = {
  id: string;
  name: string;
  step: string;
  budgetMinutes: Option.Option<number>;
};

/** Options for ending a worker job: id, outcome, and verification/reason. */
export type DriverJobEndOptions = {
  id: string;
  outcome: State.JobOutcome;
  verification: Option.Option<string>;
};

// do-driver command algebra.
export type DriverOp =
  | ({ readonly _tag: "DriverInit" } & DriverInitOptions)
  | { readonly _tag: "DriverStart"; readonly step: string }
  | {
      readonly _tag: "DriverEnd";
      readonly status: string;
      readonly verification: string;
      readonly reason: Option.Option<string>;
    }
  | {
      readonly _tag: "DriverSkip";
      readonly step: string;
      readonly reason: string;
    }
  | {
      readonly _tag: "DriverSet";
      readonly field: string;
      readonly value: string;
    }
  | { readonly _tag: "DriverSummary" }
  | { readonly _tag: "DriverState" }
  | { readonly _tag: "DriverMigrate" }
  | ({ readonly _tag: "DriverJobStart" } & DriverJobStartOptions)
  | ({ readonly _tag: "DriverJobEnd" } & DriverJobEndOptions);

// Parsed sync options. The parser enforces that noVcs, base, and stack
// combinations are valid; callers constructing this type directly bypass
// that boundary by design.
export type SyncOp = {
  readonly _tag: "Sync";
  readonly noVcs: boolean;
  readonly base: Option.Option<string>;
  readonly stack: boolean;
};

// steps/done accepts no arguments.
export type DoneOp = { readonly _tag: "Done" };

// Nickel workflow command algebra.
export type NickelOp =
  | { readonly _tag: "NickelCli" }
  | { readonly _tag: "NickelCliSeed"; readonly from: string };

const resultsCommandNames = "init|step-start|step-end|step|set";

const resultsUsage = `Usage: do-results <${resultsCommandNames}> ...`;

// Every do-driver subcommand, single-sourced for the usage strings here and
// the agency_driver dispatch check in Api.
export const driverOperationNames: string[] = [
  "init",
  "start",
  "end",
  "skip",
  "set",
  "summary",
  "state",
  "migrate",
  "job-start",
  "job-end",
];

const doDriverUsage = `Usage: do-driver <${driverOperationNames.join("|")}> ...`;

type Five = {
  name: string;
  status: string;
  verification: string;
  startedAt: string;
  completedAt: string;
  tail: string[];
};

const fiveRequiredMessage =
  "name, status, verification, startedAt, and completedAt are required";

function takeFive(values: string[]): Result.Result<Five, ParseError> {
  const name = Args.requiredNonEmpty(values);
  if (name === undefined)
    return Result.fail(parseError(1, fiveRequiredMessage));
  const status = Args.requiredNonEmpty(name.rest);
  if (status === undefined)
    return Result.fail(parseError(1, fiveRequiredMessage));
  const verification = status.rest[0];
  if (verification === undefined)
    return Result.fail(parseError(1, fiveRequiredMessage));
  const startedAt = Args.requiredNonEmpty(status.rest.slice(1));
  if (startedAt === undefined)
    return Result.fail(parseError(1, fiveRequiredMessage));
  const completedAt = Args.requiredNonEmpty(startedAt.rest);
  if (completedAt === undefined)
    return Result.fail(parseError(1, fiveRequiredMessage));
  return Result.succeed({
    name: name.value,
    status: status.value,
    verification,
    startedAt: startedAt.value,
    completedAt: completedAt.value,
    tail: completedAt.rest,
  });
}

function optionalHead(values: string[]): Option.Option<string> {
  const head = values[0];
  return head === undefined
    ? Option.none()
    : Option.fromUndefinedOr(Args.nonEmpty(head));
}

function headOrEmpty(values: string[]): string {
  return values[0] ?? "";
}

/** Parse a do-results subcommand into its typed operation and arguments. */
export function parseResultsOp(
  args: string[],
): Result.Result<ResultsOp, ParseError> {
  const parsed = Args.requiredNonEmpty(args);
  if (parsed === undefined) return Result.fail(parseError(1, resultsUsage));
  const { value: command, rest } = parsed;
  switch (command) {
    case "init":
      return Result.succeed({ _tag: "ResultsInit" });
    case "step-start": {
      const required = Args.requiredNonEmpty(rest);
      if (required === undefined)
        return Result.fail(parseError(1, "name required"));
      const valid = validWorkflowStep(required.value);
      if (Result.isFailure(valid)) return Result.fail(valid.failure);
      return Result.succeed({ _tag: "ResultsStepStart", name: required.value });
    }
    case "step-end": {
      const required = Args.requiredNonEmpty(rest);
      if (required === undefined)
        return Result.fail(
          parseError(1, "status required (passed|failed|skipped)"),
        );
      const valid = validStepStatus(required.value);
      if (Result.isFailure(valid)) return Result.fail(valid.failure);
      return Result.succeed({
        _tag: "ResultsStepEnd",
        status: required.value,
        verification: headOrEmpty(required.rest),
        reason: optionalHead(required.rest.slice(1)),
      });
    }
    case "step": {
      const five = takeFive(rest);
      if (Result.isFailure(five)) return Result.fail(five.failure);
      const { name, status, verification, startedAt, completedAt, tail } =
        five.success;
      const validName = validWorkflowStep(name);
      if (Result.isFailure(validName)) return Result.fail(validName.failure);
      const validStatus = validStepStatus(status);
      if (Result.isFailure(validStatus))
        return Result.fail(validStatus.failure);
      return Result.succeed({
        _tag: "ResultsStep",
        name,
        status,
        verification,
        startedAt,
        completedAt,
        reason: optionalHead(tail),
      });
    }
    case "set": {
      const field = Args.requiredNonEmpty(rest);
      if (field === undefined)
        return Result.fail(parseError(1, "field required"));
      const value = Args.requiredNonEmpty(field.rest);
      if (value === undefined)
        return Result.fail(parseError(1, "value required"));
      return Result.succeed({
        _tag: "ResultsSet",
        field: field.value,
        value: value.value,
      });
    }
    default:
      return Result.fail(
        parseError(1, `Unknown command: ${command}\n${resultsUsage}`),
      );
  }
}

/** Parse a do-driver subcommand into its typed operation and arguments. */
export function parseDriverOp(
  args: string[],
): Result.Result<DriverOp, ParseError> {
  const parsed = Args.requiredNonEmpty(args);
  if (parsed === undefined) return Result.fail(parseError(1, doDriverUsage));
  const { value: command, rest } = parsed;
  switch (command) {
    case "init":
      return parseDriverInit(rest);
    case "start": {
      const required = Args.requiredNonEmpty(rest);
      if (required === undefined)
        return Result.fail(parseError(1, "step required"));
      const valid = validWorkflowStep(required.value);
      if (Result.isFailure(valid)) return Result.fail(valid.failure);
      return Result.succeed({ _tag: "DriverStart", step: required.value });
    }
    case "end": {
      const required = Args.requiredNonEmpty(rest);
      if (required === undefined)
        return Result.fail(
          parseError(1, "status required (passed|failed|skipped)"),
        );
      const valid = validStepStatus(required.value);
      if (Result.isFailure(valid)) return Result.fail(valid.failure);
      return Result.succeed({
        _tag: "DriverEnd",
        status: required.value,
        verification: headOrEmpty(required.rest),
        reason: optionalHead(required.rest.slice(1)),
      });
    }
    case "skip": {
      const required = Args.requiredNonEmpty(rest);
      if (required === undefined)
        return Result.fail(parseError(1, "step required"));
      const valid = validWorkflowStep(required.value);
      if (Result.isFailure(valid)) return Result.fail(valid.failure);
      const reason = Args.requiredNonEmpty(required.rest);
      if (reason === undefined)
        return Result.fail(parseError(1, "reason required"));
      return Result.succeed({
        _tag: "DriverSkip",
        step: required.value,
        reason: reason.value,
      });
    }
    case "set": {
      const field = Args.requiredNonEmpty(rest);
      if (field === undefined)
        return Result.fail(parseError(1, "field required"));
      const value = Args.requiredNonEmpty(field.rest);
      if (value === undefined)
        return Result.fail(parseError(1, "value required"));
      return Result.succeed({
        _tag: "DriverSet",
        field: field.value,
        value: value.value,
      });
    }
    case "summary":
      return Result.succeed({ _tag: "DriverSummary" });
    case "state":
      return Result.succeed({ _tag: "DriverState" });
    case "migrate":
      return Result.succeed({ _tag: "DriverMigrate" });
    case "job-start":
      return parseJobStart(rest);
    case "job-end":
      return parseJobEnd(rest);
    default:
      return Result.fail(
        parseError(1, `Unknown command: ${command}\n${doDriverUsage}`),
      );
  }
}

function parseDriverInit(args: string[]): Result.Result<DriverOp, ParseError> {
  let state: DriverInitOptions = {
    review: false,
    noVcs: false,
    minimal: false,
    restart: false,
    from: "",
    task: "",
  };
  let remaining = args;
  for (;;) {
    if (remaining.length === 0) {
      if (state.review && state.from !== "" && state.from !== "default") {
        return Result.fail(
          parseError(
            2,
            `do-driver: --review is incompatible with --from=${state.from}\n` +
              `         --from=${state.from} starts past research, where the plan-approval pause lives.\n` +
              "         drop --review if the plan is already approved, or drop --from for a full workflow.",
          ),
        );
      }
      return Result.succeed({ _tag: "DriverInit", ...state });
    }
    const arg = remaining[0]!;
    const after = remaining.slice(1);
    if (arg === "--review") {
      state = { ...state, review: true };
    } else if (arg === "--no-vcs") {
      state = { ...state, noVcs: true };
    } else if (arg === "--minimal") {
      state = { ...state, minimal: true };
    } else if (arg === "--restart") {
      state = { ...state, restart: true };
    } else if (arg === "--base") {
      return Result.fail(
        parseError(
          2,
          "do-driver: --base is a sync flag, not an init flag.\n         pass it to sync <true|false> --base <branch>, not to do-driver init.",
        ),
      );
    } else if (arg === "--stack") {
      return Result.fail(
        parseError(
          2,
          "do-driver: --stack is a sync flag, not an init flag.\n         pass it to sync <true|false> --stack, not to do-driver init.",
        ),
      );
    } else if (Args.startsWith("--from=", arg)) {
      const from = Args.nonEmpty(arg.slice(7));
      if (from === undefined) {
        return Result.fail(
          parseError(2, "do-driver: --from requires a non-empty step"),
        );
      }
      const valid = validEntryPoint(from);
      if (Result.isFailure(valid)) return Result.fail(valid.failure);
      state = { ...state, from };
    } else if (Args.startsWith("--", arg)) {
      return Result.fail(parseError(2, `do-driver: unknown flag: ${arg}`));
    } else if (state.task !== "") {
      return Result.fail(
        parseError(
          2,
          `do-driver: multiple task arguments given (already have '${state.task}')`,
        ),
      );
    } else {
      state = { ...state, task: arg };
    }
    remaining = after;
  }
}

const minJobBudgetMinutes = 1;
const maxJobBudgetMinutes = 120;

function requiredOperand(
  message: string,
  remaining: string[],
): Result.Result<Args.RequiredArg, ParseError> {
  const operand = Args.requiredNonEmpty(remaining);
  return operand === undefined
    ? Result.fail(parseError(1, message))
    : Result.succeed(operand);
}

function rejectTrailingOperands(
  op: string,
  remaining: string[],
): Result.Result<void, ParseError> {
  if (remaining.length === 0) return Result.succeed(undefined);
  const head = remaining[0]!;
  return Result.fail(parseError(1, `${op}: unexpected operand '${head}'`));
}

function parseJobStart(values: string[]): Result.Result<DriverOp, ParseError> {
  const jobId = requiredOperand("id required", values);
  if (Result.isFailure(jobId)) return Result.fail(jobId.failure);
  const jobName = requiredOperand("name required", jobId.success.rest);
  if (Result.isFailure(jobName)) return Result.fail(jobName.failure);
  const jobStep = requiredOperand("step required", jobName.success.rest);
  if (Result.isFailure(jobStep)) return Result.fail(jobStep.failure);
  const validStep = validWorkflowStep(jobStep.success.value);
  if (Result.isFailure(validStep)) return Result.fail(validStep.failure);
  const budget = parseBudget(jobStep.success.rest);
  if (Result.isFailure(budget)) return Result.fail(budget.failure);
  const trailing = rejectTrailingOperands(
    "job-start",
    jobStep.success.rest.slice(1),
  );
  if (Result.isFailure(trailing)) return Result.fail(trailing.failure);
  return Result.succeed({
    _tag: "DriverJobStart",
    id: jobId.success.value,
    name: jobName.success.value,
    step: jobStep.success.value,
    budgetMinutes: budget.success,
  });
}

function parseBudget(
  remaining: string[],
): Result.Result<Option.Option<number>, ParseError> {
  if (remaining.length === 0) return Result.succeed(Option.none());
  const text = remaining[0]!;
  const minutes = parseIntStrict(text);
  if (
    minutes !== null &&
    minutes >= minJobBudgetMinutes &&
    minutes <= maxJobBudgetMinutes
  ) {
    return Result.succeed(Option.some(minutes));
  }
  return Result.fail(
    parseError(
      1,
      `job-start: budgetMinutes must be an integer between ${minJobBudgetMinutes} and ${maxJobBudgetMinutes}`,
    ),
  );
}

// The original core's Data.Int.fromString: optional sign, decimal digits, int32 range.
function parseIntStrict(text: string): number | null {
  if (!/^[+-]?[0-9]+$/.test(text)) return null;
  const value = parseInt(text, 10);
  return (value | 0) === value ? value : null;
}

function parseJobEnd(values: string[]): Result.Result<DriverOp, ParseError> {
  const jobId = requiredOperand("id required", values);
  if (Result.isFailure(jobId)) return Result.fail(jobId.failure);
  const outcomeValue = requiredOperand(
    `outcome required (${jobOutcomeNames.join("|")})`,
    jobId.success.rest,
  );
  if (Result.isFailure(outcomeValue)) return Result.fail(outcomeValue.failure);
  const outcome = validJobOutcome(outcomeValue.success.value);
  if (Result.isFailure(outcome)) return Result.fail(outcome.failure);
  const trailing = rejectTrailingOperands(
    "job-end",
    outcomeValue.success.rest.slice(1),
  );
  if (Result.isFailure(trailing)) return Result.fail(trailing.failure);
  return Result.succeed({
    _tag: "DriverJobEnd",
    id: jobId.success.value,
    outcome: outcome.success,
    verification: optionalHead(outcomeValue.success.rest),
  });
}

type ParsedSync = {
  noVcs: boolean | null;
  base: Option.Option<string>;
  stack: boolean;
};

/** Parse sync flags, rejecting conflicting VCS/base/stack combinations. */
export function parseSyncOp(args: string[]): Result.Result<SyncOp, ParseError> {
  let state: ParsedSync = { noVcs: null, base: Option.none(), stack: false };
  let remaining = args;
  for (;;) {
    if (remaining.length === 0) break;
    const arg = remaining[0]!;
    const after = remaining.slice(1);
    if (arg === "--stack") {
      if (state.stack) {
        return Result.fail(
          parseError(2, "sync: --stack may be passed only once"),
        );
      }
      state = { ...state, stack: true };
      remaining = after;
    } else if (arg === "--base") {
      const branch = Args.requiredNonEmpty(after);
      if (branch === undefined) {
        return Result.fail(
          parseError(2, "sync: --base requires a branch argument"),
        );
      }
      if (Option.isSome(state.base)) {
        return Result.fail(
          parseError(2, "sync: --base may be passed only once"),
        );
      }
      state = { ...state, base: Option.some(branch.value) };
      remaining = branch.rest;
    } else if (Args.startsWith("--", arg)) {
      return Result.fail(
        parseError(
          2,
          `sync: unknown flag: ${arg}\nUsage: sync <noVcs> [--base <branch> | --stack]`,
        ),
      );
    } else {
      const value = parseBoolean(arg);
      if (value === null) {
        return Result.fail(
          parseError(2, `sync: noVcs must be 'true' or 'false', got '${arg}'`),
        );
      }
      if (state.noVcs !== null) {
        return Result.fail(
          parseError(2, "sync: noVcs may be passed only once"),
        );
      }
      state = { ...state, noVcs: value };
      remaining = after;
    }
  }
  if (state.noVcs === null) {
    return Result.fail(
      parseError(
        2,
        "sync: noVcs is required (true or false)\nUsage: sync <noVcs> [--base <branch> | --stack]",
      ),
    );
  }
  if (Option.isSome(state.base) && state.stack) {
    return Result.fail(
      parseError(2, "sync: --base and --stack are mutually exclusive"),
    );
  }
  if (state.noVcs && (Option.isSome(state.base) || state.stack)) {
    return Result.fail(
      parseError(
        2,
        "sync: --base/--stack are incompatible with --no-vcs\n       --no-vcs skips branch/commit/PR; the base has no effect.",
      ),
    );
  }
  return Result.succeed({
    _tag: "Sync",
    noVcs: state.noVcs,
    base: state.base,
    stack: state.stack,
  });
}

function parseBoolean(value: string): boolean | null {
  switch (value) {
    case "true":
      return true;
    case "false":
      return false;
    default:
      return null;
  }
}

/** Parse done, which accepts no arguments. */
export function parseDoneOp(args: string[]): Result.Result<DoneOp, ParseError> {
  return args.length === 0
    ? Result.succeed({ _tag: "Done" })
    : Result.fail(parseError(1, "done: this command accepts no arguments"));
}

/** Parse a nickel-cli subcommand into its typed operation. */
export function parseNickelOp(
  args: string[],
): Result.Result<NickelOp, ParseError> {
  const required = Args.requiredNonEmpty(args);
  if (required === undefined) {
    return Result.fail(
      parseError(2, "Usage: nickel-cli <cli|cli_seed> [args...]"),
    );
  }
  const { value: command, rest } = required;
  if (command === "cli") {
    if (rest.length === 0) return Result.succeed({ _tag: "NickelCli" });
    return Result.fail(parseError(2, "nickel-cli: cli accepts no arguments"));
  }
  if (command === "cli_seed") {
    const entry = Args.requiredNonEmpty(rest);
    if (entry === undefined) {
      return Result.fail(
        parseError(2, "nickel-cli: cli_seed requires an entry point"),
      );
    }
    const valid = validEntryPoint(entry.value);
    if (Result.isFailure(valid)) return Result.fail(valid.failure);
    if (entry.rest.length === 0) {
      return Result.succeed({ _tag: "NickelCliSeed", from: entry.value });
    }
    return Result.fail(
      parseError(2, "nickel-cli: cli_seed accepts one entry point"),
    );
  }
  return Result.fail(parseError(2, `nickel-cli: unknown field: ${command}`));
}

function validEntryPoint(entry: string): Result.Result<void, ParseError> {
  return (workflowEntryPoints as readonly string[]).includes(entry)
    ? Result.succeed(undefined)
    : Result.fail(
        parseError(
          2,
          `do-driver: unknown --from entry point '${entry}' (allowed: ${workflowEntryPoints.join(", ")})`,
        ),
      );
}

function validWorkflowStep(step: string): Result.Result<void, ParseError> {
  return (workflowSteps as readonly string[]).includes(step)
    ? Result.succeed(undefined)
    : Result.fail(
        parseError(
          2,
          `do-driver: unknown step '${step}' (steps: ${workflowSteps.join(", ")})`,
        ),
      );
}

function validStepStatus(status: string): Result.Result<void, ParseError> {
  return (stepStatuses as readonly string[]).includes(status)
    ? Result.succeed(undefined)
    : Result.fail(
        parseError(
          1,
          `do-results: invalid status '${status}' (${stepStatuses.join("|")})`,
        ),
      );
}

function validJobOutcome(
  value: string,
): Result.Result<State.JobOutcome, ParseError> {
  const outcome = State.parseJobOutcome(value);
  return Option.isNone(outcome)
    ? Result.fail(
        parseError(
          1,
          `do-driver: invalid outcome '${value}' (${jobOutcomeNames.join("|")})`,
        ),
      )
    : Result.succeed(outcome.value);
}

function parseError(code: number, message: string): ParseError {
  return { code, message };
}

// Resolve execution context. Only a parsed restarting driver init may discard
// unreadable persisted state; all other operations fail before dispatch.
export function resolveWorkflowContext(
  captureOutput: boolean,
  allowCorruptState: boolean,
  stateRoot: string | null,
  workspaceDir: string | null,
): Effect.Effect<Result.Result<WorkflowContext, string>, never, StateStore> {
  return Effect.gen(function* () {
    let rootResult: Result.Result<string, string>;
    if (workspaceDir === null) {
      rootResult = Result.succeed(yield* Sys.cwd());
    } else {
      const workspace = workspaceDir;
      rootResult = yield* Effect.catchDefect(
        Effect.map(
          Sys.realpath(workspace),
          (root): Result.Result<string, string> => Result.succeed(root),
        ),
        (defect): Effect.Effect<Result.Result<string, string>> =>
          Effect.succeed(
            Result.fail(
              `workflow: workspace directory '${workspace}' does not exist or is unreadable: ${errorText(defect)}`,
            ),
          ),
      );
    }
    if (Result.isFailure(rootResult)) return Result.fail(rootResult.failure);
    const root = rootResult.success;
    const vcsOverrideText = yield* Sys.getEnv("VCS_OVERRIDE");
    const forgeOverrideText = yield* Sys.getEnv("FORGE_OVERRIDE");
    const store = yield* State.resolveStore({
      stateDir: root,
      stateRoot: Option.fromNullishOr(stateRoot),
    });
    const stateResult = yield* State.readState({ store });
    if (Result.isFailure(stateResult) && !allowCorruptState) {
      return Result.fail(
        Context.stateCorruptError(
          "workflow",
          stateResult.failure,
          "resolve the reported state-read error before choosing a run or base",
        ),
      );
    }
    const jjPresent = yield* Sys.isDir(`${root}/.jj`);
    const gitPresent = yield* Sys.isDir(`${root}/.git`);
    const state: Option.Option<State.State> = Result.isFailure(stateResult)
      ? Option.none()
      : stateResult.success;
    const stateVcs: string | null = Option.match(state, {
      onNone: () => null,
      onSome: (current) =>
        Args.nonEmpty(State.stateGet("vcs", current)) ?? null,
    });
    const stateForge: string | null = Option.match(state, {
      onNone: () => null,
      onSome: (current) =>
        Args.nonEmpty(State.stateGet("forge", current)) ?? null,
    });
    const vcsOverride: string | null =
      stateVcs !== null ? null : (Args.nonEmpty(vcsOverrideText) ?? null);
    const forgeOverride: string | null =
      stateForge !== null ? null : (Args.nonEmpty(forgeOverrideText) ?? null);
    const baseValue = Option.match(state, {
      onNone: () => undefined,
      onSome: (current) => Args.nonEmpty(State.stateGet("base", current)),
    });
    const vcs = Vcs.detectVcs(vcsOverride, stateVcs, jjPresent, gitPresent);
    const partial: WorkflowContext = {
      stateDir: root,
      store,
      vcs,
      forge: "unknown",
      base: baseValue,
      captureOutput,
    };
    const remote = yield* Vcs.remoteUrlValue(partial);
    const forge = Forge.detectForge(forgeOverride, stateForge, remote);
    return Result.succeed({ ...partial, forge });
  });
}

// Resolve the execution context and run one parsed operation against it.
// Adapters encode resolution failures and operation outcomes into their own
// result shape.
export function runResolved<A>(
  captureOutput: boolean,
  allowCorruptState: boolean,
  stateRoot: string | null,
  workspaceDir: string | null,
  runner: (
    context: WorkflowContext,
    operation: A,
  ) => Effect.Effect<Outcome.OpOutcome, never, StateStore>,
  operation: A,
): Effect.Effect<Result.Result<Outcome.OpOutcome, string>, never, StateStore> {
  return Effect.gen(function* () {
    const resolved = yield* resolveWorkflowContext(
      captureOutput,
      allowCorruptState,
      stateRoot,
      workspaceDir,
    );
    if (Result.isFailure(resolved)) return Result.fail(resolved.failure);
    const outcome = yield* runner(resolved.success, operation);
    return Result.succeed(outcome);
  });
}

// Recovery is deliberately limited to the parsed restart form of init.
export function allowsCorruptState(operation: DriverOp): boolean {
  return operation._tag === "DriverInit" ? operation.restart : false;
}

// Dispatch parsed result commands under one exclusive state transition.
export function runResultsOp(
  context: WorkflowContext,
  operation: ResultsOp,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  switch (operation._tag) {
    case "ResultsInit":
      return withStateMutation(context, Results.runInit(context));
    case "ResultsStepStart":
      return withStateMutation(
        context,
        Results.runStepStart(context, operation.name),
      );
    case "ResultsStepEnd":
      return withStateMutation(
        context,
        Results.runStepEnd(
          context,
          operation.status,
          operation.verification,
          operation.reason,
        ),
      );
    case "ResultsStep":
      return withStateMutation(
        context,
        Results.runStep(
          context,
          operation.name,
          operation.status,
          operation.verification,
          operation.startedAt,
          operation.completedAt,
          operation.reason,
        ),
      );
    case "ResultsSet":
      return withStateMutation(
        context,
        Results.runSet(context, operation.field, operation.value),
      );
  }
}

// Dispatch driver lifecycle commands; reporting does not mutate state.
export function runDriverOp(
  context: WorkflowContext,
  operation: DriverOp,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  switch (operation._tag) {
    case "DriverInit":
      return withStateMutation(
        context,
        Results.runDriverInit(context, {
          review: operation.review,
          noVcs: operation.noVcs,
          minimal: operation.minimal,
          restart: operation.restart,
          from: operation.from,
          task: operation.task,
        }),
      );
    case "DriverStart":
      return withStateMutation(
        context,
        Results.runStepStart(context, operation.step),
      );
    case "DriverEnd":
      return withStateMutation(
        context,
        Results.runStepEnd(
          context,
          operation.status,
          operation.verification,
          operation.reason,
        ),
      );
    case "DriverSkip":
      return withStateMutation(
        context,
        Results.runDriverSkip(context, operation.step, operation.reason),
      );
    case "DriverSet":
      return withStateMutation(
        context,
        Results.runSet(context, operation.field, operation.value),
      );
    case "DriverSummary":
      return DoneReport.run(context);
    case "DriverState":
      return Results.runState(context);
    case "DriverMigrate":
      return withStateMutation(context, Results.runMigrate(context));
    case "DriverJobStart":
      return withStateMutation(
        context,
        Results.runJobStart(context, {
          id: operation.id,
          name: operation.name,
          step: operation.step,
          budgetMinutes: operation.budgetMinutes,
        }),
      );
    case "DriverJobEnd":
      return withStateMutation(
        context,
        Results.runJobEnd(context, {
          id: operation.id,
          outcome: operation.outcome,
          verification: operation.verification,
        }),
      );
  }
}

// Delegate the ordered sync transaction under the same state transaction.
export function runSyncOp(
  context: WorkflowContext,
  operation: SyncOp,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return withStateMutation(
    context,
    SyncWorkflow.run(context, {
      noVcs: operation.noVcs,
      base: operation.base,
      stack: operation.stack,
    }),
  );
}

function withStateMutation(
  context: WorkflowContext,
  action: Effect.Effect<Outcome.OpOutcome, never, StateStore>,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const result = yield* State.withStateTransaction(context, action);
    return Result.isFailure(result)
      ? Outcome.failure(1, `${result.failure}\n`)
      : result.success;
  });
}

// Delegate done reporting and rendering.
export function runDoneOp(
  context: WorkflowContext,
  _operation: DoneOp,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return DoneReport.run(context);
}

// Forward the parsed Nickel request to the shared Node adapter.
export function runNickelOp(
  context: WorkflowContext,
  operation: NickelOp,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  switch (operation._tag) {
    case "NickelCli":
      return NickelRuntime.run(context, null);
    case "NickelCliSeed":
      return NickelRuntime.run(context, operation.from);
  }
}
