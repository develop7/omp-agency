import { describe, test, expect, afterEach, it } from "@effect/vitest";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Worker } from "node:worker_threads";
import { Effect } from "effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Ops from "../../src/do/ops.js";
import * as Results from "../../src/do/results.js";
import * as State from "../../src/do/state.js";
import {
  JobOutcome,
  StepName,
  StepStatus,
  WorkflowStatus,
  wire,
} from "../../src/vocabularies.js";
import { StateStoreLive } from "../../src/do/state-store.js";

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

function textOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function boolOf(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function failureOf<E>(result: Result.Result<unknown, E>): E {
  if (Result.isFailure(result)) return result.failure;
  throw new Error("expected failure");
}

function successOf<A>(result: Result.Result<A, unknown>): A {
  if (Result.isSuccess(result)) return result.success;
  throw new Error(`expected success, got ${String(result.failure)}`);
}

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

const fullJob: State.Job = {
  id: "police-pass1",
  name: "Pass 1 structure review",
  step: StepName.police(),
  startedAt: "2026-10-16T12:00:00Z",
  deadline: Option.some("2026-10-16T12:10:00Z"),
  finished: Option.some({
    finishedAt: "2026-10-16T12:07:41Z",
    outcome: JobOutcome.completed(),
    verification: Option.some("reviewed 12 files"),
  }),
};

const openJob: State.Job = {
  ...fullJob,
  id: "police-pass2",
  name: "Pass 2 detail review",
  finished: Option.none(),
};

describe("state codec", () => {
  test("unknown object field survives stringify", () => {
    const source =
      '{"workflow":"do","startedAt":"2024-01-01T00:00:00Z","active":"working","status":"running","steps":[],"pendingStep":null,"customField":{"nested":[true,2]},"customText":"kept"}';
    const state = successOf(State.parseState(source));
    const encoded = State.stringifyState(state);
    expect(encoded).toBe(
      '{"workflow":"do","startedAt":"2024-01-01T00:00:00Z","active":"working","status":"running","steps":[],"customField":{"nested":[true,2]},"customText":"kept"}',
    );
  });

  test("`__proto__` extra survives parse and set encoding", () => {
    const parsed = successOf(
      State.parseState('{"__proto__":{"polluted":true}}'),
    );
    const encoded = State.stringifyState(parsed);
    expect(encoded).toContain('"__proto__":{"polluted":true}');
    expect(Object.hasOwn(JSON.parse(encoded), "__proto__")).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const withSet = successOf(
      State.setField("__proto__", "kept", State.emptyState),
    );
    expect(State.stringifyState(withSet)).toContain('"__proto__":"kept"');
  });

  test("unknown boolean/object value remains available and round-trips through set", () => {
    const source =
      '{"workflow":"do","startedAt":"2024-01-01T00:00:00Z","active":"working","status":"running","steps":[],"pendingStep":null,"customField":{"nested":[true,2]},"customText":"kept"}';
    const encoded = State.stringifyState(successOf(State.parseState(source)));
    const roundTripped = successOf(State.parseState(encoded));
    expect(Option.isSome(State.stateGetJson("customField", roundTripped))).toBe(
      true,
    );

    const withNewField = successOf(
      State.setField("newFlag", true, roundTripped),
    );
    expect(
      boolOf(
        Option.getOrUndefined(State.stateGetJson("newFlag", withNewField)),
      ),
    ).toBe(true);

    const withSteps = successOf(
      State.setField("steps", JSON.parse("[]"), withNewField),
    );
    expect(Option.isSome(State.stateGetJson("steps", withSteps))).toBe(true);

    const invalidSteps = State.setField("steps", true, withSteps);
    expect(Result.isFailure(invalidSteps)).toBe(true);

    const finalState = successOf(
      State.parseState(State.stringifyState(withSteps)),
    );
    expect(
      boolOf(Option.getOrUndefined(State.stateGetJson("newFlag", finalState))),
    ).toBe(true);
  });

  test("unknown active status is rejected", () => {
    const parsed = State.parseState('{"active":"finished"}');
    expect(failureOf(parsed)).toBe("state: invalid active 'finished'");
  });

  test("unknown workflow status is rejected", () => {
    const parsed = State.parseState('{"status":"done"}');
    expect(failureOf(parsed)).toBe("state: invalid status 'done'");
  });

  test("unknown step status is rejected", () => {
    const parsed = State.parseState(
      '{"steps":[{"name":"sync","status":"bananas","verification":"","startedAt":"2024-01-01T00:00:00Z","completedAt":"2024-01-01T00:00:00Z"}]}',
    );
    expect(failureOf(parsed)).toBe("state: invalid step status 'bananas'");
  });

  test("invalid step status is rejected at the command boundary", () => {
    const parsed = Ops.parseResultsOp([
      "step",
      "sync",
      "bananas",
      "",
      "now",
      "now",
    ]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) expect(parsed.failure.code).toBe(1);
  });

  test("multiple task arguments are rejected", () => {
    const parsed = Ops.parseDriverOp(["init", "first", "second"]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) expect(parsed.failure.code).toBe(2);
  });

  test("unknown entry point is rejected", () => {
    const parsed = Ops.parseDriverOp(["init", "--from=followpu", "resume"]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) expect(parsed.failure.code).toBe(2);
  });

  test("nickel cli_seed rejects an unknown entry point", () => {
    const parsed = Ops.parseNickelOp(["cli_seed", "followpu"]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) expect(parsed.failure.code).toBe(2);
  });

  test("unknown workflow step is rejected", () => {
    const parsed = Ops.parseDriverOp(["start", "reserch"]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) expect(parsed.failure.code).toBe(2);
  });

  test("result steps are restricted to workflow steps", () => {
    const parsed = Ops.parseResultsOp(["step-start", "reserch"]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) expect(parsed.failure.code).toBe(2);
  });

  test("string fields preserve literal true", () => {
    const result = Results.jsonValueFor("task", "true");
    expect(Result.isSuccess(result)).toBe(true);
    if (Result.isSuccess(result)) {
      expect(typeof result.success).toBe("string");
      expect(result.success).toBe("true");
    }
  });

  test("boolean fields decode literal true", () => {
    const result = Results.jsonValueFor("review", "true");
    expect(Result.isSuccess(result)).toBe(true);
    if (Result.isSuccess(result)) {
      expect(result.success).toBe(true);
    }
  });

  test("terminal success makes the workflow idle", () => {
    const terminal = State.finishWorkflow(
      WorkflowStatus.completed(),
      State.initState("2024-01-01T00:00:00Z"),
    );
    expect(terminal.active._tag).toBe("idle");
    expect(terminal.status._tag).toBe("completed");
  });
});

describe("state step history", () => {
  const firstStep = step(
    StepName.sync(),
    StepStatus.passed(),
    "first recorded",
    "2024-01-01T00:00:00Z",
    "2024-01-01T00:00:00Z",
  );
  const middleStep = step(
    StepName.research(),
    StepStatus.passed(),
    "middle recorded",
    "2024-01-01T00:00:01Z",
    "2024-01-01T00:00:01Z",
  );
  const lastStep = step(
    StepName.check(),
    StepStatus.passed(),
    "last recorded",
    "2024-01-01T00:00:02Z",
    "2024-01-01T00:00:02Z",
  );
  const nextStep = step(
    StepName.evidence(),
    StepStatus.passed(),
    "new record",
    "2024-01-01T00:00:03Z",
    "2024-01-01T00:00:03Z",
  );

  const oneBeforeLimit: State.State = {
    ...State.initState("2024-01-01T00:00:00Z"),
    steps: [
      firstStep,
      ...Array.from({ length: State.maxPersistedSteps - 2 }, () => middleStep),
    ],
  };
  const fullHistory: State.State = {
    ...oneBeforeLimit,
    steps: [...oneBeforeLimit.steps, lastStep],
  };
  const overLimitHistory: State.State = {
    ...fullHistory,
    steps: [...fullHistory.steps, nextStep],
  };

  test(`append preserves ordered history at limit ${State.maxPersistedSteps}`, () => {
    const updated = successOf(State.appendStep(nextStep, oneBeforeLimit));
    expect(updated.steps.map((item) => item.name)).toEqual(
      [...oneBeforeLimit.steps, nextStep].map((item) => item.name),
    );
  });

  test(`append rejects history at limit ${State.maxPersistedSteps}`, () => {
    const result = State.appendStep(nextStep, fullHistory);
    expect(Result.isFailure(result)).toBe(true);
    if (Result.isFailure(result)) {
      expect(result.failure).toBe(
        `state: step history limit (${State.maxPersistedSteps}) reached`,
      );
    }
  });

  test(`parse rejects history beyond limit ${State.maxPersistedSteps}`, () => {
    const result = State.parseState(State.stringifyState(overLimitHistory));
    expect(Result.isFailure(result)).toBe(true);
    if (Result.isFailure(result)) {
      expect(result.failure).toBe(
        `state: step history limit (${State.maxPersistedSteps}) exceeded`,
      );
    }
  });

  test("append rejects an unknown step name", () => {
    const result = State.appendStep(
      { ...nextStep, name: { _tag: "not-a-step" } as unknown as StepName },
      State.emptyState,
    );
    expect(failureOf(result)).toBe("state: unknown step 'not-a-step'");
  });

  test("append rejects an unknown step status", () => {
    const result = State.appendStep(
      {
        ...nextStep,
        status: { _tag: "not-a-status" } as unknown as StepStatus,
      },
      State.emptyState,
    );
    expect(failureOf(result)).toBe("state: invalid step status 'not-a-status'");
  });

  test("append rejects a reasonless skipped step", () => {
    const result = State.appendStep(
      { ...nextStep, status: StepStatus.skipped(), reason: Option.none() },
      State.emptyState,
    );
    expect(failureOf(result)).toContain("no reason");
  });

  test("parse rejects a reasonless skipped step", () => {
    const result = State.parseState(
      '{"steps":[{"name":"sync","status":"skipped","verification":"","startedAt":"2024-01-01T00:00:00Z","completedAt":"2024-01-01T00:00:00Z"}]}',
    );
    expect(failureOf(result)).toContain("no reason");
  });

  test("parse accepts a skipped step with a reason", () => {
    const parsed = successOf(
      State.parseState(
        '{"steps":[{"name":"sync","status":"skipped","verification":"","startedAt":"2024-01-01T00:00:00Z","completedAt":"2024-01-01T00:00:00Z","reason":"--no-vcs"}]}',
      ),
    );
    expect(parsed.steps.length).not.toBe(0);
  });
});

describe("state storage", () => {
  it.layer(StateStoreLive)((it) => {
    it.effect("absent state reads as no snapshot", () =>
      Effect.gen(function* () {
        const storageRoot = yield* Effect.promise(() =>
          makeTempDir("state-store-"),
        );
        const cwd = yield* Effect.promise(() => makeTempDir("worktree-"));
        const store = yield* State.resolveStore({
          stateDir: cwd,
          stateRoot: Option.some(storageRoot),
        });
        const absent = yield* State.readState({ store });
        expect(absent).toEqual(Result.succeed(Option.none()));
      }),
    );

    it.effect("reports a corrupt non-text state_json row", () =>
      Effect.gen(function* () {
        const storageRoot = yield* Effect.promise(() =>
          makeTempDir("state-store-"),
        );
        const cwd = yield* Effect.promise(() => makeTempDir("worktree-"));
        const store = yield* State.resolveStore({
          stateDir: cwd,
          stateRoot: Option.some(storageRoot),
        });
        const db = new DatabaseSync(store.dbPath);
        db.exec(
          "CREATE TABLE run (workspace_path TEXT PRIMARY KEY, state_json TEXT)",
        );
        db.exec("PRAGMA user_version = 1");
        db.prepare(
          "INSERT INTO run(workspace_path, state_json) VALUES (?, ?)",
        ).run(store.workspacePath, new Uint8Array([1, 2, 3]));
        db.close();

        const read = yield* State.readState({ store });
        expect(Result.isFailure(read)).toBe(true);
        const failure = failureOf(read);
        expect(failure).toContain("state: cannot read");
        expect(failure).toContain("corrupt state row");
      }),
    );

    it.effect(
      "context resolution rejects corrupt state unless recovery is allowed",
      () =>
        Effect.gen(function* () {
          const storageRoot = yield* Effect.promise(() =>
            makeTempDir("state-store-"),
          );
          const cwd = yield* Effect.promise(() => makeTempDir("worktree-"));
          const store = yield* State.resolveStore({
            stateDir: cwd,
            stateRoot: Option.some(storageRoot),
          });
          const db = new DatabaseSync(store.dbPath);
          db.exec(
            "CREATE TABLE run (workspace_path TEXT PRIMARY KEY, state_json TEXT)",
          );
          db.exec("PRAGMA user_version = 1");
          db.prepare(
            "INSERT INTO run(workspace_path, state_json) VALUES (?, ?)",
          ).run(store.workspacePath, new Uint8Array([1, 2, 3]));
          db.close();

          const rejected = yield* Ops.resolveWorkflowContext(
            false,
            false,
            storageRoot,
            cwd,
          );
          expect(Result.isFailure(rejected)).toBe(true);
          if (Result.isFailure(rejected))
            expect(rejected.failure).toContain(
              "workflow state store is corrupt or unreadable",
            );

          const allowed = yield* Ops.resolveWorkflowContext(
            false,
            true,
            storageRoot,
            cwd,
          );
          expect(Result.isSuccess(allowed)).toBe(true);
        }),
    );

    it.effect(
      "reports inaccessible store paths instead of reporting absent state",
      () =>
        Effect.gen(function* () {
          const tempRoot = yield* Effect.promise(() =>
            makeTempDir("state-root-blocked-"),
          );
          const cwd = yield* Effect.promise(() => makeTempDir("worktree-"));
          const blocker = join(tempRoot, "not-a-directory");
          yield* Effect.promise(() => writeFile(blocker, "blocked"));
          const store = yield* State.resolveStore({
            stateDir: cwd,
            stateRoot: Option.some(blocker),
          });

          const read = yield* State.readState({ store });
          expect(Result.isFailure(read)).toBe(true);
          const failure = failureOf(read);
          expect(failure).toContain("state: cannot read");
          expect(failure).toContain(store.dbPath);
        }),
    );

    it.effect("retries the WAL transition after observing a busy attempt", () =>
      Effect.gen(function* () {
        const storageRoot = yield* Effect.promise(() =>
          makeTempDir("state-store-"),
        );
        const cwd = yield* Effect.promise(() => makeTempDir("worktree-"));
        const store = yield* State.resolveStore({
          stateDir: cwd,
          stateRoot: Option.some(storageRoot),
        });
        const state = successOf(
          State.setField("task", "contended", State.emptyState),
        );
        const lockWorker = new Worker(
          `import { parentPort, workerData } from "node:worker_threads";
import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync(workerData.dbPath);
db.exec("PRAGMA busy_timeout = 5000");
db.exec("BEGIN IMMEDIATE");
parentPort.postMessage("locked");
parentPort.on("message", (message) => {
  if (message !== "release") return;
  db.exec("ROLLBACK");
  db.close();
  parentPort.postMessage("released");
});`,
          { eval: true, workerData: { dbPath: store.dbPath } },
        );
        const writerWorker = new Worker(
          new URL("./state-store-writer-worker.mjs", import.meta.url),
          {
            workerData: {
              moduleUrl: new URL("../../src/do/state-store.ts", import.meta.url)
                .href,
              dbPath: store.dbPath,
              workspacePath: store.workspacePath,
              payload: State.stringifyState(state),
            },
          },
        );
        const lockLocked = once(lockWorker, "message");
        const writerReady = once(writerWorker, "message");
        try {
          const [lockMessage] = yield* Effect.promise(() => lockLocked);
          if (lockMessage !== "locked")
            throw new Error(
              `unexpected lock worker message: ${String(lockMessage)}`,
            );
          const [ready] = yield* Effect.promise(() => writerReady);
          if (ready !== "ready")
            throw new Error(
              `unexpected writer worker message: ${String(ready)}`,
            );
          const busyAttempt = once(writerWorker, "message");
          writerWorker.postMessage("go");
          const [busy] = yield* Effect.promise(() => busyAttempt);
          if (busy !== "wal-busy")
            throw new Error(
              `expected an observed WAL busy attempt, got ${JSON.stringify(busy)}`,
            );
          const writeDone = once(writerWorker, "message");
          lockWorker.postMessage("release");
          const [done] = yield* Effect.promise(() => writeDone);
          if (done !== "done")
            throw new Error(
              `expected writer completion, got ${JSON.stringify(done)}`,
            );
          const read = yield* State.readState({ store });
          expect(
            Result.isSuccess(read) && Option.isSome(read.success)
              ? State.stringifyState(read.success.value)
              : null,
          ).toBe(State.stringifyState(state));
        } finally {
          yield* Effect.promise(() =>
            Promise.all([
              lockWorker.terminate(),
              writerWorker.terminate(),
            ]).then(() => undefined),
          );
        }
      }),
    );

    it.effect(
      "round-trips through SQLite, rolls back failed transactions, isolates worktrees",
      () =>
        Effect.gen(function* () {
          const storageRoot = yield* Effect.promise(() =>
            makeTempDir("state-store-"),
          );
          const cwd = yield* Effect.promise(() => makeTempDir("worktree-"));
          const otherWorkspace = yield* Effect.promise(() =>
            makeTempDir("other-worktree-"),
          );
          const store = yield* State.resolveStore({
            stateDir: cwd,
            stateRoot: Option.some(storageRoot),
          });
          const workspace = { store };

          const original = successOf(
            State.setField("task", "original", State.emptyState),
          );
          yield* State.writeState(workspace, original);
          const loaded = yield* State.readState(workspace);
          expect(
            Result.isSuccess(loaded) && Option.isSome(loaded.success)
              ? State.stringifyState(loaded.success.value)
              : null,
          ).toBe(State.stringifyState(original));

          const changed = successOf(
            State.setField("task", "discarded", original),
          );
          const rollbackSentinel = "deliberate rollback test sentinel";
          const tx = yield* State.withStateTransaction(
            workspace,
            Effect.gen(function* () {
              yield* State.writeState(workspace, changed);
              yield* Effect.sync(() => {
                throw new Error(rollbackSentinel);
              });
              return undefined;
            }),
          );
          expect(Result.isFailure(tx)).toBe(true);
          if (Result.isFailure(tx)) expect(tx.failure).toBe(rollbackSentinel);

          const unchanged = yield* State.readState(workspace);
          expect(
            Result.isSuccess(unchanged) && Option.isSome(unchanged.success)
              ? State.stringifyState(unchanged.success.value)
              : null,
          ).toBe(State.stringifyState(original));

          const otherStore = yield* State.resolveStore({
            stateDir: otherWorkspace,
            stateRoot: Option.some(storageRoot),
          });
          yield* State.writeState(
            { store: otherStore },
            State.initState("2026-01-01T00:00:00Z"),
          );
          const firstAfterOther = yield* State.readState(workspace);
          expect(
            Result.isSuccess(firstAfterOther) &&
              Option.isSome(firstAfterOther.success)
              ? State.stringifyState(firstAfterOther.success.value)
              : null,
          ).toBe(State.stringifyState(original));
        }),
    );
  });
});

describe("state job ledger", () => {
  const ledgerState: State.State = {
    ...State.initState("2026-10-16T12:00:00Z"),
    jobs: [fullJob, openJob],
  };

  test("job entries survive stringify with driver-owned fields", () => {
    expect(State.stringifyState(ledgerState)).toContain(
      '"jobs":[{"id":"police-pass1","name":"Pass 1 structure review","step":"police","startedAt":"2026-10-16T12:00:00Z","deadline":"2026-10-16T12:10:00Z","finishedAt":"2026-10-16T12:07:41Z","outcome":"completed","verification":"reviewed 12 files"}',
    );
  });

  test("job ledger round-trips", () => {
    const roundTripped = successOf(
      State.parseState(State.stringifyState(ledgerState)),
    );
    expect(roundTripped.jobs).toEqual(ledgerState.jobs);
  });

  test("empty job ledger stays absent", () => {
    expect(State.stringifyState(State.emptyState)).not.toContain('"jobs"');
  });

  test("minimal unfinished job parses", () => {
    const parsed = successOf(
      State.parseState(
        '{"jobs":[{"id":"a","name":"A","step":"police","startedAt":"2026-10-16T12:00:00Z"}]}',
      ),
    );
    expect(parsed.jobs.map((job) => job.finished)).toEqual([Option.none()]);
  });

  test("an unfinished job's start must be canonical", () => {
    const parsed = State.parseState(
      '{"jobs":[{"id":"a","name":"A","step":"police","startedAt":"2026-10-16 12:00:00Z"}]}',
    );
    expect(failureOf(parsed)).toBe(
      "state: invalid timestamp '2026-10-16 12:00:00Z'",
    );
  });

  test("job id is required", () => {
    const parsed = State.parseState(
      '{"jobs":[{"name":"A","step":"police","startedAt":"2026-10-16T12:00:00Z"}]}',
    );
    expect(failureOf(parsed)).toBe("state: field 'id' must be a string");
  });

  test("empty job id is rejected", () => {
    const parsed = State.parseState(
      '{"jobs":[{"id":"","name":"A","step":"police","startedAt":"2026-10-16T12:00:00Z"}]}',
    );
    expect(failureOf(parsed)).toBe("state: job id must be non-empty");
  });

  test("empty job name is rejected", () => {
    const parsed = State.parseState(
      '{"jobs":[{"id":"a","name":"","step":"police","startedAt":"2026-10-16T12:00:00Z"}]}',
    );
    expect(failureOf(parsed)).toBe("state: job name must be non-empty");
  });

  test("job step must come from the workflow vocabulary", () => {
    const parsed = State.parseState(
      '{"jobs":[{"id":"a","name":"A","step":"reserch","startedAt":"2026-10-16T12:00:00Z"}]}',
    );
    expect(failureOf(parsed)).toBe("state: unknown step 'reserch'");
  });

  test("finishedAt without outcome is rejected", () => {
    const parsed = State.parseState(
      '{"jobs":[{"id":"a","name":"A","step":"police","startedAt":"2026-10-16T12:00:00Z","finishedAt":"2026-10-16T12:01:00Z"}]}',
    );
    expect(failureOf(parsed)).toBe(
      "state: job 'a' must record finishedAt and outcome together",
    );
  });

  test("outcome without finishedAt is rejected", () => {
    const parsed = State.parseState(
      '{"jobs":[{"id":"a","name":"A","step":"police","startedAt":"2026-10-16T12:00:00Z","outcome":"completed"}]}',
    );
    expect(failureOf(parsed)).toBe(
      "state: job 'a' must record finishedAt and outcome together",
    );
  });

  test("verification without a finished job is rejected", () => {
    const parsed = State.parseState(
      '{"jobs":[{"id":"a","name":"A","step":"police","startedAt":"2026-10-16T12:00:00Z","verification":"orphan reason"}]}',
    );
    expect(failureOf(parsed)).toBe(
      "state: job 'a' verification requires a finished job",
    );
  });

  test("a finish before the start is rejected", () => {
    const parsed = State.parseState(
      '{"jobs":[{"id":"a","name":"A","step":"police","startedAt":"2026-10-16T12:05:00Z","finishedAt":"2026-10-16T12:01:00Z","outcome":"completed"}]}',
    );
    expect(failureOf(parsed)).toBe(
      "state: job 'a' finishedAt '2026-10-16T12:01:00Z' precedes startedAt '2026-10-16T12:05:00Z'",
    );
  });

  test("an unparsable finish timestamp is rejected", () => {
    const parsed = State.parseState(
      '{"jobs":[{"id":"a","name":"A","step":"police","startedAt":"2026-10-16T12:00:00Z","finishedAt":"whenever","outcome":"completed"}]}',
    );
    expect(failureOf(parsed)).toBe("state: invalid timestamp 'whenever'");
  });

  test("unknown job outcome is rejected", () => {
    const parsed = State.parseState(
      '{"jobs":[{"id":"a","name":"A","step":"police","startedAt":"2026-10-16T12:00:00Z","finishedAt":"2026-10-16T12:01:00Z","outcome":"bananas"}]}',
    );
    expect(failureOf(parsed)).toBe("state: invalid job outcome 'bananas'");
  });

  test("ledger accepts up to the limit", () => {
    const jobEntry = (index: number) =>
      `{"id":"job${index}","name":"Job ${index}","step":"police","startedAt":"2026-10-16T12:00:00Z","finishedAt":"2026-10-16T12:01:00Z","outcome":"completed"}`;
    const jobsJson = (indexes: number[]) =>
      `{"jobs":[${indexes.map(jobEntry).join(",")}]}`;
    const indexes = Array.from({ length: 32 }, (_, i) => i);
    const atLimit = successOf(State.parseState(jobsJson(indexes)));
    expect(atLimit.jobs.length).toBe(State.maxPersistedJobs);
  });

  test("parse rejects a ledger beyond the limit", () => {
    const jobEntry = (index: number) =>
      `{"id":"job${index}","name":"Job ${index}","step":"police","startedAt":"2026-10-16T12:00:00Z","finishedAt":"2026-10-16T12:01:00Z","outcome":"completed"}`;
    const jobsJson = (indexes: number[]) =>
      `{"jobs":[${indexes.map(jobEntry).join(",")}]}`;
    const indexes = Array.from({ length: 33 }, (_, i) => i);
    const parsed = State.parseState(jobsJson(indexes));
    expect(failureOf(parsed)).toBe("state: job ledger limit (32) exceeded");
  });

  test("duplicate unfinished job ids are rejected at parse", () => {
    const minimalJob =
      '{"id":"a","name":"A","step":"police","startedAt":"2026-10-16T12:00:00Z"}';
    const parsed = State.parseState(`{"jobs":[${minimalJob},${minimalJob}]}`);
    expect(failureOf(parsed)).toBe("state: duplicate unfinished job id 'a'");
  });

  test("finished jobs may share an id", () => {
    const finishedJob =
      '{"id":"a","name":"A","step":"police","startedAt":"2026-10-16T12:00:00Z","finishedAt":"2026-10-16T12:01:00Z","outcome":"completed"}';
    const shared = successOf(
      State.parseState(`{"jobs":[${finishedJob},${finishedJob}]}`),
    );
    expect(shared.jobs.length).toBe(2);
  });

  test("set rejects a structured jobs value", () => {
    const result = State.setField("jobs", [], State.emptyState);
    expect(failureOf(result)).toBe(
      "state: field 'jobs' is read-only — use job-start and job-end",
    );
  });

  test("set rejects a string jobs value", () => {
    const result = State.setField("jobs", "implement", State.emptyState);
    expect(failureOf(result)).toBe(
      "state: field 'jobs' is read-only — use job-start and job-end",
    );
  });

  test("string jobs values are rejected read-only at setField", () => {
    const json = successOf(Results.jsonValueFor("jobs", "implement"));
    const result = State.setField("jobs", json, State.emptyState);
    expect(failureOf(result)).toBe(
      "state: field 'jobs' is read-only — use job-start and job-end",
    );
  });

  test("jobs structured values reach the reserved-field guard", () => {
    const result = Results.jsonValueFor("jobs", "[]");
    expect(Result.isSuccess(result)).toBe(true);
  });

  test("append and resolve job lifecycle", () => {
    const withOpen = successOf(State.appendJob(openJob, State.emptyState));
    expect(withOpen.jobs.length).toBe(1);

    const duplicate = State.appendJob(openJob, withOpen);
    expect(failureOf(duplicate)).toBe(
      "state: job 'police-pass2' already running",
    );

    const two = successOf(
      State.appendJob({ ...openJob, id: "police-pass3" }, withOpen),
    );
    expect(two.jobs.length).toBe(2);

    const finishedFiller: State.Job = {
      ...openJob,
      id: "done-filler",
      finished: Option.some({
        finishedAt: "2026-10-16T12:05:00Z",
        outcome: JobOutcome.completed(),
        verification: Option.none(),
      }),
    };
    const fillCount = State.maxPersistedJobs - two.jobs.length;
    const atLimit: State.State = {
      ...two,
      jobs: [
        ...two.jobs,
        ...Array.from({ length: fillCount }, () => finishedFiller),
      ],
    };
    expect(atLimit.jobs.length).toBe(State.maxPersistedJobs);

    // A full ledger of finished history yields its oldest entry so
    // job-start keeps working; live unfinished jobs are never pruned.
    const pruned = successOf(
      State.appendJob({ ...openJob, id: "one-too-many" }, atLimit),
    );
    expect(pruned.jobs.length).toBe(State.maxPersistedJobs);
    expect(
      pruned.jobs.filter((job) => !State.jobFinished(job)).map((job) => job.id),
    ).toEqual(["police-pass2", "police-pass3", "one-too-many"]);
    expect(pruned.jobs.filter((job) => job.id === "done-filler").length).toBe(
      State.maxPersistedJobs - 3,
    );
    expect(pruned.jobs.slice(-1).map((job) => job.id)).toEqual([
      "one-too-many",
    ]);

    // All 32 entries unfinished: nothing may be pruned, so the bound holds.
    const fullOpen: State.State = {
      ...two,
      jobs: Array.from({ length: State.maxPersistedJobs }, () => ({
        ...openJob,
        id: "still-open",
      })),
    };
    const refused = State.appendJob(
      { ...openJob, id: "one-too-many" },
      fullOpen,
    );
    expect(failureOf(refused)).toBe("state: job ledger limit (32) reached");

    const unknown = State.resolveJob(
      "ghost",
      JobOutcome.failed(),
      Option.none(),
      "2026-10-16T12:05:00Z",
      withOpen,
    );
    expect(failureOf(unknown)).toBe("state: no unfinished job 'ghost'");

    const resolved = successOf(
      State.resolveJob(
        "police-pass2",
        JobOutcome.escalated(),
        Option.some("escalated to owner"),
        "2026-10-16T12:05:00Z",
        withOpen,
      ),
    );
    const ended = resolved.jobs[0];
    expect(ended).toBeDefined();
    expect(ended?.finished).toEqual(
      Option.some({
        finishedAt: "2026-10-16T12:05:00Z",
        outcome: JobOutcome.escalated(),
        verification: Option.some("escalated to owner"),
      }),
    );

    const twice = State.resolveJob(
      "police-pass2",
      JobOutcome.completed(),
      Option.none(),
      "2026-10-16T12:06:00Z",
      resolved,
    );
    expect(failureOf(twice)).toBe("state: no unfinished job 'police-pass2'");
  });
});

describe("do-driver job command parsing", () => {
  test("job-start parses without a budget", () => {
    const parsed = Ops.parseDriverOp(["job-start", "p1", "Pass 1", "police"]);
    expect(Result.isSuccess(parsed)).toBe(true);
    if (Result.isSuccess(parsed)) {
      expect(parsed.success._tag).toBe("DriverJobStart");
      if (parsed.success._tag === "DriverJobStart") {
        expect(parsed.success.id).toBe("p1");
        expect(parsed.success.name).toBe("Pass 1");
        expect(wire(parsed.success.step)).toBe("police");
        expect(Option.isNone(parsed.success.budgetMinutes)).toBe(true);
      }
    }
  });

  test("budgetMinutes parses", () => {
    const parsed = Ops.parseDriverOp([
      "job-start",
      "p1",
      "Pass 1",
      "police",
      "10",
    ]);
    expect(Result.isSuccess(parsed)).toBe(true);
    if (Result.isSuccess(parsed)) {
      expect(parsed.success._tag).toBe("DriverJobStart");
      if (parsed.success._tag === "DriverJobStart") {
        expect(Option.isSome(parsed.success.budgetMinutes)).toBe(true);
        if (Option.isSome(parsed.success.budgetMinutes)) {
          expect(parsed.success.budgetMinutes.value).toBe(10);
        }
      }
    }
  });

  for (const text of ["0", "121", "12.5", "abc"]) {
    test(`budgetMinutes rejects ${text}`, () => {
      const parsed = Ops.parseDriverOp([
        "job-start",
        "p1",
        "Pass",
        "police",
        text,
      ]);
      expect(Result.isFailure(parsed)).toBe(true);
      if (Result.isFailure(parsed)) {
        expect(parsed.failure.message).toBe(
          "job-start: budgetMinutes must be an integer between 1 and 120",
        );
      }
    });
  }

  test("job-start requires an id", () => {
    const parsed = Ops.parseDriverOp(["job-start", "", "Pass", "police"]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) {
      expect(parsed.failure.message).toBe("id required");
    }
  });

  test("job-start requires a name", () => {
    const parsed = Ops.parseDriverOp(["job-start", "p1", "", "police"]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) {
      expect(parsed.failure.message).toBe("name required");
    }
  });

  test("job-start validates the step vocabulary", () => {
    const parsed = Ops.parseDriverOp(["job-start", "p1", "Pass", "reserch"]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) {
      expect(parsed.failure.code).toBe(2);
    }
  });

  test("job-end parses a bare outcome", () => {
    const parsed = Ops.parseDriverOp(["job-end", "p1", "completed"]);
    expect(Result.isSuccess(parsed)).toBe(true);
    if (Result.isSuccess(parsed)) {
      expect(parsed.success._tag).toBe("DriverJobEnd");
      if (parsed.success._tag === "DriverJobEnd") {
        expect(parsed.success.id).toBe("p1");
        expect(wire(parsed.success.outcome)).toBe("completed");
        expect(Option.isNone(parsed.success.verification)).toBe(true);
      }
    }
  });

  test("job-end keeps the verification", () => {
    const parsed = Ops.parseDriverOp([
      "job-end",
      "p1",
      "escalated",
      "specs verified",
    ]);
    expect(Result.isSuccess(parsed)).toBe(true);
    if (Result.isSuccess(parsed)) {
      expect(parsed.success._tag).toBe("DriverJobEnd");
      if (parsed.success._tag === "DriverJobEnd") {
        expect(wire(parsed.success.outcome)).toBe("escalated");
        expect(Option.isSome(parsed.success.verification)).toBe(true);
        if (Option.isSome(parsed.success.verification)) {
          expect(parsed.success.verification.value).toBe("specs verified");
        }
      }
    }
  });

  test("job-end accepts cancelled", () => {
    const parsed = Ops.parseDriverOp(["job-end", "p1", "cancelled"]);
    expect(Result.isSuccess(parsed)).toBe(true);
    if (Result.isSuccess(parsed)) {
      expect(parsed.success._tag).toBe("DriverJobEnd");
      if (parsed.success._tag === "DriverJobEnd") {
        expect(wire(parsed.success.outcome)).toBe("cancelled");
      }
    }
  });

  test("job-end accepts failed", () => {
    const parsed = Ops.parseDriverOp(["job-end", "p1", "failed"]);
    expect(Result.isSuccess(parsed)).toBe(true);
    if (Result.isSuccess(parsed)) {
      expect(parsed.success._tag).toBe("DriverJobEnd");
      if (parsed.success._tag === "DriverJobEnd") {
        expect(wire(parsed.success.outcome)).toBe("failed");
      }
    }
  });

  test("job-end validates the outcome", () => {
    const parsed = Ops.parseDriverOp(["job-end", "p1", "finished"]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) {
      expect(parsed.failure.message).toBe(
        "do-driver: invalid outcome 'finished' (completed|failed|cancelled|escalated)",
      );
    }
  });

  test("job-end requires an outcome", () => {
    const parsed = Ops.parseDriverOp(["job-end", "p1"]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) {
      expect(parsed.failure.message).toBe(
        "outcome required (completed|failed|cancelled|escalated)",
      );
    }
  });

  test("job-start rejects a trailing operand", () => {
    const parsed = Ops.parseDriverOp([
      "job-start",
      "p1",
      "Pass",
      "police",
      "10",
      "20",
    ]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) {
      expect(parsed.failure.code).toBe(1);
      expect(parsed.failure.message).toBe("job-start: unexpected operand '20'");
    }
  });

  test("job-end rejects a trailing operand", () => {
    const parsed = Ops.parseDriverOp([
      "job-end",
      "p1",
      "escalated",
      "specs verified",
      "surplus",
    ]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) {
      expect(parsed.failure.code).toBe(1);
      expect(parsed.failure.message).toBe(
        "job-end: unexpected operand 'surplus'",
      );
    }
  });

  test("job-start rejects an empty trailing operand", () => {
    const parsed = Ops.parseDriverOp([
      "job-start",
      "p1",
      "Pass",
      "police",
      "10",
      "",
    ]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) {
      expect(parsed.failure.code).toBe(1);
      expect(parsed.failure.message).toBe("job-start: unexpected operand ''");
    }
  });

  test("job-end rejects an empty trailing operand", () => {
    const parsed = Ops.parseDriverOp([
      "job-end",
      "p1",
      "escalated",
      "specs verified",
      "",
    ]);
    expect(Result.isFailure(parsed)).toBe(true);
    if (Result.isFailure(parsed)) {
      expect(parsed.failure.code).toBe(1);
      expect(parsed.failure.message).toBe("job-end: unexpected operand ''");
    }
  });
});
