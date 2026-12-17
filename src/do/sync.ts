// Sync workflow operation (ported from Agency.Scripts.Do.Sync): fetch,
// inspect, resolve base, record the sync step, and persist state.

import { Effect } from "effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import type { WorkflowContext } from "./context.js";
import * as Forge from "./forge.js";
import { nowIso } from "./iso.js";
import * as Outcome from "./outcome.js";
import { errorText, failText, failWithCode } from "./outcome.js";
import * as Results from "./results.js";
import * as State from "./state.js";
import type { StateStore } from "./state-store.js";
import * as Vcs from "./vcs.js";
import { StepName, StepStatus, WorkflowStatus } from "../vocabularies.js";

/** Parsed sync flags: VCS opt-out, explicit base, and stack policy. */
export type SyncOptions = {
  noVcs: boolean;
  base: Option.Option<string>;
  stack: boolean;
};

/** Fetch, inspect, resolve the base, record the sync step, and persist state. */
export function run(
  context: WorkflowContext,
  options: SyncOptions,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const startedAt = yield* Effect.sync(nowIso);
    const fetched = yield* fetchPhase(context, options.noVcs);
    if (Result.isFailure(fetched)) {
      return yield* failSync(context, fetched.failure);
    }
    const phases = fetched.success;
    const inspected = options.noVcs ? null : yield* Vcs.inspectDirty(context);
    if (inspected !== null && Vcs.Dirty.$is("InspectionFailed")(inspected)) {
      return yield* failSync(
        context,
        Outcome.append(phaseOutput(phases), inspected.outcome),
      );
    }
    const resolvedContext = yield* resolveContext(context, options, startedAt);
    if (Result.isFailure(resolvedContext)) {
      return yield* failSync(context, resolvedContext.failure);
    }
    const resolved = yield* basePhase(
      context,
      options,
      resolvedContext.success,
    );
    if (Result.isFailure(resolved)) {
      return yield* failSync(context, resolved.failure);
    }
    const base = resolved.success;
    const dirtyWarning: Outcome.OpOutcome =
      inspected !== null && Vcs.Dirty.$is("DirtyDetected")(inspected)
        ? Outcome.failure(
            0,
            "Dirty tree detected. Continuing will create a fresh branch on top of these changes. If you wanted the agent to extend your WIP in place without touching git, re-run with --no-vcs.\n",
          )
        : Outcome.success;
    const protocol = yield* recordPhase(context, options, startedAt, base);
    return Outcome.append(
      Outcome.append(phaseOutput(phases), dirtyWarning),
      protocol,
    );
  });
}

type FetchPhase = {
  quietFetch: Outcome.OpOutcome;
  quietRefresh: Outcome.OpOutcome;
  forwarded: Outcome.OpOutcome;
};

function fetchPhase(
  context: WorkflowContext,
  noVcs: boolean,
): Effect.Effect<
  Result.Result<FetchPhase, Outcome.OpOutcome>,
  never,
  StateStore
> {
  return Effect.gen(function* () {
    if (noVcs) {
      return Result.succeed({
        quietFetch: Outcome.success,
        quietRefresh: Outcome.success,
        forwarded: Outcome.success,
      });
    }
    const fetched = yield* Vcs.fetchValue(context);
    const quietFetch = quietResult(fetched);
    if (fetched.exit !== 0) return Result.fail(quietFetch);
    const refreshed = yield* Vcs.refreshDefaultBranchValue(context);
    const quietRefresh = quietResult(refreshed);
    if (refreshed.exit !== 0) {
      return Result.fail(Outcome.append(quietFetch, quietRefresh));
    }
    const forwarded = yield* Vcs.runVcsOp(
      context,
      Vcs.VcsOp.FastForwardIfSafe(),
    );
    if (forwarded.exit !== 0) {
      return Result.fail(
        Outcome.append(Outcome.append(quietFetch, quietRefresh), forwarded),
      );
    }
    return Result.succeed({ quietFetch, quietRefresh, forwarded });
  });
}

function phaseOutput(phase: FetchPhase): Outcome.OpOutcome {
  return Outcome.append(
    Outcome.append(phase.quietFetch, phase.quietRefresh),
    phase.forwarded,
  );
}

function failSync(
  context: WorkflowContext,
  outcome: Outcome.OpOutcome,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const existing = yield* State.readState(context);
    if (Result.isFailure(existing)) {
      return Outcome.append(
        outcome,
        failText(
          `sync: unable to read state while recording failure: ${existing.failure}`,
        ),
      );
    }
    if (Option.isNone(existing.success)) {
      // Sync can fail before it creates state, leaving nothing to mark failed.
      return outcome;
    }
    const written = yield* Effect.catchDefect(
      Effect.map(
        State.writeState(
          context,
          State.finishWorkflow(WorkflowStatus.failed(), existing.success.value),
        ),
        (): Result.Result<void, string> => Result.succeed(undefined),
      ),
      (error): Effect.Effect<Result.Result<void, string>> =>
        Effect.succeed(Result.fail(errorText(error))),
    );
    if (Result.isFailure(written)) {
      return Outcome.append(
        outcome,
        failText(`sync: unable to mark workflow as failed: ${written.failure}`),
      );
    }
    return outcome;
  });
}

function resolveContext(
  context: WorkflowContext,
  options: SyncOptions,
  startedAt: string,
): Effect.Effect<
  Result.Result<State.State, Outcome.OpOutcome>,
  never,
  StateStore
> {
  return Effect.gen(function* () {
    const initial = yield* State.readState(context);
    if (Result.isFailure(initial)) {
      return Result.fail(failText(`sync: ${initial.failure}`));
    }
    const state0 = Option.getOrElse(initial.success, () =>
      State.initState(startedAt),
    );
    const state1 = putSyncFields(context, options.noVcs, state0);
    if (Result.isFailure(state1)) {
      return Result.fail(failText(`sync: ${state1.failure}`));
    }
    return Result.succeed(state1.success);
  });
}

type SyncBase = {
  state: State.State;
  branch: string;
  defaultRef: string;
  base: string;
};

// --no-vcs has no branch or revision to resolve, but downstream workflow gates
// require sync to persist a non-empty base before they skip VCS work.
function noVcsBase(
  state1: State.State,
): Result.Result<SyncBase, Outcome.OpOutcome> {
  const state2 = State.setField("base", State.noVcsBaseValue, state1);
  if (Result.isFailure(state2)) {
    return Result.fail(failText(`sync: ${state2.failure}`));
  }
  return Result.succeed({
    state: state2.success,
    branch: State.noVcsBaseValue,
    defaultRef: State.noVcsBaseValue,
    base: State.noVcsBaseValue,
  });
}

function basePhase(
  context: WorkflowContext,
  options: SyncOptions,
  state1: State.State,
): Effect.Effect<
  Result.Result<SyncBase, Outcome.OpOutcome>,
  never,
  StateStore
> {
  if (options.noVcs) return Effect.succeed(noVcsBase(state1));
  return Effect.gen(function* () {
    const branchResult = yield* Vcs.headRevisionValue(context);
    const defaultResult = yield* Vcs.defaultBranchValue(context);
    if (branchResult.code !== 0) {
      return Result.fail(Vcs.renderValue(branchResult));
    }
    if (defaultResult.code !== 0) {
      return Result.fail(Vcs.renderValue(defaultResult));
    }
    const baseResult = yield* resolveSyncBase(
      options,
      defaultResult.value,
      context,
    );
    if (Result.isFailure(baseResult)) {
      return Result.fail(failWithCode(2, baseResult.failure));
    }
    const base = baseResult.success;
    const state2 = State.setField("base", base, state1);
    if (Result.isFailure(state2)) {
      return Result.fail(failText(`sync: ${state2.failure}`));
    }
    return Result.succeed({
      state: state2.success,
      branch: branchResult.value,
      defaultRef: defaultResult.value,
      base,
    });
  });
}

function recordPhase(
  context: WorkflowContext,
  options: SyncOptions,
  startedAt: string,
  resolved: SyncBase,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const completed = yield* Effect.sync(nowIso);
    const contextWithBase: WorkflowContext = {
      ...context,
      base: resolved.base,
    };
    const fetchState = options.noVcs ? "fetch skipped" : "fetch ok";
    const step: State.Step = {
      name: StepName.sync(),
      status: StepStatus.passed(),
      verification: `${fetchState}; vcs=${Vcs.vcsName(context.vcs)}; forge=${Forge.forgeName(context.forge)}; noVcs=${options.noVcs}; base=${resolved.base}`,
      startedAt,
      completedAt: completed,
      reason: Option.none(),
    };
    const appended = State.appendStep(step, resolved.state);
    if (Result.isFailure(appended)) {
      return failText(appended.failure);
    }
    const updated = appended.success;
    yield* State.writeState(context, updated);
    return Outcome.withStdout(
      `vcs=${Vcs.vcsName(contextWithBase.vcs)}\n` +
        `forge=${Forge.forgeName(contextWithBase.forge)}\n` +
        `branch=${resolved.branch}\n` +
        `defaultBranch=${resolved.defaultRef}\n` +
        `base=${resolved.base}\n`,
    );
  });
}

function quietResult(result: Outcome.OpOutcome): Outcome.OpOutcome {
  if (Outcome.Output.$is("Passthrough")(result.output)) return result;
  const output = result.output.output;
  return {
    exit: result.exit,
    value: null,
    output: Outcome.Output.Captured({
      output: {
        stdout: "",
        stderr: output.stderr,
        stderrFirst: output.stderr !== "",
      },
    }),
  };
}

function putSyncFields(
  context: WorkflowContext,
  noVcs: boolean,
  state: State.State,
): Result.Result<State.State, string> {
  const withVcs = State.setField("vcs", Vcs.vcsName(context.vcs), state);
  if (Result.isFailure(withVcs)) return withVcs;
  const withForge = State.setField(
    "forge",
    Forge.forgeName(context.forge),
    withVcs.success,
  );
  if (Result.isFailure(withForge)) return withForge;
  const withNoVcs = State.setField("noVcs", noVcs, withForge.success);
  if (Result.isFailure(withNoVcs)) return withNoVcs;
  return Results.putCapabilities(context.forge, withNoVcs.success);
}

function resolveSyncBase(
  options: SyncOptions,
  defaultRef: string,
  context: WorkflowContext,
): Effect.Effect<Result.Result<string, string>, never, StateStore> {
  if (Option.isSome(options.base)) {
    const requested = options.base.value;
    return Effect.gen(function* () {
      const valid = yield* Vcs.validateBase(context, requested);
      return Result.isFailure(valid)
        ? Result.fail(`sync: invalid --base '${requested}': ${valid.failure}`)
        : Result.succeed(requested);
    });
  }
  if (options.stack) {
    return Effect.gen(function* () {
      const current = yield* Vcs.currentBranchValue(context);
      if (current.code !== 0) {
        return Result.fail(
          current.stderr === ""
            ? "sync: unable to resolve current branch"
            : current.stderr.trim(),
        );
      }
      if (
        current.value === "" ||
        current.value === defaultRef ||
        current.value === "HEAD"
      ) {
        return noFeatureBranch(current.value, defaultRef);
      }
      const atDefault = yield* Vcs.currentAtDefault(context, defaultRef);
      if (Result.isFailure(atDefault)) {
        return Result.fail(
          `sync: unable to compare current branch with default: ${atDefault.failure}`,
        );
      }
      return atDefault.success
        ? noFeatureBranch(current.value, defaultRef)
        : Result.succeed(current.value);
    });
  }
  return Effect.succeed(Result.succeed(defaultRef));
}

function noFeatureBranch(
  current: string,
  defaultRef: string,
): Result.Result<string, string> {
  return Result.fail(
    "sync: --stack found no feature branch to stack onto\n" +
      "       current branch is '" +
      (current === ""
        ? "<none>"
        : `${current}' (default is '${defaultRef}').\n` +
          "       checkout the feature branch first, or pass --base <branch> explicitly."),
  );
}
