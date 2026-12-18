import { describe, test, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as DoneSummary from "../../src/do/done-summary.js";
import * as Results from "../../src/do/results.js";
import * as State from "../../src/do/state.js";
import { StepName, StepStatus } from "../../src/vocabularies.js";

function step(
  name: StepName,
  status: StepStatus,
  verification: string,
  startedAt: string,
  completedAt: string,
  reason: Option.Option<string> = Option.none(),
): State.Step {
  return { name, status, verification, startedAt, completedAt, reason };
}

function renderWithTotal(
  state: State.State,
  totalDuration: number,
): Effect.Effect<string> {
  return Effect.gen(function* () {
    const summary = yield* DoneSummary.compute(state);
    if (Result.isFailure(summary)) return `done: ${summary.failure}\n`;
    const overridden = { ...summary.success, totalSeconds: totalDuration };
    return (
      DoneSummary.renderMarkdown(overridden) +
      DoneSummary.renderFacts(overridden)
    );
  });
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
        StepName.sync(),
        StepStatus.passed(),
        "ok",
        "2024-01-01T00:00:00Z",
        "2024-01-01T00:00:08Z",
      ),
      step(
        StepName.check(),
        StepStatus.passed(),
        "all | good",
        "2024-01-01T00:00:08Z",
        "2024-01-01T00:00:20Z",
      ),
      step(
        StepName.docs(),
        StepStatus.skipped(),
        "not run",
        "2024-01-01T00:00:20Z",
        "2024-01-01T00:00:20Z",
        Option.some("not needed"),
      ),
    ],
  };

  it.effect("render markdown and facts", () =>
    Effect.gen(function* () {
      const rendered = yield* renderWithTotal(state, 20);
      expect(rendered).toContain("| Step | Status | Duration | Verification |");
      expect(rendered).toContain("| check | ✓ | **12s** | all \\| good |");
      expect(rendered).toContain("totalSeconds=20");
    }),
  );

  it.effect("malformed timestamp is reported", () =>
    Effect.gen(function* () {
      const badState: State.State = {
        ...state,
        steps: state.steps.map((item) => ({
          ...item,
          startedAt: "not-a-date",
        })),
      };
      const badSummary = yield* DoneSummary.compute(badState);
      expect(Result.isFailure(badSummary)).toBe(true);
      if (Result.isFailure(badSummary)) {
        expect(badSummary.failure).toContain("not-a-date");
      }
    }),
  );

  it.effect("inverted timestamps are rejected before recording", () =>
    Effect.gen(function* () {
      const inverted = yield* Results.validInterval(
        "2024-01-01T00:00:01Z",
        "2024-01-01T00:00:00Z",
      );
      expect(Result.isFailure(inverted)).toBe(true);
      if (Result.isFailure(inverted)) {
        expect(inverted.failure).toContain("precedes");
      }
    }),
  );

  it.effect("pending step has an in-progress row and is named in facts", () =>
    Effect.gen(function* () {
      const pendingRendered = yield* renderWithTotal(
        {
          ...state,
          pendingStep: Option.some({
            name: StepName.ci(),
            startedAt: "2024-01-01T00:00:20Z",
          }),
        },
        20,
      );
      expect(pendingRendered).toContain("| ci | ⋯ |");
      expect(pendingRendered).toContain("pendingStep=ci");
    }),
  );
});
