// do-results operation implementations (ported from
// Agency.Scripts.Do.Results). State reads and writes go through the SQLite
// snapshot seam; each operation runs inside one state transaction.

import { Effect } from "effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Args from "./args.js";
import * as Context from "./context.js";
import type { WorkflowContext } from "./context.js";
import * as Forge from "./forge.js";
import { formatEpochIso, isoToEpoch, nowIso } from "./iso.js";
import * as Outcome from "./outcome.js";
import { errorText, failText, failWithCode } from "./outcome.js";
import * as State from "./state.js";
import type { StateStore } from "./state-store.js";
import * as Vcs from "./vcs.js";

// The legacy reset primitive: it still resets whatever it finds — no prior
// run, stale extras, even corrupt state — EXCEPT for one invariant it must
// never destroy: live worker jobs. A stray init would delete the jobs ledger,
// and every later `job-end` would then fail `no unfinished job`, defeating the
// liveness guarantee. Unfinished jobs block init with the same blocker shape
// the other gates use.
export function runInit(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const existing = yield* State.readState(context);
    const blocking =
      Result.isSuccess(existing) && Option.isSome(existing.success)
        ? State.unfinishedJobs(existing.success.value)
        : [];
    if (blocking.length === 0) {
      const timestamp = yield* Effect.sync(nowIso);
      const state = State.initState(timestamp);
      yield* State.writeState(context, state);
      return Outcome.withValue(
        State.encodeState(state),
        Outcome.withStdout(`init: startedAt=${timestamp}\n`),
      );
    }
    return failText(
      `do-results: unfinished job(s) block init: ${State.jobIdList(blocking)} — resolve with job-end first`,
    );
  });
}

function withLoadedState(
  context: WorkflowContext,
  action: (
    state: State.State,
  ) => Effect.Effect<Outcome.OpOutcome, never, StateStore>,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const loaded = yield* loadState(context);
    if (Result.isFailure(loaded)) return failText(loaded.failure);
    return yield* action(loaded.success);
  });
}

/** Begin a pending workflow step and persist the updated state. */
export function runStepStart(
  context: WorkflowContext,
  name: string,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return withLoadedState(context, (state) =>
    Effect.gen(function* () {
      if (Option.isSome(state.pendingStep)) {
        const pending = state.pendingStep.value;
        return failText(
          `do-results: pendingStep '${pending.name}' already active — call step-end before starting '${name}'`,
        );
      }
      const timestamp = yield* Effect.sync(nowIso);
      const pending = { name, startedAt: timestamp };
      const updated = State.startPending(pending, state);
      yield* State.writeState(context, updated);
      return Outcome.withValue(
        objectValue([
          [
            "pendingStep",
            Option.getOrNull(State.stateGetJson("pendingStep", updated)),
          ],
        ]),
        Outcome.withStdout(`pending: ${name}\n`),
      );
    }),
  );
}

// Unfinished jobs block every path that records the step as complete —
// step-end and the corrective `step` record alike — so neither can yield
// while the step's jobs are still open; the terminal `done` step watches
// every job (see below), other steps only their own. The first argument
// names the operation being blocked so the message reports what the caller
// actually invoked (`"step-end"` from `runStepEnd` and `runDriverSkip`, whose
// step-end half is what refuses, `"step"` from `runStep`); every caller
// otherwise surfaces this one message verbatim.
function unfinishedJobBlocker(
  operation: string,
  stepName: string,
  state: State.State,
): string | null {
  // `done` is the global yield: recording it lets `terminalize` mark the
  // whole run complete, so it must consider ALL unfinished jobs, not only
  // `done`-owned ones — the same predicate `DoneSummary.run` uses. Any other
  // step blocks only on the jobs it owns.
  const open = State.unfinishedJobs(state);
  const blocking =
    stepName === "done" ? open : open.filter((job) => job.step === stepName);
  if (blocking.length === 0) return null;
  return (
    `do-results: unfinished job(s) block ${operation} for '${stepName}': ` +
    `${State.jobIdList(blocking)} — resolve with job-end first (non-completed outcomes require a verification reason)`
  );
}

// A skipped completion must carry a reason (#61). The invariant itself lives
// in `State.validStep` so every write path shares one check; this guard exists
// only to refuse EARLY — before `nowIso` and before the job blocker — so a
// refused `end` leaves the pendingStep intact for a corrected retry with a
// reason.
function skippedReasonGuard(
  status: string,
  reason: Option.Option<string>,
): string | null {
  return status === "skipped" && Option.isNone(reason)
    ? "do-results: reason required for skipped status — record why the step did not run"
    : null;
}

/** Complete the pending workflow step and persist the updated state. */
export function runStepEnd(
  context: WorkflowContext,
  status: string,
  verification: string,
  reason: Option.Option<string>,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return withLoadedState(context, (state) => {
    if (Option.isNone(state.pendingStep)) {
      return Effect.succeed(
        failText("do-results: no pendingStep — call step-start first"),
      );
    }
    const pending = state.pendingStep.value;
    const guard = skippedReasonGuard(status, reason);
    if (guard !== null) return Effect.succeed(failText(guard));
    const blocker = unfinishedJobBlocker("step-end", pending.name, state);
    if (blocker !== null) return Effect.succeed(failText(blocker));
    return Effect.gen(function* () {
      const completed = yield* Effect.sync(nowIso);
      const timing = yield* validInterval(pending.startedAt, completed);
      const parsedStatus = State.parseStepStatus(status);
      const step: Option.Option<State.Step> =
        Result.isFailure(timing) || Option.isNone(parsedStatus)
          ? Option.none()
          : Option.some({
              name: pending.name,
              status: parsedStatus.value,
              verification,
              startedAt: pending.startedAt,
              completedAt: completed,
              reason,
            });
      if (Option.isNone(step)) {
        return failText(
          Result.isFailure(timing)
            ? timing.failure
            : `state: invalid step status '${status}'`,
        );
      }
      const appended = State.appendStep(step.value, state);
      if (Result.isFailure(appended)) return failText(appended.failure);
      const updated = terminalize(
        pending.name,
        status,
        State.finishPending(appended.success),
      );
      yield* State.writeState(context, updated);
      return Outcome.withValue(
        recordedStepValue(updated),
        Outcome.withStdout(
          `recorded: ${pending.name} ${status} (steps=${updated.steps.length}, pending=none)\n`,
        ),
      );
    });
  });
}

/** Correctively record a completed step with explicit timestamps and reason. */
export function runStep(
  context: WorkflowContext,
  name: string,
  status: string,
  verification: string,
  startedAt: string,
  completedAt: string,
  reason: Option.Option<string>,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return withLoadedState(context, (state) => {
    const guard = skippedReasonGuard(status, reason);
    if (guard !== null) return Effect.succeed(failText(guard));
    const blocker = unfinishedJobBlocker("step", name, state);
    if (blocker !== null) return Effect.succeed(failText(blocker));
    return Effect.gen(function* () {
      const actualStart = yield* resolveNow(startedAt);
      const actualEnd = yield* resolveNow(completedAt);
      const timing = yield* validInterval(actualStart, actualEnd);
      if (Result.isFailure(timing)) return failText(timing.failure);
      const parsedStatus = State.parseStepStatus(status);
      if (Option.isNone(parsedStatus))
        return failText(`state: invalid step status '${status}'`);
      const step: State.Step = {
        name,
        status: parsedStatus.value,
        verification,
        startedAt: actualStart,
        completedAt: actualEnd,
        reason,
      };
      const appended = State.appendStep(step, state);
      if (Result.isFailure(appended)) return failText(appended.failure);
      const updated = terminalize(name, status, appended.success);
      yield* State.writeState(context, updated);
      return Outcome.withValue(
        recordedStepValue(updated),
        Outcome.withStdout(
          `recorded: ${name} ${status} (steps=${updated.steps.length})\n`,
        ),
      );
    });
  });
}

// Append a worker-owned job under a fresh id with a driver-computed startedAt
// and optional deadline (startedAt + budgetMinutes). Callers supply no
// timestamps, so the ledger's time fields stay trustworthy.
export function runJobStart(
  context: WorkflowContext,
  input: {
    id: string;
    name: string;
    step: string;
    budgetMinutes: Option.Option<number>;
  },
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return withLoadedState(context, (state) =>
    Effect.gen(function* () {
      const started = yield* Effect.sync(nowIso);
      const deadline = deadlineAfter(started, input.budgetMinutes);
      if (Result.isFailure(deadline))
        return failText(`do-driver: ${deadline.failure}`);
      const limit = deadline.success;
      const job: State.Job = {
        id: input.id,
        name: input.name,
        step: input.step,
        startedAt: started,
        deadline: limit,
        finished: Option.none(),
      };
      const deadlineText = Option.isSome(limit)
        ? ` deadline=${limit.value}`
        : "";
      const appended = State.appendJob(job, state);
      if (Result.isFailure(appended)) return failText(appended.failure);
      yield* State.writeState(context, appended.success);
      return Outcome.withValue(
        State.jobJson(job),
        Outcome.withStdout(
          `job-start: ${input.id} step=${input.step}${deadlineText}\n`,
        ),
      );
    }),
  );
}

// A job's deadline is driver-computed as startedAt + budgetMinutes and is
// persisted in the same canonical UTC format as every other timestamp.
function deadlineAfter(
  started: string,
  budget: Option.Option<number>,
): Result.Result<Option.Option<string>, string> {
  if (Option.isNone(budget)) return Result.succeed(Option.none());
  const startedEpoch = isoToEpoch(started);
  if (Result.isFailure(startedEpoch)) return Result.fail(startedEpoch.failure);
  return Result.succeed(
    Option.some(formatEpochIso(startedEpoch.success + budget.value * 60)),
  );
}

// Resolve the named unfinished job with the parsed outcome. The reason
// requirement for non-completed outcomes is enforced inside
// `State.resolveJob`, so every path that ends a job carries it; the finish
// timestamp is driver-computed here.
export function runJobEnd(
  context: WorkflowContext,
  input: {
    id: string;
    outcome: State.JobOutcome;
    verification: Option.Option<string>;
  },
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return withLoadedState(context, (state) =>
    Effect.gen(function* () {
      const completed = yield* Effect.sync(nowIso);
      const resolved = State.resolveJob(
        input.id,
        input.outcome,
        input.verification,
        completed,
        state,
      );
      if (Result.isFailure(resolved)) return failText(resolved.failure);
      yield* State.writeState(context, resolved.success);
      const finishedJob = resolved.success.jobs.find(
        (job) => job.id === input.id,
      );
      const openJob = state.jobs.find((job) =>
        State.unfinishedJobWithId(input.id, job),
      );
      const clampNote =
        openJob !== undefined && State.finishNeedsClamp(openJob, completed)
          ? ` (finish ${completed} precedes startedAt ${openJob.startedAt} — clamped to start)`
          : "";
      const result =
        finishedJob === undefined
          ? null
          : objectValue([
              ["job", State.jobJson(finishedJob)],
              ["clamped", clampNote !== ""],
              ["finishAttemptedAt", completed],
              ["clampNote", clampNote === "" ? null : clampNote],
            ]);
      return Outcome.withValue(
        result,
        Outcome.withStdout(
          `job-end: ${input.id} ${input.outcome}${clampNote}\n`,
        ),
      );
    }),
  );
}

/** Set one state field and persist the updated state. */
export function runSet(
  context: WorkflowContext,
  field: string,
  value: string,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return withLoadedState(context, (state) =>
    Effect.gen(function* () {
      const valid = yield* validateSetValue(context, field, value);
      const updated = ((): Result.Result<State.State, string> => {
        if (Result.isFailure(valid)) return Result.fail(valid.failure);
        const json = jsonValueFor(field, value);
        if (Result.isFailure(json)) return Result.fail(json.failure);
        return State.setField(field, json.success, state);
      })();
      if (Result.isFailure(updated)) return failText(updated.failure);
      const final = updated.success;
      yield* State.writeState(context, final);
      return Outcome.withValue(
        objectValue([
          ["field", field],
          ["value", Option.getOrNull(State.stateGetJson(field, final))],
        ]),
        Outcome.withStdout(`set: ${field}=${value}\n`),
      );
    }),
  );
}

/** Emit the encoded and human-readable workflow state. */
export function runState(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const loaded = yield* loadState(context);
    if (Result.isFailure(loaded)) return failText(loaded.failure);
    return Outcome.withValue(
      State.encodeState(loaded.success),
      Outcome.withStdout(`${State.stringifyState(loaded.success)}\n`),
    );
  });
}

// Import a legacy JSON snapshot exactly once. The source stays untouched; the
// new store, not a shadow file, becomes authoritative immediately.
export function runMigrate(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const existing = yield* State.readState(context);
    if (Result.isFailure(existing)) {
      return failText(
        Context.stateCorruptError(
          "do-driver",
          existing.failure,
          "resolve the store error before migrating",
        ),
      );
    }
    if (Option.isSome(existing.success)) {
      return failText(
        "do-driver: cannot migrate because this worktree already has a SQLite state snapshot",
      );
    }
    const legacy = yield* State.readLegacyState(context.stateDir);
    if (Result.isFailure(legacy)) {
      return failText(
        `do-driver: cannot read legacy workflow state: ${legacy.failure}`,
      );
    }
    if (Option.isNone(legacy.success)) {
      return failText(
        `do-driver: no legacy workflow state at ${State.legacyStatePath(context.stateDir)}`,
      );
    }
    const state = legacy.success.value;
    yield* State.writeState(context, state);
    const verified = yield* State.readState(context);
    if (
      Result.isSuccess(verified) &&
      Option.isSome(verified.success) &&
      State.stringifyState(verified.success.value) ===
        State.stringifyState(state)
    ) {
      return Outcome.withValue(
        objectValue([
          ["state", State.encodeState(state)],
          ["legacyPath", State.legacyStatePath(context.stateDir)],
          ["storePath", State.storePath(context)],
        ]),
        Outcome.withStdout(
          `migrated workflow state to ${State.storePath(context)}; legacy source left unchanged at ${State.legacyStatePath(context.stateDir)}\n`,
        ),
      );
    }
    if (Result.isFailure(verified)) {
      throw new Error(
        Context.stateCorruptError(
          "do-driver",
          verified.failure,
          "verify the imported snapshot before continuing",
        ),
      );
    }
    throw new Error(
      "do-driver: migration verification did not return the imported state",
    );
  });
}

// `base` names the PR-target ref every later diff op resolves and the trunk
// guards compare against; a value that names no ref is rejected here, where
// the caller can still fix the name. The no-vcs sentinel names no ref on
// purpose and passes through.
function validateSetValue(
  context: WorkflowContext,
  field: string,
  value: string,
): Effect.Effect<Result.Result<void, string>, never, never> {
  if (field === "base" && value !== State.noVcsBaseValue) {
    return Vcs.validateBase(context, value);
  }
  return Effect.succeed(Result.succeed(undefined));
}

/** Initialize or restart a workflow run from driver flags. */
export function runDriverInit(
  context: WorkflowContext,
  options: {
    review: boolean;
    noVcs: boolean;
    minimal: boolean;
    restart: boolean;
    from: string;
    task: string;
  },
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const existing = yield* State.readState(context);
    if (Result.isFailure(existing) && !options.restart) {
      return failText(
        Context.stateCorruptError(
          "do-driver",
          existing.failure,
          "restore it or run init --restart",
        ),
      );
    }
    if (
      Result.isSuccess(existing) &&
      Option.isSome(existing.success) &&
      isActiveRun(existing.success.value) &&
      !options.restart
    ) {
      return failWithCode(
        2,
        `do-driver: a /do run is already active (task: '${State.stateGet("task", existing.success.value)}', steps: ${existing.success.value.steps.length}) — finish it or run init --restart to discard it`,
      );
    }
    const timestamp = yield* Effect.sync(nowIso);
    // --restart keeps unfinished worker jobs so a recovered run resumes the
    // same liveness ledger; a plain init discards them with everything else
    // from the prior run.
    const prior: Option.Option<State.State> = Result.isSuccess(existing)
      ? existing.success
      : Option.none();
    const carriedJobs =
      Option.isSome(prior) && options.restart
        ? State.unfinishedJobs(prior.value)
        : [];
    const base: State.State = {
      ...State.initState(timestamp),
      jobs: carriedJobs,
    };
    const vcsDetected = Vcs.vcsName(context.vcs) !== "unknown";
    const isDefaultEntry = options.from === "" || options.from === "default";
    // A prior base is inherited only when it names a ref. Absent, empty, or
    // non-string values (hand-corrupted state) stay unset deliberately: the
    // run proceeds and the missing-base diagnostic names the remedy rather
    // than failing init over state it can continue without.
    const priorBase = Option.flatMap(prior, (previous) =>
      Option.flatMap(State.stateGetJson("base", previous), (value) =>
        typeof value === "string"
          ? Option.fromUndefinedOr(Args.nonEmpty(value))
          : Option.none(),
      ),
    );
    const initialized = ((): Result.Result<State.State, string> => {
      const withNoVcs = State.setField("noVcs", options.noVcs, base);
      if (Result.isFailure(withNoVcs)) return withNoVcs;
      const withReview = State.setField(
        "review",
        options.review,
        withNoVcs.success,
      );
      if (Result.isFailure(withReview)) return withReview;
      const withMinimal = State.setField(
        "minimal",
        options.minimal,
        withReview.success,
      );
      if (Result.isFailure(withMinimal)) return withMinimal;
      const withVcs = !vcsDetected
        ? withMinimal
        : State.setField("vcs", Vcs.vcsName(context.vcs), withMinimal.success);
      if (Result.isFailure(withVcs)) return withVcs;
      const withForge = State.setField(
        "forge",
        Forge.forgeName(context.forge),
        withVcs.success,
      );
      if (Result.isFailure(withForge)) return withForge;
      const withCapabilities = putCapabilities(
        context.forge,
        withForge.success,
      );
      if (Result.isFailure(withCapabilities)) return withCapabilities;
      let withBase: Result.Result<State.State, string> = withCapabilities;
      if (!options.noVcs && vcsDetected && !isDefaultEntry) {
        if (
          Option.isSome(priorBase) &&
          priorBase.value !== State.noVcsBaseValue
        ) {
          withBase = State.setField(
            "base",
            priorBase.value,
            withCapabilities.success,
          );
          if (Result.isFailure(withBase)) return withBase;
        }
      }
      let withFrom: Result.Result<State.State, string> = withBase;
      if (options.from !== "") {
        withFrom = State.setField("from", options.from, withBase.success);
        if (Result.isFailure(withFrom)) return withFrom;
      }
      if (options.task === "") return withFrom;
      return State.setField("task", options.task, withFrom.success);
    })();
    if (Result.isFailure(initialized)) return failText(initialized.failure);
    const final = initialized.success;
    yield* State.writeState(context, final);
    const fromText = isDefaultEntry ? "default" : options.from;
    const carriedText =
      carriedJobs.length === 0
        ? ""
        : `carried unfinished job(s): ${State.jobIdList(carriedJobs)}\n`;
    return Outcome.withValue(
      State.encodeState(final),
      Outcome.withStdout(
        `init: review=${options.review} noVcs=${options.noVcs} minimal=${options.minimal} from=${fromText} vcs=${Vcs.vcsName(context.vcs)}\n${carriedText}`,
      ),
    );
  });
}

// `skip` is `step-start` + `step-end` under one lock, so its job guard must
// run against the state loaded BEFORE the first half writes: a refusal raised
// only inside `runStepEnd` would leave the `pendingStep` that `runStepStart`
// already persisted behind a failing skip, breaking the
// guard-must-not-mutate invariant on the composite operation. The reason
// requirement is enforced at parse time (`skip` demands a reason), so the
// `runStepEnd` half always receives one; `runDriverSkip` is the
// scheduler-level spelling (the step is NOT yet active) — a node that
// discovers mid-step it has nothing to do closes with `runStepEnd`
// `"skipped"` instead (#61).
export function runDriverSkip(
  context: WorkflowContext,
  step: string,
  reason: string,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return withLoadedState(context, (state) => {
    const blocker = unfinishedJobBlocker("step-end", step, state);
    if (blocker !== null) return Effect.succeed(failText(blocker));
    return Effect.gen(function* () {
      const started = yield* runStepStart(context, step);
      if (started.exit !== 0) return started;
      const ended = yield* runStepEnd(
        context,
        "skipped",
        "",
        Option.fromUndefinedOr(Args.nonEmpty(reason)),
      );
      return Outcome.withValue(ended.value, Outcome.append(started, ended));
    });
  });
}

/** Validate two canonical ISO timestamps and their ordering for a step. */
export function validInterval(
  startedAt: string,
  completedAt: string,
): Effect.Effect<Result.Result<void, string>> {
  const started = isoToEpoch(startedAt);
  const completed = isoToEpoch(completedAt);
  if (Result.isFailure(started)) {
    return Effect.succeed(Result.fail(`do-results: ${started.failure}`));
  }
  if (Result.isFailure(completed)) {
    return Effect.succeed(Result.fail(`do-results: ${completed.failure}`));
  }
  if (completed.success < started.success) {
    return Effect.succeed(
      Result.fail(
        `do-results: completedAt '${completedAt}' precedes startedAt '${startedAt}'`,
      ),
    );
  }
  return Effect.succeed(Result.succeed(undefined));
}

const booleanFields: string[] = [
  "review",
  "noVcs",
  "minimal",
  "hasEvidence",
  "supportsPrCreate",
  "supportsPrComment",
  "supportsIssueView",
  "supportsPrChecks",
  "requireRemote",
];

/** Decode a string field value according to the field's JSON/boolean shape. */
export function jsonValueFor(
  field: string,
  value: string,
): Result.Result<unknown, string> {
  if (field === "steps" || field === "pendingStep") {
    try {
      return Result.succeed(JSON.parse(value) as unknown);
    } catch (error) {
      return Result.fail(errorText(error));
    }
  }
  if (booleanFields.includes(field)) {
    if (value === "true") return Result.succeed(true);
    if (value === "false") return Result.succeed(false);
    return Result.fail(`do-results: field '${field}' must be true or false`);
  }
  return Result.succeed(value);
}

/** Record the detected forge's supported operations in workflow state. */
export function putCapabilities(
  forge: Forge.ForgeKind,
  state: State.State,
): Result.Result<State.State, string> {
  const withCreate = State.setField(
    "supportsPrCreate",
    Forge.supports(forge, "pr-create"),
    state,
  );
  if (Result.isFailure(withCreate)) return withCreate;
  const withComment = State.setField(
    "supportsPrComment",
    Forge.supports(forge, "pr-comment"),
    withCreate.success,
  );
  if (Result.isFailure(withComment)) return withComment;
  const withIssue = State.setField(
    "supportsIssueView",
    Forge.supports(forge, "issue-view"),
    withComment.success,
  );
  if (Result.isFailure(withIssue)) return withIssue;
  return State.setField(
    "supportsPrChecks",
    Forge.supports(forge, "pr-checks"),
    withIssue.success,
  );
}

/** Read the current workflow state, mapping missing or corrupt state to errors. */
export function loadState(
  context: WorkflowContext,
): Effect.Effect<Result.Result<State.State, string>, never, StateStore> {
  return Effect.gen(function* () {
    const result = yield* State.readState(context);
    if (Result.isFailure(result)) {
      return Result.fail(
        Context.stateCorruptError(
          "do-results",
          result.failure,
          "restore it or run do-results init --restart",
        ),
      );
    }
    if (Option.isNone(result.success)) {
      return Result.fail(
        "do-results: workflow state not found — run do-results init first",
      );
    }
    return Result.succeed(result.success.value);
  });
}

// The `"now"` sentinel resolves to the current driver time; any other value is
// an explicit timestamp passed through verbatim.
function resolveNow(value: string): Effect.Effect<string> {
  return value === "now" ? Effect.sync(nowIso) : Effect.succeed(value);
}

// Only the `"done"` step drives workflow terminal status; finishing any other
// step leaves the workflow lifecycle untouched.
function terminalize(
  name: string,
  status: string,
  state: State.State,
): State.State {
  if (name !== "done") return state;
  return State.finishWorkflow(
    status === "failed" ? "failed" : "completed",
    state,
  );
}

function isActiveRun(state: State.State): boolean {
  return state.active === "working" || state.active === "waiting";
}

function objectValue(fields: [string, unknown][]): unknown {
  return Object.fromEntries(fields);
}

function recordedStepValue(state: State.State): unknown {
  const recorded = state.steps[state.steps.length - 1];
  const step = recorded === undefined ? null : State.stepJson(recorded);
  return objectValue([
    ["step", step],
    ["steps", state.steps.length],
    ["pendingStep", Option.getOrNull(State.stateGetJson("pendingStep", state))],
  ]);
}
