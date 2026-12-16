import { describe, test, expect } from "vitest";
import { Effect } from "effect";
import * as Result from "effect/Result";
import * as DoneSummary from "../../src/do/done-summary.js";
import * as Results from "../../src/do/results.js";
import * as State from "../../src/do/state.js";

function step(
  name: string,
  status: State.StepStatus,
  verification: string,
  startedAt: string,
  completedAt: string,
  reason: string | null = null,
): State.Step {
  return { name, status, verification, startedAt, completedAt, reason };
}

describe("done", () => {
  test("seconds duration format", () => {
    expect(DoneSummary.fmtDur(12)).toBe("12s");
  });

  test("minutes duration format", () => {
    expect(DoneSummary.fmtDur(75)).toBe("1m 15s");
  });

  const state: State.State = {
    ...State.initState("2024-01-01T00:00:00Z"),
    steps: [
      step(
        "compile",
        "passed",
        "ok",
        "2024-01-01T00:00:00Z",
        "2024-01-01T00:00:08Z",
      ),
      step(
        "slow-check",
        "passed",
        "all | good",
        "2024-01-01T00:00:08Z",
        "2024-01-01T00:00:20Z",
      ),
      step(
        "optional",
        "skipped",
        "not run",
        "2024-01-01T00:00:20Z",
        "2024-01-01T00:00:20Z",
        "not needed",
      ),
    ],
  };

  test("render markdown and facts", async () => {
    const rendered = await Effect.runPromise(DoneSummary.render(state, 20));
    expect(rendered).toContain("| Step | Status | Duration | Verification |");
    expect(rendered).toContain("| slow-check | ✓ | **12s** | all \\| good |");
    expect(rendered).toContain("totalSeconds=20");
  });

  test("malformed timestamp is reported", async () => {
    const badState: State.State = {
      ...state,
      steps: state.steps.map((item) => ({
        ...item,
        startedAt: "not-a-date",
      })),
    };
    const badSummary = await Effect.runPromise(DoneSummary.compute(badState));
    expect(Result.isFailure(badSummary)).toBe(true);
    if (Result.isFailure(badSummary)) {
      expect(badSummary.failure).toContain("not-a-date");
    }
  });

  test("inverted timestamps are rejected before recording", async () => {
    const inverted = await Effect.runPromise(
      Results.validInterval("2024-01-01T00:00:01Z", "2024-01-01T00:00:00Z"),
    );
    expect(Result.isFailure(inverted)).toBe(true);
    if (Result.isFailure(inverted)) {
      expect(inverted.failure).toContain("precedes");
    }
  });

  test("pending step has an in-progress row and is named in facts", async () => {
    const pendingRendered = await Effect.runPromise(
      DoneSummary.render(
        {
          ...state,
          pendingStep: { name: "ci", startedAt: "2024-01-01T00:00:20Z" },
        },
        20,
      ),
    );
    expect(pendingRendered).toContain("| ci | ⋯ |");
    expect(pendingRendered).toContain("pendingStep=ci");
  });
});
