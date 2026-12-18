// Done summary: timing facts and markdown/FACTS rendering (ported from
// Agency.Scripts.Do.DoneSummary).

import { Effect } from "effect";
import * as Match from "effect/Match";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import { StepName, StepStatus, wire } from "../vocabularies.js";
import * as Args from "./args.js";
import type { WorkflowContext } from "./context.js";
import { isoToEpoch, nowIso } from "./iso.js";
import * as Outcome from "./outcome.js";
import { failText } from "./outcome.js";
import * as Results from "./results.js";
import * as State from "./state.js";
import type { StateStore } from "./state-store.js";

/** One timed workflow step row in a done summary. */
export type DoneRow = {
  step: State.Step;
  seconds: number;
};

// Computed done facts, independent from either output representation.
export type DoneSummary = {
  rows: DoneRow[];
  pending: Option.Option<{ name: StepName; seconds: number }>;
  totalSeconds: number;
  slowest: Option.Option<{ name: StepName; seconds: number }>;
  dominant: StepName[];
  skipped: { name: StepName; reason: Option.Option<string> }[];
  failed: StepName[];
  jobs: State.Job[];
};

/** Compute and render the done summary for the current workflow state. */
export function run(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const loaded = yield* Results.loadState(context);
    if (Result.isFailure(loaded)) {
      const error = loaded.failure;
      return failText(
        Args.startsWith("do-results: ", error)
          ? `done: ${error.slice(12)}`
          : error,
      );
    }
    const state = loaded.success;
    const jobs = State.unfinishedJobs(state);
    if (jobs.length === 0) {
      const summary = yield* compute(state);
      if (Result.isFailure(summary)) {
        return failText(`done: ${summary.failure}`);
      }
      const value = summary.success;
      return Outcome.withValue(
        summaryValue(state, value),
        Outcome.withStdout(renderMarkdown(value) + renderFacts(value)),
      );
    }
    const now = yield* Effect.sync(nowIso);
    const current = isoToEpoch(now);
    if (Result.isFailure(current)) {
      return failText(`done: invalid current time: ${current.failure}`);
    }
    const described = jobs.map((job) =>
      describeUnfinished(current.success, job),
    );
    return failText(
      `done: unfinished job(s): ${described.join(", ")} — resolve with job-end before summary (non-completed outcomes require a verification reason)`,
    );
  });
}

// An unfinished job blocks summary; jobs past their deadline are additionally
// reported as stalled so liveness failures stay visible, and an unparsable
// deadline is marked instead of silently counting as unstalled.
function describeUnfinished(nowEpoch: number, job: State.Job): string {
  // A job without a deadline can never stall, so say so instead of letting
  // it pass as a merely unfinished, implicitly timed job.
  const detail = Match.valueTags(State.deadlineStatus(nowEpoch, job), {
    Stalled: () =>
      ` (stalled past deadline ${Option.getOrElse(job.deadline, () => "")})`,
    Unparsable: (value) => ` (deadline unparsable "${value.raw}")`,
    Ok: () => "",
    None: () => " (no deadline — unbounded)",
  });
  return `'${job.id}'${detail}`;
}

// Compute all duration and status facts, failing on malformed timestamps.
export function compute(
  state: State.State,
): Effect.Effect<Result.Result<DoneSummary, string>> {
  return Effect.gen(function* () {
    const now = yield* Effect.sync(nowIso);
    const firstStep = state.steps[0];
    const firstStarted =
      firstStep !== undefined
        ? firstStep.startedAt
        : Option.isSome(state.pendingStep)
          ? state.pendingStep.value.startedAt
          : state.startedAt;
    const lastStep = state.steps[state.steps.length - 1];
    const lastCompleted = Option.isSome(state.pendingStep)
      ? now
      : lastStep !== undefined
        ? lastStep.completedAt
        : state.startedAt;
    const totalStart = isoToEpoch(firstStarted);
    const totalEnd = isoToEpoch(lastCompleted);
    const timed = state.steps.map(timedStep);
    if (Result.isFailure(totalStart)) {
      return Result.fail(totalStart.failure);
    }
    if (Result.isFailure(totalEnd)) return Result.fail(totalEnd.failure);
    const rows: DoneRow[] = [];
    for (const item of timed) {
      if (Result.isFailure(item)) return Result.fail(item.failure);
      rows.push(item.success);
    }
    let pending: Option.Option<{ name: StepName; seconds: number }> =
      Option.none();
    if (Option.isSome(state.pendingStep)) {
      const timedPendingResult = timedPending(now, state.pendingStep.value);
      if (Result.isFailure(timedPendingResult)) {
        return Result.fail(timedPendingResult.failure);
      }
      pending = Option.some(timedPendingResult.success);
    }
    const totalDuration = Math.max(0, totalEnd.success - totalStart.success);
    const nonSkipped = rows.filter(
      (item) => !StepStatus.$is("skipped")(item.step.status),
    );
    const durations = nonSkipped.map((item) => ({
      step: item.step,
      seconds: item.seconds,
    }));
    const slowest = slowestStep(durations);
    const dominant = durations
      .map((item) => dominantName(totalDuration, item))
      .filter(Option.isSome)
      .map((name) => name.value);
    const skipped = rows
      .filter((item) => StepStatus.$is("skipped")(item.step.status))
      .map((item) => ({
        name: item.step.name,
        reason: item.step.reason,
      }));
    const failed = rows
      .filter((item) => StepStatus.$is("failed")(item.step.status))
      .map((item) => item.step.name);
    return Result.succeed({
      rows,
      pending,
      totalSeconds: totalDuration,
      slowest,
      dominant,
      skipped,
      failed,
      jobs: state.jobs,
    });
  });
}

// Render the human-facing markdown table and slowest-step line.
export function renderMarkdown(summary: DoneSummary): string {
  const completedRows = summary.rows.map((item) =>
    renderTimedRow(summary.totalSeconds, item),
  );
  const pendingRows = Option.isSome(summary.pending)
    ? [
        `| ${wire(summary.pending.value.name)} | ⋯ | ${fmtDur(summary.pending.value.seconds)} | (in progress) |`,
      ]
    : [];
  const rows = [...completedRows, ...pendingRows];
  const table =
    "| Step | Status | Duration | Verification |\n" +
    "|------|--------|----------|--------------|\n" +
    rows.join("\n") +
    (rows.length === 0 ? "" : "\n") +
    "| **Total** | | **" +
    fmtDur(summary.totalSeconds) +
    "** | |\n\n";
  const slowLine = Option.isSome(summary.slowest)
    ? `**Slowest step**: \`${wire(summary.slowest.value.name)}\` (${fmtDur(summary.slowest.value.seconds)})\n`
    : "";
  const jobsSection =
    summary.jobs.length === 0
      ? ""
      : "**Jobs**\n\n" +
        "| Job | Name | Step | Started | Deadline | Outcome | Verification |\n" +
        "|-----|------|------|---------|----------|---------|--------------|\n" +
        summary.jobs.map(jobRow).join("\n") +
        "\n";
  return table + slowLine + jobsSection + "\n";
}

// One ledger row; every caller-supplied cell (id, name, startedAt, deadline,
// verification) is escaped like verifications, so a hand-edited value
// containing `|` cannot break the markdown table. Step names and outcomes
// come from fixed vocabularies and need no escaping.
function jobRow(job: State.Job): string {
  const finished = job.finished;
  return (
    "| " +
    escapeVerification(job.id) +
    " | " +
    escapeVerification(job.name) +
    " | " +
    wire(job.step) +
    " | " +
    escapeVerification(job.startedAt) +
    " | " +
    escapeVerification(Option.getOrElse(job.deadline, () => "—")) +
    " | " +
    (Option.isSome(finished) ? wire(finished.value.outcome) : "—") +
    " | " +
    (Option.isSome(finished) && Option.isSome(finished.value.verification)
      ? escapeVerification(finished.value.verification.value)
      : "") +
    " |"
  );
}

// Render the machine-readable facts block for the same computed summary.
export function renderFacts(summary: DoneSummary): string {
  const slowestName = Option.match(summary.slowest, {
    onNone: () => "",
    onSome: (slowest) => wire(slowest.name),
  });
  const slowestSeconds = Option.match(summary.slowest, {
    onNone: () => 0,
    onSome: (slowest) => slowest.seconds,
  });
  const pendingName = Option.match(summary.pending, {
    onNone: () => "",
    onSome: (pending) => wire(pending.name),
  });
  return (
    "\n<<<FACTS\n" +
    `totalSeconds=${summary.totalSeconds}\n` +
    `slowestStep=${slowestName}\n` +
    `slowestSeconds=${slowestSeconds}\n` +
    `dominantSteps=${summary.dominant.map(wire).join(",")}\n` +
    `skippedSteps=${summary.skipped.map(skippedText).join(",")}\n` +
    `failedSteps=${summary.failed.map(wire).join(",")}\n` +
    `pendingStep=${pendingName}\n` +
    "FACTS\n"
  );
}

function timedStep(step: State.Step): Result.Result<DoneRow, string> {
  const started = isoToEpoch(step.startedAt);
  const completed = isoToEpoch(step.completedAt);
  if (Result.isFailure(started)) return Result.fail(started.failure);
  if (Result.isFailure(completed)) return Result.fail(completed.failure);
  return Result.succeed({
    step,
    seconds: Math.max(0, completed.success - started.success),
  });
}

function timedPending(
  now: string,
  pending: State.PendingStep,
): Result.Result<{ name: StepName; seconds: number }, string> {
  const started = isoToEpoch(pending.startedAt);
  const ended = isoToEpoch(now);
  if (Result.isFailure(started)) return Result.fail(started.failure);
  if (Result.isFailure(ended)) return Result.fail(ended.failure);
  return Result.succeed({
    name: pending.name,
    seconds: Math.max(0, ended.success - started.success),
  });
}

// Steps consuming at least this share of total duration are rendered bold
// and listed as dominant; below it, timing emphasis would be noise.
const dominantPercentThreshold = 30;

function renderTimedRow(totalDuration: number, item: DoneRow): string {
  const step = item.step;
  const seconds = item.seconds;
  const icon = Match.valueTags(step.status, {
    passed: () => "✓",
    failed: () => "✗",
    skipped: () => "—",
  });
  const bold =
    !StepStatus.$is("skipped")(step.status) &&
    totalDuration > 0 &&
    Math.floor((seconds * 100) / totalDuration) >= dominantPercentThreshold;
  const durationText = bold ? `**${fmtDur(seconds)}**` : fmtDur(seconds);
  const verification = escapeVerification(step.verification);
  return `| ${wire(step.name)} | ${icon} | ${durationText} | ${verification} |`;
}

function slowestStep(
  values: { step: State.Step; seconds: number }[],
): Option.Option<{ name: StepName; seconds: number }> {
  let best: Option.Option<{ name: StepName; seconds: number }> = Option.none();
  for (const item of values) {
    best =
      Option.isNone(best) || item.seconds > best.value.seconds
        ? Option.some({ name: item.step.name, seconds: item.seconds })
        : best;
  }
  return best;
}

function dominantName(
  totalDuration: number,
  item: { step: State.Step; seconds: number },
): Option.Option<StepName> {
  return totalDuration > 0 &&
    Math.floor((item.seconds * 100) / totalDuration) >= dominantPercentThreshold
    ? Option.some(item.step.name)
    : Option.none();
}

function skippedText(entry: {
  name: StepName;
  reason: Option.Option<string>;
}): string {
  return `${wire(entry.name)}:${Option.getOrElse(entry.reason, () => "unspecified")}`;
}

/** Format a duration in seconds as seconds or minutes+seconds. */
export function fmtDur(seconds: number): string {
  return seconds < 60
    ? `${seconds}s`
    : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function summaryValue(state: State.State, summary: DoneSummary): unknown {
  const pendingStep = Option.match(summary.pending, {
    onNone: () => null,
    onSome: (pending) => ({
      name: wire(pending.name),
      seconds: pending.seconds,
    }),
  });
  const slowest = Option.match(summary.slowest, {
    onNone: () => null,
    onSome: (slowest) => ({
      name: wire(slowest.name),
      seconds: slowest.seconds,
    }),
  });
  return {
    workflow: {
      workflow: wire(state.workflow),
      startedAt: state.startedAt,
      active: wire(state.active),
      status: wire(state.status),
    },
    steps: summary.rows.map(rowValue),
    pendingStep,
    jobs: summary.jobs.map(State.jobJson),
    totalSeconds: summary.totalSeconds,
    slowest,
    dominantSteps: summary.dominant.map(wire),
    skippedSteps: summary.skipped.map(skippedText),
    failedSteps: summary.failed.map(wire),
  };
}

function rowValue(row: DoneRow): unknown {
  const value: Record<string, unknown> = {
    name: wire(row.step.name),
    status: wire(row.step.status),
    verification: row.step.verification,
    startedAt: row.step.startedAt,
    completedAt: row.step.completedAt,
    seconds: row.seconds,
  };
  if (Option.isSome(row.step.reason)) value["reason"] = row.step.reason.value;
  return value;
}

function escapeVerification(value: string): string {
  return value.replaceAll("\n", " ").replaceAll("|", "\\|");
}
