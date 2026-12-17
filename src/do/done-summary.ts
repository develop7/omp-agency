// Done summary: timing facts and markdown/FACTS rendering (ported from
// Agency.Scripts.Do.DoneSummary).

import { Effect } from "effect";
import * as Result from "effect/Result";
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
  pending: { name: string; seconds: number } | null;
  totalSeconds: number;
  slowest: { name: string; seconds: number } | null;
  dominant: string[];
  skipped: string[];
  failed: string[];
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
  const stalled = State.jobStalled(nowEpoch, job);
  const broken = State.unparsableDeadline(job);
  return (
    `'${job.id}'` +
    (stalled ? ` (stalled past deadline ${job.deadline ?? ""})` : "") +
    (broken !== null ? ` (deadline unparsable "${broken}")` : "") +
    // A job without a deadline can never stall, so say so instead of letting
    // it pass as a merely unfinished, implicitly timed job.
    (job.deadline === null ? " (no deadline — unbounded)" : "")
  );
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
        : state.pendingStep !== null
          ? state.pendingStep.startedAt
          : state.startedAt;
    const lastStep = state.steps[state.steps.length - 1];
    const lastCompleted =
      state.pendingStep !== null
        ? now
        : lastStep !== undefined
          ? lastStep.completedAt
          : state.startedAt;
    const totalStart = isoToEpoch(firstStarted);
    const totalEnd = isoToEpoch(lastCompleted);
    const timed = state.steps.map(timedStep);
    const pendingResult =
      state.pendingStep === null ? null : timedPending(now, state.pendingStep);
    if (Result.isFailure(totalStart)) {
      return Result.fail(totalStart.failure);
    }
    if (Result.isFailure(totalEnd)) return Result.fail(totalEnd.failure);
    const rows: DoneRow[] = [];
    for (const item of timed) {
      if (Result.isFailure(item)) return Result.fail(item.failure);
      rows.push(item.success);
    }
    let pending: { name: string; seconds: number } | null = null;
    if (pendingResult !== null) {
      if (Result.isFailure(pendingResult)) {
        return Result.fail(pendingResult.failure);
      }
      pending = pendingResult.success;
    }
    const totalDuration = Math.max(0, totalEnd.success - totalStart.success);
    const nonSkipped = rows.filter((item) => item.step.status !== "skipped");
    const durations = nonSkipped.map((item) => ({
      step: item.step,
      seconds: item.seconds,
    }));
    const slowest = slowestStep(durations);
    const dominant = durations
      .map((item) => dominantName(totalDuration, item))
      .filter((name): name is string => name !== null);
    const skipped = rows
      .filter((item) => item.step.status === "skipped")
      .map((item) => skippedName(item.step));
    const failed = rows
      .filter((item) => item.step.status === "failed")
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
  const pendingRows =
    summary.pending === null
      ? []
      : [
          `| ${summary.pending.name} | ⋯ | ${fmtDur(summary.pending.seconds)} | (in progress) |`,
        ];
  const rows = [...completedRows, ...pendingRows];
  const table =
    "| Step | Status | Duration | Verification |\n" +
    "|------|--------|----------|--------------|\n" +
    rows.join("\n") +
    (rows.length === 0 ? "" : "\n") +
    "| **Total** | | **" +
    fmtDur(summary.totalSeconds) +
    "** | |\n\n";
  const slowLine =
    summary.slowest === null
      ? ""
      : `**Slowest step**: \`${summary.slowest.name}\` (${fmtDur(summary.slowest.seconds)})\n`;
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
    job.step +
    " | " +
    escapeVerification(job.startedAt) +
    " | " +
    escapeVerification(job.deadline ?? "—") +
    " | " +
    (finished === null ? "—" : finished.outcome) +
    " | " +
    (finished === null
      ? ""
      : finished.verification === null
        ? ""
        : escapeVerification(finished.verification)) +
    " |"
  );
}

// Render the machine-readable facts block for the same computed summary.
export function renderFacts(summary: DoneSummary): string {
  const slowestName = summary.slowest === null ? "" : summary.slowest.name;
  const slowestSeconds = summary.slowest === null ? 0 : summary.slowest.seconds;
  const pendingName = summary.pending === null ? "" : summary.pending.name;
  return (
    "\n<<<FACTS\n" +
    `totalSeconds=${summary.totalSeconds}\n` +
    `slowestStep=${slowestName}\n` +
    `slowestSeconds=${slowestSeconds}\n` +
    `dominantSteps=${summary.dominant.join(",")}\n` +
    `skippedSteps=${summary.skipped.join(",")}\n` +
    `failedSteps=${summary.failed.join(",")}\n` +
    `pendingStep=${pendingName}\n` +
    "FACTS\n"
  );
}

// Compatibility wrapper for callers that supply an explicit total duration.
export function render(
  state: State.State,
  totalDuration: number,
): Effect.Effect<string> {
  return Effect.gen(function* () {
    const summary = yield* compute(state);
    if (Result.isFailure(summary)) {
      return `done: ${summary.failure}\n`;
    }
    const overridden: DoneSummary = {
      ...summary.success,
      totalSeconds: totalDuration,
    };
    return renderMarkdown(overridden) + renderFacts(overridden);
  });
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
): Result.Result<{ name: string; seconds: number }, string> {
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
  let icon: string;
  switch (step.status) {
    case "passed":
      icon = "✓";
      break;
    case "failed":
      icon = "✗";
      break;
    case "skipped":
      icon = "—";
      break;
  }
  const bold =
    step.status !== "skipped" &&
    totalDuration > 0 &&
    Math.floor((seconds * 100) / totalDuration) >= dominantPercentThreshold;
  const durationText = bold ? `**${fmtDur(seconds)}**` : fmtDur(seconds);
  const verification = escapeVerification(step.verification);
  return `| ${step.name} | ${icon} | ${durationText} | ${verification} |`;
}

function slowestStep(
  values: { step: State.Step; seconds: number }[],
): { name: string; seconds: number } | null {
  let best: { name: string; seconds: number } | null = null;
  for (const item of values) {
    best =
      best === null || item.seconds > best.seconds
        ? { name: item.step.name, seconds: item.seconds }
        : best;
  }
  return best;
}

function dominantName(
  totalDuration: number,
  item: { step: State.Step; seconds: number },
): string | null {
  return totalDuration > 0 &&
    Math.floor((item.seconds * 100) / totalDuration) >=
      dominantPercentThreshold
    ? item.step.name
    : null;
}

function skippedName(step: State.Step): string {
  return `${step.name}:${step.reason ?? "unspecified"}`;
}

/** Format a duration in seconds as seconds or minutes+seconds. */
export function fmtDur(seconds: number): string {
  return seconds < 60
    ? `${seconds}s`
    : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function summaryValue(state: State.State, summary: DoneSummary): unknown {
  const pendingStep =
    summary.pending === null
      ? null
      : {
          name: summary.pending.name,
          seconds: summary.pending.seconds,
        };
  const slowest =
    summary.slowest === null
      ? null
      : {
          name: summary.slowest.name,
          seconds: summary.slowest.seconds,
        };
  return {
    workflow: {
      workflow: state.workflow,
      startedAt: state.startedAt,
      active: state.active,
      status: state.status,
    },
    steps: summary.rows.map(rowValue),
    pendingStep,
    jobs: summary.jobs.map(State.jobJson),
    totalSeconds: summary.totalSeconds,
    slowest,
    dominantSteps: summary.dominant,
    skippedSteps: summary.skipped,
    failedSteps: summary.failed,
  };
}

function rowValue(row: DoneRow): unknown {
  const value: Record<string, unknown> = {
    name: row.step.name,
    status: row.step.status,
    verification: row.step.verification,
    startedAt: row.step.startedAt,
    completedAt: row.step.completedAt,
    seconds: row.seconds,
  };
  if (row.step.reason !== null) value["reason"] = row.step.reason;
  return value;
}

function escapeVerification(value: string): string {
  return value.replaceAll("\n", " ").replaceAll("|", "\\|");
}

