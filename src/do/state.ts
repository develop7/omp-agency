// State: the workflow state document codec and its persistence seam.
// Known workflow fields are typed; every unknown field is retained as JSON in
// `extras` and emitted again on save. Each canonical worktree owns one external
// SQLite snapshot through StateStore; no state file is written to the checkout.
// Known fields are encoded in historical order, unknown fields sorted by key.

import { Data, Effect } from "effect";
import * as Match from "effect/Match";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import {
  ActiveStatus,
  JobOutcome,
  StepName,
  StepStatus,
  activeStatusCodec,
  jobOutcomeCodec,
  pendingStepNameCodec,
  stepNameCodec,
  stepStatusCodec,
  workflowNameCodec,
  workflowStatusCodec,
  wire,
  WorkflowName,
  WorkflowStatus,
} from "../vocabularies.js";
import type { StoreIdentity } from "./context.js";
import { isCanonicalIso, isoToEpoch } from "./iso.js";
import { errorText } from "./outcome.js";
import { StateStore } from "./state-store.js";
import * as Sys from "./sys.js";

/** A JSON value: the codec never inspects unknown fields beyond nesting. */
type Json = unknown;

// ── Documents ───────────────────────────────────────────────────────────────

/** A step that has begun but has not yet been recorded as complete. */
export type PendingStep = {
  name: StepName;
  startedAt: string;
};

/** A completed workflow step. `reason` is absent when none was recorded. */
export type Step = {
  name: StepName;
  status: StepStatus;
  verification: string;
  startedAt: string;
  completedAt: string;
  reason: Option.Option<string>;
};

/**
 * The terminal component of a job. `finishedAt` and `outcome` must appear
 * together and `verification` belongs only to finished jobs, so all three
 * live in one record. The persisted JSON contract stays flat — encode/decode
 * flatten and unflatten this component, and decode rejects any partial flat
 * spelling.
 */
export type FinishedJob = {
  finishedAt: string;
  outcome: JobOutcome;
  verification: Option.Option<string>;
};

/**
 * A worker-owned job. Only `job-start`/`job-end` write these fields, so
 * timestamps are always driver-computed and never caller-supplied. `finished`
 * present means the job is finished; verification is unrepresentable while
 * it is absent.
 */
export type Job = {
  id: string;
  name: string;
  step: StepName;
  startedAt: string;
  deadline: Option.Option<string>;
  finished: Option.Option<FinishedJob>;
};

/**
 * Workflow state. Fields written by other workflow layers live in `extras`.
 * Keeping them as JSON preserves unknown values exactly across a load/save.
 */
export type State = {
  workflow: WorkflowName;
  startedAt: string;
  active: ActiveStatus;
  status: WorkflowStatus;
  steps: Step[];
  pendingStep: Option.Option<PendingStep>;
  jobs: Job[];
  extras: Map<string, Json>;
};

/** At most 64 completed steps: recovery loops fit, the audit log cannot grow forever. */
export const maxPersistedSteps = 64;

function stepHistoryLimitError(condition: string): string {
  return `state: step history limit (${maxPersistedSteps}) ${condition}`;
}

function boundedStepValues(values: Json[]): Result.Result<Json[], string> {
  return values.length > maxPersistedSteps
    ? Result.fail(stepHistoryLimitError("exceeded"))
    : Result.succeed(values);
}

/** The jobs ledger is bounded so worker bookkeeping cannot grow without end. */
export const maxPersistedJobs = 32;

function jobLimitError(condition: string): string {
  return `state: job ledger limit (${maxPersistedJobs}) ${condition}`;
}

function boundedJobValues(values: Json[]): Result.Result<Json[], string> {
  return values.length > maxPersistedJobs
    ? Result.fail(jobLimitError("exceeded"))
    : Result.succeed(values);
}

type KnownKey = Exclude<keyof State, "extras">;
type KnownFieldReader = (state: State) => Option.Option<Json>;

// One ordered registry owns known-field membership, canonical encoding order,
// and field reads. Property order is the historical JSON order.
const knownFields = {
  workflow: (state: State) => Option.some(wire(state.workflow)),
  startedAt: (state: State) => Option.some(state.startedAt),
  active: (state: State) => Option.some(wire(state.active)),
  status: (state: State) => Option.some(wire(state.status)),
  steps: (state: State) => Option.some(state.steps.map(stepJson)),
  pendingStep: (state: State) => Option.map(state.pendingStep, pendingJson),
  // An empty jobs ledger stays absent, mirroring pendingStep.
  jobs: (state: State) =>
    state.jobs.length === 0
      ? Option.none()
      : Option.some(state.jobs.map(jobJson)),
} satisfies Record<KnownKey, KnownFieldReader>;

const knownFieldOrder = Object.keys(knownFields) as KnownKey[];

function isKnownKey(key: string): key is KnownKey {
  return Object.hasOwn(knownFields, key);
}

/**
 * Sentinel `base` for --no-vcs runs: non-empty so workflow gates pass, but
 * it names no ref and must never be carried into a VCS-backed run.
 */
export const noVcsBaseValue = "no-vcs";

/** The pristine idle state used as the base for every new workflow. */
export const emptyState: State = {
  workflow: WorkflowName.do(),
  startedAt: "",
  active: ActiveStatus.idle(),
  status: WorkflowStatus.idle(),
  steps: [],
  pendingStep: Option.none(),
  jobs: [],
  extras: new Map(),
};

/** Start a fresh running workflow with the given ISO timestamp. */
export function initState(startedAt: string): State {
  return {
    ...emptyState,
    startedAt,
    active: ActiveStatus.working(),
    status: WorkflowStatus.running(),
    steps: [],
    jobs: [],
    extras: new Map(),
  };
}

// ── JSON primitives ─────────────────────────────────────────────────────────

function asObject(value: Json): Option.Option<Record<string, Json>> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? Option.some(value as Record<string, Json>)
    : Option.none();
}

function asArray(value: Json): Option.Option<Json[]> {
  return Array.isArray(value) ? Option.some(value) : Option.none();
}

function asString(value: Json): Option.Option<string> {
  return typeof value === "string" ? Option.some(value) : Option.none();
}

/**
 * Decode one optional JSON string once; required/default projections reuse
 * this primitive so missing and malformed fields cannot diverge.
 */
function stringValue(
  key: string,
  object: Record<string, Json>,
): Result.Result<Option.Option<string>, string> {
  if (!(key in object)) return Result.succeed(Option.none());
  const text = asString(object[key]);
  return Option.isNone(text)
    ? Result.fail(`state: field '${key}' must be a string`)
    : Result.succeed(text);
}

function requiredString(
  key: string,
  object: Record<string, Json>,
): Result.Result<string, string> {
  const value = stringValue(key, object);
  if (Result.isFailure(value)) return Result.fail(value.failure);
  return Option.isNone(value.success)
    ? Result.fail(`state: field '${key}' must be a string`)
    : Result.succeed(value.success.value);
}

function optionalString(
  key: string,
  fallback: string,
  object: Record<string, Json>,
): Result.Result<string, string> {
  const value = stringValue(key, object);
  if (Result.isFailure(value)) return Result.fail(value.failure);
  return Result.succeed(Option.getOrElse(value.success, () => fallback));
}

function firstDuplicate(values: string[]): Option.Option<string> {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) return Option.some(value);
    seen.add(value);
  }
  return Option.none();
}

// ── Invariants ──────────────────────────────────────────────────────────────

/**
 * The shared step-state invariant: a skipped step must carry a reason, so the
 * summary never renders "unspecified" (#61). Enforced here — at the state
 * boundary — so EVERY write path (step-end, the corrective `step` record, and
 * the typed `set steps` setter) shares one check.
 */
/** Extract a tagged value's wire spelling without trusting its shape. */
function tagOf(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null || !("_tag" in value))
    return undefined;
  return typeof value._tag === "string" ? value._tag : undefined;
}

export function validStep(step: Step): Result.Result<Step, string> {
  const nameTag = tagOf(step.name);
  const name =
    nameTag === undefined
      ? Result.fail(`state: unknown step '${String(step.name)}'`)
      : stepNameCodec.valid(nameTag);
  if (Result.isFailure(name)) return Result.fail(name.failure);
  const statusTag = tagOf(step.status);
  const status =
    statusTag === undefined
      ? Result.fail(`state: invalid step status '${String(step.status)}'`)
      : stepStatusCodec.valid(statusTag);
  if (Result.isFailure(status)) return Result.fail(status.failure);
  return StepStatus.$is("skipped")(status.success) && Option.isNone(step.reason)
    ? Result.fail(
        `state: step '${name.success._tag}' is skipped but has no reason — record why it did not run`,
      )
    : Result.succeed(step);
}

function parseStep(value: Json): Result.Result<Step, string> {
  const object = asObject(value);
  if (Option.isNone(object))
    return Result.fail("state: each step must be an object");
  const fields = object.value;
  const name = requiredString("name", fields);
  if (Result.isFailure(name)) return Result.fail(name.failure);
  const named = stepNameCodec.valid(name.success);
  if (Result.isFailure(named)) return Result.fail(named.failure);
  const statusText = requiredString("status", fields);
  if (Result.isFailure(statusText)) return Result.fail(statusText.failure);
  const status = stepStatusCodec.valid(statusText.success);
  if (Result.isFailure(status)) return Result.fail(status.failure);
  const verification = requiredString("verification", fields);
  if (Result.isFailure(verification)) return Result.fail(verification.failure);
  const startedAt = requiredString("startedAt", fields);
  if (Result.isFailure(startedAt)) return Result.fail(startedAt.failure);
  const completedAt = requiredString("completedAt", fields);
  if (Result.isFailure(completedAt)) return Result.fail(completedAt.failure);
  const reason = stringValue("reason", fields);
  if (Result.isFailure(reason)) return Result.fail(reason.failure);
  return validStep({
    name: named.success,
    status: status.success,
    verification: verification.success,
    startedAt: startedAt.success,
    completedAt: completedAt.success,
    reason: reason.success,
  });
}

function parsePending(value: Json): Result.Result<PendingStep, string> {
  const object = asObject(value);
  if (Option.isNone(object))
    return Result.fail("state: pendingStep must be an object");
  const fields = object.value;
  const name = requiredString("name", fields);
  if (Result.isFailure(name)) return Result.fail(name.failure);
  const parsedName = pendingStepNameCodec.valid(name.success);
  if (Result.isFailure(parsedName)) return Result.fail(parsedName.failure);
  const startedAt = requiredString("startedAt", fields);
  if (Result.isFailure(startedAt)) return Result.fail(startedAt.failure);
  return Result.succeed({
    name: parsedName.success,
    startedAt: startedAt.success,
  });
}

function parseJob(value: Json): Result.Result<Job, string> {
  const object = asObject(value);
  if (Option.isNone(object))
    return Result.fail("state: each job must be an object");
  const fields = object.value;
  const id = requiredString("id", fields);
  if (Result.isFailure(id)) return Result.fail(id.failure);
  const name = requiredString("name", fields);
  if (Result.isFailure(name)) return Result.fail(name.failure);
  const step = requiredString("step", fields);
  if (Result.isFailure(step)) return Result.fail(step.failure);
  const startedAt = requiredString("startedAt", fields);
  if (Result.isFailure(startedAt)) return Result.fail(startedAt.failure);
  const deadline = stringValue("deadline", fields);
  if (Result.isFailure(deadline)) return Result.fail(deadline.failure);
  const finishedAt = stringValue("finishedAt", fields);
  if (Result.isFailure(finishedAt)) return Result.fail(finishedAt.failure);
  const outcomeValue = stringValue("outcome", fields);
  if (Result.isFailure(outcomeValue)) return Result.fail(outcomeValue.failure);
  const verification = stringValue("verification", fields);
  if (Result.isFailure(verification)) return Result.fail(verification.failure);

  let finished: Option.Option<FinishedJob>;
  if (
    Option.isNone(finishedAt.success) &&
    Option.isNone(outcomeValue.success) &&
    Option.isNone(verification.success)
  ) {
    finished = Option.none();
  } else if (
    Option.isNone(finishedAt.success) &&
    Option.isNone(outcomeValue.success) &&
    Option.isSome(verification.success)
  ) {
    return Result.fail(
      `state: job '${id.success}' verification requires a finished job`,
    );
  } else if (
    Option.isSome(finishedAt.success) &&
    Option.isSome(outcomeValue.success)
  ) {
    const outcome = jobOutcomeCodec.valid(outcomeValue.success.value);
    if (Result.isFailure(outcome)) return Result.fail(outcome.failure);
    finished = Option.some({
      finishedAt: finishedAt.success.value,
      outcome: outcome.success,
      verification: verification.success,
    });
  } else {
    return Result.fail(
      `state: job '${id.success}' must record finishedAt and outcome together`,
    );
  }

  // Field checks run in validJob's exact order over the raw decoded strings,
  // so a malformed job reports the same first error without fabricating a
  // typed StepName before it is validated.
  const named = validateJobFields({
    id: id.success,
    name: name.success,
    step: Result.succeed(step.success),
    startedAt: startedAt.success,
    finishedAt: Option.map(finished, (record) => record.finishedAt),
  });
  if (Result.isFailure(named)) return Result.fail(named.failure);

  return Result.succeed({
    id: id.success,
    name: name.success,
    step: named.success,
    startedAt: startedAt.success,
    deadline: deadline.success,
    finished,
  });
}

type JobFields = {
  readonly id: string;
  readonly name: string;
  /** Wire spelling to validate, or the malformed-value failure for it. */
  readonly step: Result.Result<string, string>;
  readonly startedAt: string;
  readonly finishedAt: Option.Option<string>;
};

/**
 * The shared job field contract, enforced in one order by both `parseJob`
 * (over raw decoded strings) and `validJob` (over typed job fields): id
 * non-empty, name non-empty, step known, startedAt canonical, finishedAt
 * canonical and not before startedAt.
 */
function validateJobFields(fields: JobFields): Result.Result<StepName, string> {
  if (fields.id === "") return Result.fail("state: job id must be non-empty");
  if (fields.name === "")
    return Result.fail("state: job name must be non-empty");
  if (Result.isFailure(fields.step)) return Result.fail(fields.step.failure);
  const named = stepNameCodec.valid(fields.step.success);
  if (Result.isFailure(named)) return Result.fail(named.failure);
  if (!isCanonicalIso(fields.startedAt))
    return Result.fail(`state: invalid timestamp '${fields.startedAt}'`);
  if (Option.isSome(fields.finishedAt)) {
    const finishedAt = fields.finishedAt.value;
    if (!isCanonicalIso(finishedAt))
      return Result.fail(`state: invalid timestamp '${finishedAt}'`);
    if (finishedAt < fields.startedAt)
      return Result.fail(
        `state: job '${fields.id}' finishedAt '${finishedAt}' precedes startedAt '${fields.startedAt}'`,
      );
  }
  return Result.succeed(named.success);
}

/**
 * Structural invariants shared by parse and append. Every job's start must be
 * a canonical UTC string: later comparisons (resolveJob's clamp included)
 * order timestamps lexicographically, which is only chronological in the
 * fixed-width canonical format. Finished jobs additionally obey the interval
 * rule: the finish cannot precede the start and must itself be canonical.
 * Unfinished jobs carry no interval.
 */
export function validJob(job: Job): Result.Result<void, string> {
  const stepTag = tagOf(job.step);
  const step =
    stepTag === undefined
      ? Result.fail(`state: unknown step '${String(job.step)}'`)
      : Result.succeed(stepTag);
  const valid = validateJobFields({
    id: job.id,
    name: job.name,
    step,
    startedAt: job.startedAt,
    finishedAt: Option.map(job.finished, (record) => record.finishedAt),
  });
  return Result.isFailure(valid)
    ? Result.fail(valid.failure)
    : Result.succeed(undefined);
}

/**
 * The contract only constrains id uniqueness among unfinished jobs, so a
 * finished job's id may be reused by a later run.
 */
function validateUnfinishedIds(jobs: Job[]): Result.Result<void, string> {
  const duplicate = firstDuplicate(
    jobs.filter((job) => !jobFinished(job)).map((job) => job.id),
  );
  return Option.isNone(duplicate)
    ? Result.succeed(undefined)
    : Result.fail(`state: duplicate unfinished job id '${duplicate.value}'`);
}

// ── Codec ───────────────────────────────────────────────────────────────────

/** Decode and validate a persisted state document, preserving extras. */
export function parseState(source: string): Result.Result<State, string> {
  let json: Json;
  try {
    json = JSON.parse(source) as Json;
  } catch (error) {
    return Result.fail(error instanceof Error ? error.message : String(error));
  }
  const object = asObject(json);
  if (Option.isNone(object))
    return Result.fail("state: top-level value must be an object");
  const fields = object.value;

  const workflowText = optionalString("workflow", "do", fields);
  if (Result.isFailure(workflowText)) return Result.fail(workflowText.failure);
  const workflow = workflowNameCodec.valid(workflowText.success);
  if (Result.isFailure(workflow)) return Result.fail(workflow.failure);
  const startedAt = optionalString("startedAt", "", fields);
  if (Result.isFailure(startedAt)) return Result.fail(startedAt.failure);
  const activeText = optionalString("active", "idle", fields);
  if (Result.isFailure(activeText)) return Result.fail(activeText.failure);
  const active = activeStatusCodec.valid(activeText.success);
  if (Result.isFailure(active)) return Result.fail(active.failure);
  const statusText = optionalString("status", "idle", fields);
  if (Result.isFailure(statusText)) return Result.fail(statusText.failure);
  const status = workflowStatusCodec.valid(statusText.success);
  if (Result.isFailure(status)) return Result.fail(status.failure);

  let steps: Step[] = [];
  if ("steps" in fields) {
    const values = asArray(fields["steps"]);
    if (Option.isNone(values))
      return Result.fail("state: field 'steps' must be an array");
    const bounded = boundedStepValues(values.value);
    if (Result.isFailure(bounded)) return Result.fail(bounded.failure);
    const parsed = Result.all(bounded.success.map(parseStep));
    if (Result.isFailure(parsed)) return Result.fail(parsed.failure);
    steps = parsed.success;
  }

  let pendingStep: Option.Option<PendingStep> = Option.none();
  if ("pendingStep" in fields && fields["pendingStep"] !== null) {
    const parsed = parsePending(fields["pendingStep"]);
    if (Result.isFailure(parsed)) return Result.fail(parsed.failure);
    pendingStep = Option.some(parsed.success);
  }

  let jobs: Job[] = [];
  if ("jobs" in fields) {
    const values = asArray(fields["jobs"]);
    if (Option.isNone(values))
      return Result.fail("state: field 'jobs' must be an array");
    const bounded = boundedJobValues(values.value);
    if (Result.isFailure(bounded)) return Result.fail(bounded.failure);
    const parsed = Result.all(bounded.success.map(parseJob));
    if (Result.isFailure(parsed)) return Result.fail(parsed.failure);
    const unique = validateUnfinishedIds(parsed.success);
    if (Result.isFailure(unique)) return Result.fail(unique.failure);
    jobs = parsed.success;
  }

  const extras = new Map<string, Json>();
  for (const key of Object.keys(fields)) {
    if (!isKnownKey(key)) extras.set(key, fields[key]);
  }

  return Result.succeed({
    workflow: workflow.success,
    startedAt: startedAt.success,
    active: active.success,
    status: status.success,
    steps,
    pendingStep,
    jobs,
    extras,
  });
}

/** Canonical step result, including verification and any failure/skip reason. */
export function stepJson(step: Step): Json {
  const base: Record<string, Json> = {
    name: wire(step.name),
    status: wire(step.status),
    verification: step.verification,
    startedAt: step.startedAt,
    completedAt: step.completedAt,
  };
  if (Option.isSome(step.reason)) base["reason"] = step.reason.value;
  return base;
}

function pendingJson(pending: PendingStep): Json {
  return { name: wire(pending.name), startedAt: pending.startedAt };
}

/** Canonical job result, including its completion evidence when present. */
export function jobJson(job: Job): Json {
  const base: Record<string, Json> = {
    id: job.id,
    name: job.name,
    step: wire(job.step),
    startedAt: job.startedAt,
  };
  if (Option.isSome(job.deadline)) base["deadline"] = job.deadline.value;
  if (Option.isSome(job.finished)) {
    const finished = job.finished.value;
    base["finishedAt"] = finished.finishedAt;
    base["outcome"] = wire(finished.outcome);
    if (Option.isSome(finished.verification))
      base["verification"] = finished.verification.value;
  }
  return base;
}

/** Encode known fields in the historical order and unknown fields sorted by key. */
export function encodeState(state: State): Json {
  const encoded: Record<string, Json> = {};
  for (const key of knownFieldOrder) {
    const value = knownFields[key](state);
    if (Option.isSome(value)) encoded[key] = value.value;
  }
  for (const key of [...state.extras.keys()].sort()) {
    // defineProperty keeps an extra named "__proto__" an own data property
    // instead of invoking Object.prototype's prototype setter.
    Object.defineProperty(encoded, key, {
      value: state.extras.get(key),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return encoded;
}

/** Serialize the canonical state value for the persisted store. */
export function stringifyState(state: State): string {
  return JSON.stringify(encodeState(state));
}

/**
 * Project one field as JSON. `None` means absent (an empty job ledger
 * included); a present JSON null stays a `Some` value.
 */
export function stateGetJson(key: string, state: State): Option.Option<Json> {
  return isKnownKey(key)
    ? knownFields[key](state)
    : Option.fromUndefinedOr(state.extras.get(key));
}

/** The shell helper's string projection: absent/non-string fields are empty. */
export function stateGet(key: string, state: State): string {
  const value = stateGetJson(key, state);
  return Option.isSome(value) && typeof value.value === "string"
    ? value.value
    : "";
}

/**
 * Gate for completion claims made through `set`: `status` `completed` and
 * `active` `idle` declare the run over while worker jobs may still be live,
 * bypassing every job gate. They are refused until the ledger is empty;
 * honest abort (`failed`) and in-flight transitions stay open.
 */
export function completionClaim(
  key: string,
  value: string,
  state: State,
): Result.Result<void, string> {
  const blocking = unfinishedJobs(state);
  return blocking.length === 0
    ? Result.succeed(undefined)
    : Result.fail(
        `state: unfinished job(s) block set ${key}=${value}: ${jobIdList(blocking)} — resolve with job-end first`,
      );
}

/** Set a CLI field while preserving the State invariants. Reserved structured
 * fields are decoded and never fall through to extras. */
export function setField(
  key: string,
  value: Json,
  state: State,
): Result.Result<State, string> {
  const stringField = (): Result.Result<string, string> => {
    const text = asString(value);
    return Option.isNone(text)
      ? Result.fail(`state: field '${key}' must be a string`)
      : Result.succeed(text.value);
  };
  switch (key) {
    case "workflow": {
      const text = stringField();
      if (Result.isFailure(text)) return Result.fail(text.failure);
      const workflow = workflowNameCodec.valid(text.success);
      if (Result.isFailure(workflow)) return Result.fail(workflow.failure);
      return Result.succeed({ ...state, workflow: workflow.success });
    }
    case "startedAt": {
      const text = stringField();
      if (Result.isFailure(text)) return Result.fail(text.failure);
      return Result.succeed({ ...state, startedAt: text.success });
    }
    case "active": {
      const text = stringField();
      if (Result.isFailure(text)) return Result.fail(text.failure);
      const active = activeStatusCodec.valid(text.success);
      if (Result.isFailure(active)) return Result.fail(active.failure);
      if (ActiveStatus.$is("idle")(active.success)) {
        const claim = completionClaim(key, text.success, state);
        if (Result.isFailure(claim)) return Result.fail(claim.failure);
      }
      return Result.succeed({ ...state, active: active.success });
    }
    case "status": {
      const text = stringField();
      if (Result.isFailure(text)) return Result.fail(text.failure);
      const status = workflowStatusCodec.valid(text.success);
      if (Result.isFailure(status)) return Result.fail(status.failure);
      if (WorkflowStatus.$is("completed")(status.success)) {
        const claim = completionClaim(key, text.success, state);
        if (Result.isFailure(claim)) return Result.fail(claim.failure);
      }
      return Result.succeed({ ...state, status: status.success });
    }
    case "steps": {
      const values = asArray(value);
      if (Option.isNone(values))
        return Result.fail("state: field 'steps' must be an array");
      const bounded = boundedStepValues(values.value);
      if (Result.isFailure(bounded)) return Result.fail(bounded.failure);
      const steps = Result.all(bounded.success.map(parseStep));
      if (Result.isFailure(steps)) return Result.fail(steps.failure);
      return Result.succeed({ ...state, steps: steps.success });
    }
    case "pendingStep": {
      if (value === null)
        return Result.succeed({ ...state, pendingStep: Option.none() });
      const pending = parsePending(value);
      if (Result.isFailure(pending)) return Result.fail(pending.failure);
      return Result.succeed({
        ...state,
        pendingStep: Option.some(pending.success),
      });
    }
    case "jobs":
      return Result.fail(
        "state: field 'jobs' is read-only — use job-start and job-end",
      );
    default: {
      const extras = new Map(state.extras);
      extras.set(key, value);
      return Result.succeed({ ...state, extras });
    }
  }
}

// ── Job ledger predicates and mutations ─────────────────────────────────────

/** Whether the job carries its finish component — the one "is it done" question. */
export function jobFinished(job: Job): boolean {
  return Option.isSome(job.finished);
}

/**
 * The open jobs in ledger order. Every gate that must not yield with
 * incomplete worker work filters through this one definition.
 */
export function unfinishedJobs(state: State): Job[] {
  return state.jobs.filter((job) => !jobFinished(job));
}

/**
 * Whether `job` is the unfinished job carrying `jobId` — the one spelling of
 * "unfinished job with this id".
 */
export function unfinishedJobWithId(jobId: string, job: Job): boolean {
  return !jobFinished(job) && job.id === jobId;
}

/** Quoted, comma-joined ids of `jobs`, for the shared blocker messages. */
export function jobIdList(jobs: Job[]): string {
  return jobs.map((job) => `'${job.id}'`).join(", ");
}

/** Append a validated step while respecting the persisted step bound. */
export function appendStep(
  step: Step,
  state: State,
): Result.Result<State, string> {
  const valid = validStep(step);
  if (Result.isFailure(valid)) return Result.fail(valid.failure);
  return state.steps.length >= maxPersistedSteps
    ? Result.fail(stepHistoryLimitError("reached"))
    : Result.succeed({ ...state, steps: [...state.steps, step] });
}

/** Decoded deadline: absent, unparsable with its raw text, or a parsed epoch. */
type Deadline = Data.TaggedEnum<{
  none: {};
  unparsable: { readonly raw: string };
  epoch: { readonly epoch: number };
}>;
const Deadline = Data.taggedEnum<Deadline>();

/** Decode the stored deadline once for stall evaluation and diagnostics. */
function parseDeadline(job: Job): Deadline {
  if (Option.isNone(job.deadline)) return Deadline.none();
  const raw = job.deadline.value;
  const epoch = isoToEpoch(raw);
  return Result.isFailure(epoch)
    ? Deadline.unparsable({ raw })
    : Deadline.epoch({ epoch: epoch.success });
}

/** Stall and unparsable-deadline facts derived from one deadline decode. */
export type DeadlineStatus = Data.TaggedEnum<{
  None: {};
  Unparsable: { readonly raw: string };
  Ok: {};
  Stalled: {};
}>;
/** Constructor bundle for {@link DeadlineStatus} tagged values. */
export const DeadlineStatus = Data.taggedEnum<DeadlineStatus>();

/** Decode a job's deadline once for stall evaluation and diagnostics. */
export function deadlineStatus(nowEpoch: number, job: Job): DeadlineStatus {
  return Match.valueTags(parseDeadline(job), {
    none: () => DeadlineStatus.None(),
    unparsable: (value) => DeadlineStatus.Unparsable({ raw: value.raw }),
    epoch: (value) =>
      value.epoch < nowEpoch ? DeadlineStatus.Stalled() : DeadlineStatus.Ok(),
  });
}

/**
 * Append a new unfinished job under the ledger's bounds and id rules. A ledger
 * at capacity first yields its OLDEST finished entries: closed history makes
 * room for new work. Unfinished jobs are live worker work and are never
 * dropped; only a ledger whose `maxPersistedJobs` entries are all unfinished
 * refuses.
 */
export function appendJob(
  job: Job,
  state: State,
): Result.Result<State, string> {
  const valid = validJob(job);
  if (Result.isFailure(valid)) return Result.fail(valid.failure);
  if (state.jobs.some((existing) => unfinishedJobWithId(job.id, existing)))
    return Result.fail(`state: job '${job.id}' already running`);
  if (state.jobs.length < maxPersistedJobs)
    return Result.succeed({ ...state, jobs: [...state.jobs, job] });
  const room = makeJobRoom(state.jobs);
  return room.length >= maxPersistedJobs
    ? Result.fail(jobLimitError("reached"))
    : Result.succeed({ ...state, jobs: [...room, job] });
}

/**
 * The ledger with its oldest finished entries dropped until it fits below
 * `maxPersistedJobs` — room for exactly one append. An entry array that is all
 * unfinished comes back unchanged so the caller can report `reached`.
 */
function makeJobRoom(jobs: Job[]): Job[] {
  let current = jobs;
  while (current.length >= maxPersistedJobs) {
    const index = current.findIndex(jobFinished);
    if (index < 0) return current;
    current = [...current.slice(0, index), ...current.slice(index + 1)];
  }
  return current;
}

/**
 * Whether a driver-computed finish lands before the job's canonical start —
 * the clamp condition. Canonical UTC strings compare chronologically as text,
 * so this lexicographic test is exact. `resolveJob` clamps such a finish up to
 * `startedAt` and `runJobEnd` announces the clamp from this same rule.
 */
export function finishNeedsClamp(job: Job, completedAt: string): boolean {
  return completedAt < job.startedAt;
}

/**
 * Resolve the unfinished job with this id, recording the driver-computed
 * finish timestamp alongside its outcome. Every outcome but `completed` must
 * carry a recorded reason, so the ledger can explain why the worker stopped.
 * A finish before the start (clock rollback) is clamped up to `startedAt`
 * instead of refused: refusing wedged the protocol, while the clamped record
 * still passes every later load.
 */
export function resolveJob(
  jobId: string,
  outcome: JobOutcome,
  verification: Option.Option<string>,
  completedAt: string,
  state: State,
): Result.Result<State, string> {
  const index = state.jobs.findIndex((job) => unfinishedJobWithId(jobId, job));
  if (index < 0) return Result.fail(`state: no unfinished job '${jobId}'`);
  if (
    !JobOutcome.$is("completed")(outcome) &&
    (Option.isNone(verification) || verification.value === "")
  )
    return Result.fail(
      `state: job '${jobId}' outcome '${wire(outcome)}' requires a recorded reason (verification)`,
    );
  const job = state.jobs[index];
  if (job === undefined)
    return Result.fail(`state: no unfinished job '${jobId}'`);
  const finishedAt = finishNeedsClamp(job, completedAt)
    ? job.startedAt
    : completedAt;
  const jobs = [...state.jobs];
  jobs[index] = {
    ...job,
    finished: Option.some({ finishedAt, outcome, verification }),
  };
  return Result.succeed({ ...state, jobs });
}

/** Record the step awaiting completion. */
export function startPending(pending: PendingStep, state: State): State {
  return { ...state, pendingStep: Option.some(pending) };
}

/** Clear the pending step after completion. */
export function finishPending(state: State): State {
  return { ...state, pendingStep: Option.none() };
}

/** Mark a terminal lifecycle result and clear active-work signaling. */
export function finishWorkflow(status: WorkflowStatus, state: State): State {
  return { ...state, active: ActiveStatus.idle(), status };
}

// ── Persistence seam ────────────────────────────────────────────────────────

type Workspace = { stateDir: string; stateRoot: Option.Option<string> };
type Stored = { store: StoreIdentity };

/** Resolve the external database path and canonical worktree identity once. */
export const resolveStore = Effect.fn("State.resolveStore")(function* (
  workspace: Workspace,
): Effect.fn.Return<StoreIdentity, never, StateStore> {
  const store = yield* StateStore;
  return store.resolve(
    Option.getOrNull(workspace.stateRoot),
    workspace.stateDir,
  );
});

/** Read the one current snapshot without creating a database or schema. */
export const readState = Effect.fn("State.readState")(function* (
  ctx: Stored,
): Effect.fn.Return<
  Result.Result<Option.Option<State>, string>,
  never,
  StateStore
> {
  const store = yield* StateStore;
  return yield* Effect.sync((): Result.Result<Option.Option<State>, string> => {
    try {
      const source = store.read(ctx.store);
      if (source === null) return Result.succeed(Option.none());
      const parsed = parseState(source);
      return Result.isFailure(parsed)
        ? Result.fail(
            `state: cannot parse ${ctx.store.dbPath}: ${parsed.failure}`,
          )
        : Result.succeed(Option.some(parsed.success));
    } catch (error) {
      return Result.fail(errorText(error));
    }
  });
});

/**
 * Run `action` inside one SQLite immediate transaction. Reads and writes in
 * `action` reuse its connection. A thrown action rolls back; an ordinary
 * result, including a failure Result, commits.
 */
export const withStateTransaction = Effect.fn("State.withStateTransaction")(
  function* <A>(
    ctx: Stored,
    action: Effect.Effect<A, never, StateStore>,
  ): Effect.fn.Return<Result.Result<A, string>, never, StateStore> {
    const store = yield* StateStore;
    return yield* Effect.sync((): Result.Result<A, string> => {
      try {
        return Result.succeed(
          store.withTransaction(ctx.store, (tx) =>
            Effect.runSync(Effect.provideService(action, StateStore, tx)),
          ),
        );
      } catch (error) {
        return Result.fail(errorText(error));
      }
    });
  },
);

/** Persist the state snapshot through the state store seam. */
export const writeState = Effect.fn("State.writeState")(function* (
  ctx: Stored,
  state: State,
): Effect.fn.Return<void, never, StateStore> {
  const store = yield* StateStore;
  yield* Effect.sync(() => {
    store.write(ctx.store, stringifyState(state));
  });
});

/** Return the external database path for diagnostics and migration output. */
export function storePath(ctx: Stored): string {
  return ctx.store.dbPath;
}

/** Legacy JSON remains a read-only migration input, never a second authority. */
export function legacyStatePath(workspace: string): string {
  return `${workspace}/.do-results.json`;
}

/**
 * Read the legacy working-tree document only for explicit migration. A
 * missing file (Sys.isEnoent) means absent; other read and parse failures
 * remain visible.
 */
export const readLegacyState = Effect.fn("State.readLegacyState")(function* (
  workspace: string,
): Effect.fn.Return<Result.Result<Option.Option<State>, string>> {
  const path = legacyStatePath(workspace);
  // Defects from the read capability or parse must not escape the migration path.
  return yield* Effect.catchDefect(
    Effect.match(Sys.readUtf8(path), {
      onSuccess: (source): Result.Result<Option.Option<State>, string> => {
        const parsed = parseState(source);
        return Result.isFailure(parsed)
          ? Result.fail(`state: cannot parse ${path}: ${parsed.failure}`)
          : Result.succeed(Option.some(parsed.success));
      },
      onFailure: (error): Result.Result<Option.Option<State>, string> =>
        Sys.isEnoent(error)
          ? Result.succeed(Option.none())
          : Result.fail(errorText(error)),
    }),
    (defect) => Effect.succeed(Result.fail(errorText(defect))),
  );
});
