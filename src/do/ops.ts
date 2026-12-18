// Operation algebra, parsers, context resolution and dispatch (ported from
// Agency.Scripts.Do.Ops). Parse failures carry the legacy script's exit
// status and stderr text.

import { Data, Effect } from "effect";
import * as Match from "effect/Match";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import {
  EntryPoint,
  ForgeKind,
  JobOutcome,
  StepName,
  StepStatus,
  entryPointCodec,
  jobOutcomeCodec,
  jobOutcomeNames,
  stepNameCodec,
  stepStatuses,
  stepStatusCodec,
  wire,
  workflowEntryPoints,
  workflowSteps,
} from "../vocabularies.js";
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

// Parse failures carry the legacy script's exit status and stderr text.
export type ParseError = {
  code: number;
  message: string;
};

// do-results command algebra.
export type ResultsOp = Data.TaggedEnum<{
  ResultsInit: {};
  ResultsStepStart: { readonly name: StepName };
  ResultsStepEnd: {
    readonly status: StepStatus;
    readonly verification: string;
    readonly reason: Option.Option<string>;
  };
  ResultsStep: {
    readonly name: StepName;
    readonly status: StepStatus;
    readonly verification: string;
    readonly startedAt: string;
    readonly completedAt: string;
    readonly reason: Option.Option<string>;
  };
  ResultsSet: { readonly field: string; readonly value: string };
}>;
/** Constructor bundle for {@link ResultsOp} tagged values. */
export const ResultsOp = Data.taggedEnum<ResultsOp>();

/** Options for driver init: mode switches, seed, and task label. */
export type DriverInitOptions = {
  review: boolean;
  noVcs: boolean;
  minimal: boolean;
  restart: boolean;
  from: Option.Option<EntryPoint>;
  task: string;
};

/** Options for starting a worker job: id, name, step, and time budget. */
export type DriverJobStartOptions = {
  id: string;
  name: string;
  step: StepName;
  budgetMinutes: Option.Option<number>;
};

/** Options for ending a worker job: id, outcome, and verification/reason. */
export type DriverJobEndOptions = {
  id: string;
  outcome: JobOutcome;
  verification: Option.Option<string>;
};

// do-driver command algebra.
export type DriverOp = Data.TaggedEnum<{
  DriverInit: DriverInitOptions;
  DriverStart: { readonly step: StepName };
  DriverEnd: {
    readonly status: StepStatus;
    readonly verification: string;
    readonly reason: Option.Option<string>;
  };
  DriverSkip: { readonly step: StepName; readonly reason: string };
  DriverSet: { readonly field: string; readonly value: string };
  DriverSummary: {};
  DriverState: {};
  DriverMigrate: {};
  DriverJobStart: DriverJobStartOptions;
  DriverJobEnd: DriverJobEndOptions;
}>;
/** Constructor bundle for {@link DriverOp} tagged values. */
export const DriverOp = Data.taggedEnum<DriverOp>();

// Parsed sync options. The parser enforces that noVcs, base, and stack
// combinations are valid; callers constructing this type directly bypass
// that boundary by design.
export type SyncOp = Data.TaggedEnum<{
  Sync: {
    readonly noVcs: boolean;
    readonly base: Option.Option<string>;
    readonly stack: boolean;
  };
}>;
/** Constructor bundle for {@link SyncOp} tagged values. */
export const SyncOp = Data.taggedEnum<SyncOp>();

// steps/done accepts no arguments.
export type DoneOp = Data.TaggedEnum<{
  Done: {};
}>;
/** Constructor bundle for {@link DoneOp} tagged values. */
export const DoneOp = Data.taggedEnum<DoneOp>();

// Nickel workflow command algebra.
export type NickelOp = Data.TaggedEnum<{
  NickelCli: {};
  NickelCliSeed: { readonly from: EntryPoint };
}>;
/** Constructor bundle for {@link NickelOp} tagged values. */
export const NickelOp = Data.taggedEnum<NickelOp>();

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
      return Result.succeed(ResultsOp.ResultsInit());
    case "step-start": {
      const required = Args.requiredNonEmpty(rest);
      if (required === undefined)
        return Result.fail(parseError(1, "name required"));
      const valid = validWorkflowStep(required.value);
      if (Result.isFailure(valid)) return Result.fail(valid.failure);
      return Result.succeed(
        ResultsOp.ResultsStepStart({ name: valid.success }),
      );
    }
    case "step-end": {
      const required = Args.requiredNonEmpty(rest);
      if (required === undefined)
        return Result.fail(
          parseError(1, "status required (passed|failed|skipped)"),
        );
      const valid = validStepStatus(required.value);
      if (Result.isFailure(valid)) return Result.fail(valid.failure);
      return Result.succeed(
        ResultsOp.ResultsStepEnd({
          status: valid.success,
          verification: headOrEmpty(required.rest),
          reason: optionalHead(required.rest.slice(1)),
        }),
      );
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
      return Result.succeed(
        ResultsOp.ResultsStep({
          name: validName.success,
          status: validStatus.success,
          verification,
          startedAt,
          completedAt,
          reason: optionalHead(tail),
        }),
      );
    }
    case "set": {
      const field = Args.requiredNonEmpty(rest);
      if (field === undefined)
        return Result.fail(parseError(1, "field required"));
      const value = Args.requiredNonEmpty(field.rest);
      if (value === undefined)
        return Result.fail(parseError(1, "value required"));
      return Result.succeed(
        ResultsOp.ResultsSet({ field: field.value, value: value.value }),
      );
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
      return Result.succeed(DriverOp.DriverStart({ step: valid.success }));
    }
    case "end": {
      const required = Args.requiredNonEmpty(rest);
      if (required === undefined)
        return Result.fail(
          parseError(1, "status required (passed|failed|skipped)"),
        );
      const valid = validStepStatus(required.value);
      if (Result.isFailure(valid)) return Result.fail(valid.failure);
      return Result.succeed(
        DriverOp.DriverEnd({
          status: valid.success,
          verification: headOrEmpty(required.rest),
          reason: optionalHead(required.rest.slice(1)),
        }),
      );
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
      return Result.succeed(
        DriverOp.DriverSkip({ step: valid.success, reason: reason.value }),
      );
    }
    case "set": {
      const field = Args.requiredNonEmpty(rest);
      if (field === undefined)
        return Result.fail(parseError(1, "field required"));
      const value = Args.requiredNonEmpty(field.rest);
      if (value === undefined)
        return Result.fail(parseError(1, "value required"));
      return Result.succeed(
        DriverOp.DriverSet({ field: field.value, value: value.value }),
      );
    }
    case "summary":
      return Result.succeed(DriverOp.DriverSummary());
    case "state":
      return Result.succeed(DriverOp.DriverState());
    case "migrate":
      return Result.succeed(DriverOp.DriverMigrate());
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
    from: Option.none(),
    task: "",
  };
  let remaining = args;
  for (;;) {
    if (remaining.length === 0) {
      if (
        state.review &&
        Option.isSome(state.from) &&
        !EntryPoint.$is("default")(state.from.value)
      ) {
        const fromText = wire(state.from.value);
        return Result.fail(
          parseError(
            2,
            `do-driver: --review is incompatible with --from=${fromText}\n` +
              `         --from=${fromText} starts past research, where the plan-approval pause lives.\n` +
              "         drop --review if the plan is already approved, or drop --from for a full workflow.",
          ),
        );
      }
      return Result.succeed(DriverOp.DriverInit(state));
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
      state = { ...state, from: Option.some(valid.success) };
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
  return Result.succeed(
    DriverOp.DriverJobStart({
      id: jobId.success.value,
      name: jobName.success.value,
      step: validStep.success,
      budgetMinutes: budget.success,
    }),
  );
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
  return Result.succeed(
    DriverOp.DriverJobEnd({
      id: jobId.success.value,
      outcome: outcome.success,
      verification: optionalHead(outcomeValue.success.rest),
    }),
  );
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
  return Result.succeed(
    SyncOp.Sync({
      noVcs: state.noVcs,
      base: state.base,
      stack: state.stack,
    }),
  );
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
    ? Result.succeed(DoneOp.Done())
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
    if (rest.length === 0) return Result.succeed(NickelOp.NickelCli());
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
      return Result.succeed(NickelOp.NickelCliSeed({ from: valid.success }));
    }
    return Result.fail(
      parseError(2, "nickel-cli: cli_seed accepts one entry point"),
    );
  }
  return Result.fail(parseError(2, `nickel-cli: unknown field: ${command}`));
}

function validEntryPoint(entry: string): Result.Result<EntryPoint, ParseError> {
  const parsed = entryPointCodec.parse(entry);
  return Option.isNone(parsed)
    ? Result.fail(
        parseError(
          2,
          `do-driver: unknown --from entry point '${entry}' (allowed: ${workflowEntryPoints.join(", ")})`,
        ),
      )
    : Result.succeed(parsed.value);
}

function validWorkflowStep(step: string): Result.Result<StepName, ParseError> {
  const parsed = stepNameCodec.parse(step);
  return Option.isNone(parsed)
    ? Result.fail(
        parseError(
          2,
          `do-driver: unknown step '${step}' (steps: ${workflowSteps.join(", ")})`,
        ),
      )
    : Result.succeed(parsed.value);
}

function validStepStatus(
  status: string,
): Result.Result<StepStatus, ParseError> {
  const parsed = stepStatusCodec.parse(status);
  return Option.isNone(parsed)
    ? Result.fail(
        parseError(
          1,
          `do-results: invalid status '${status}' (${stepStatuses.join("|")})`,
        ),
      )
    : Result.succeed(parsed.value);
}

function validJobOutcome(value: string): Result.Result<JobOutcome, ParseError> {
  const outcome = jobOutcomeCodec.parse(value);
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
export const resolveWorkflowContext = Effect.fn("Ops.resolveWorkflowContext")(
  function* (
    captureOutput: boolean,
    allowCorruptState: boolean,
    stateRoot: string | null,
    workspaceDir: string | null,
  ): Effect.fn.Return<
    Result.Result<WorkflowContext, string>,
    never,
    StateStore
  > {
    let rootResult: Result.Result<string, string>;
    if (workspaceDir === null) {
      rootResult = Result.succeed(yield* Sys.cwd());
    } else {
      const workspace = workspaceDir;
      const resolved = yield* Effect.result(Sys.realpath(workspace));
      rootResult = Result.isFailure(resolved)
        ? Result.fail(
            `workflow: workspace directory '${workspace}' does not exist or is unreadable: ${errorText(resolved.failure)}`,
          )
        : Result.succeed(resolved.success);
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
      forge: ForgeKind.unknown(),
      base: baseValue,
      captureOutput,
    };
    const remote = yield* Vcs.remoteUrlValue(partial);
    const forge = Forge.detectForge(forgeOverride, stateForge, remote);
    return Result.succeed({ ...partial, forge });
  },
);

// Resolve the execution context and run one parsed operation against it.
// Adapters encode resolution failures and operation outcomes into their own
// result shape.
export const runResolved = Effect.fn("Ops.runResolved")(function* <A>(
  captureOutput: boolean,
  allowCorruptState: boolean,
  stateRoot: string | null,
  workspaceDir: string | null,
  runner: (
    context: WorkflowContext,
    operation: A,
  ) => Effect.Effect<Outcome.OpOutcome, never, StateStore>,
  operation: A,
): Effect.fn.Return<
  Result.Result<Outcome.OpOutcome, string>,
  never,
  StateStore
> {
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

// Recovery is deliberately limited to the parsed restart form of init.
export function allowsCorruptState(operation: DriverOp): boolean {
  return DriverOp.$is("DriverInit")(operation) ? operation.restart : false;
}

// Dispatch parsed result commands under one exclusive state transition.
export const runResultsOp = Effect.fn("Ops.runResultsOp")(function* (
  context: WorkflowContext,
  operation: ResultsOp,
): Effect.fn.Return<Outcome.OpOutcome, never, StateStore> {
  return yield* Match.valueTags(operation, {
    ResultsInit: () => withStateMutation(context, Results.runInit(context)),
    ResultsStepStart: (op) =>
      withStateMutation(context, Results.runStepStart(context, op.name)),
    ResultsStepEnd: (op) =>
      withStateMutation(
        context,
        Results.runStepEnd(context, op.status, op.verification, op.reason),
      ),
    ResultsStep: (op) =>
      withStateMutation(
        context,
        Results.runStep(
          context,
          op.name,
          op.status,
          op.verification,
          op.startedAt,
          op.completedAt,
          op.reason,
        ),
      ),
    ResultsSet: (op) =>
      withStateMutation(context, Results.runSet(context, op.field, op.value)),
  });
});

// Dispatch driver lifecycle commands; reporting does not mutate state.
export const runDriverOp = Effect.fn("Ops.runDriverOp")(function* (
  context: WorkflowContext,
  operation: DriverOp,
): Effect.fn.Return<Outcome.OpOutcome, never, StateStore> {
  return yield* Match.valueTags(operation, {
    DriverInit: (op) =>
      withStateMutation(
        context,
        Results.runDriverInit(context, {
          review: op.review,
          noVcs: op.noVcs,
          minimal: op.minimal,
          restart: op.restart,
          from: op.from,
          task: op.task,
        }),
      ),
    DriverStart: (op) =>
      withStateMutation(context, Results.runStepStart(context, op.step)),
    DriverEnd: (op) =>
      withStateMutation(
        context,
        Results.runStepEnd(context, op.status, op.verification, op.reason),
      ),
    DriverSkip: (op) =>
      withStateMutation(
        context,
        Results.runDriverSkip(context, op.step, op.reason),
      ),
    DriverSet: (op) =>
      withStateMutation(context, Results.runSet(context, op.field, op.value)),
    DriverSummary: () => DoneReport.run(context),
    DriverState: () => Results.runState(context),
    DriverMigrate: () =>
      withStateMutation(context, Results.runMigrate(context)),
    DriverJobStart: (op) =>
      withStateMutation(
        context,
        Results.runJobStart(context, {
          id: op.id,
          name: op.name,
          step: op.step,
          budgetMinutes: op.budgetMinutes,
        }),
      ),
    DriverJobEnd: (op) =>
      withStateMutation(
        context,
        Results.runJobEnd(context, {
          id: op.id,
          outcome: op.outcome,
          verification: op.verification,
        }),
      ),
  });
});

// Delegate the ordered sync transaction under the same state transaction.
export const runSyncOp = Effect.fn("Ops.runSyncOp")(function* (
  context: WorkflowContext,
  operation: SyncOp,
): Effect.fn.Return<Outcome.OpOutcome, never, StateStore> {
  return yield* withStateMutation(
    context,
    SyncWorkflow.run(context, {
      noVcs: operation.noVcs,
      base: operation.base,
      stack: operation.stack,
    }),
  );
});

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
export const runDoneOp = Effect.fn("Ops.runDoneOp")(function* (
  context: WorkflowContext,
  _operation: DoneOp,
): Effect.fn.Return<Outcome.OpOutcome, never, StateStore> {
  return yield* DoneReport.run(context);
});

// Forward the parsed Nickel request to the shared Node adapter.
export const runNickelOp = Effect.fn("Ops.runNickelOp")(function* (
  context: WorkflowContext,
  operation: NickelOp,
): Effect.fn.Return<Outcome.OpOutcome, never, StateStore> {
  return yield* Match.valueTags(operation, {
    NickelCli: () => NickelRuntime.run(context, null),
    NickelCliSeed: (op) => NickelRuntime.run(context, wire(op.from)),
  });
});
