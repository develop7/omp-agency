// VCS operation algebra and dispatch (ported from Agency.Scripts.Do.Vcs).
// Computed output is returned to the adapter; only explicitly pass-through
// commands inherit the adapter streams.

import { Data, Effect } from "effect";
import * as Match from "effect/Match";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import {
  VcsKind,
  WorkflowStatus,
  parseVcsKind,
  wire,
} from "../vocabularies.js";
import * as Args from "./args.js";
import * as Binaries from "./binaries.js";
import type { WorkflowContext } from "./context.js";
import * as Outcome from "./outcome.js";
import * as State from "./state.js";
import type { StateStore } from "./state-store.js";
import * as Sys from "./sys.js";

// A VCS query keeps its process status alongside the normalized value.
export type VcsValue = {
  code: number;
  value: string;
  stdout: string;
  stderr: string;
};

// Clean requires a successful inspection of a detected VCS.
export type DirtyState = Data.TaggedEnum<{
  Clean: {};
  DirtyDetected: {};
  NoVcsDetected: {};
  InspectionFailed: { readonly outcome: Outcome.OpOutcome };
}>;
/** Constructor bundle for {@link DirtyState} tagged values. */
export const Dirty = Data.taggedEnum<DirtyState>();

type Remote = {
  name: string;
  url: string;
};

// The VCS backend strategy: the single receptacle for git-vs-jj command and
// ref semantics. Every method assumes its backend is selected; the per-op
// `unknown` policy lives at the call site so no operation inherits another's.
type VcsStrategy = {
  readonly fetch: (
    context: WorkflowContext,
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly refreshDefault: (
    context: WorkflowContext,
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly fastForward: (
    context: WorkflowContext,
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly headRevision: (context: WorkflowContext) => Effect.Effect<VcsValue>;
  readonly defaultBranch: (context: WorkflowContext) => Effect.Effect<VcsValue>;
  readonly currentBranch: (context: WorkflowContext) => Effect.Effect<VcsValue>;
  readonly currentAtDefault: (
    context: WorkflowContext,
    base: string,
  ) => Effect.Effect<Result.Result<boolean, string>>;
  readonly validateBase: (
    context: WorkflowContext,
    base: string,
  ) => Effect.Effect<Result.Result<void, string>>;
  readonly workingCopy: (
    context: WorkflowContext,
  ) => Effect.Effect<Sys.ExecResult>;
  readonly diffRange: (
    context: WorkflowContext,
    base: string,
    paths: string[],
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly diffNames: (
    context: WorkflowContext,
    base: string,
    paths: string[],
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly diffStat: (
    context: WorkflowContext,
    base: string,
    paths: string[],
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly newFiles: (
    context: WorkflowContext,
    base: string,
    paths: string[],
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly logRange: (
    context: WorkflowContext,
    base: string,
    paths: string[],
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly headCommitSha: (
    context: WorkflowContext,
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly logHead: (
    context: WorkflowContext,
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly branch: (
    context: WorkflowContext,
    base: string,
    name: string,
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly validateDirty: (
    context: WorkflowContext,
    files: string[],
  ) => Effect.Effect<Result.Result<void, string>>;
  readonly commit: (
    context: WorkflowContext,
    message: string,
    files: string[],
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly push: (
    context: WorkflowContext,
    ref: string | null,
  ) => Effect.Effect<Outcome.OpOutcome>;
  readonly remoteEntries: (
    context: WorkflowContext,
  ) => Effect.Effect<Result.Result<Remote[], string>>;
};

// The complete vcs-op command algebra. Arguments that are paths are kept
// verbatim so git/jj receive the same path list as the shell adapter.
export type VcsOp = Data.TaggedEnum<{
  Detect: {};
  Fetch: {};
  RemoteUrl: {};
  HeadRevision: {};
  HeadCommitSha: {};
  DefaultBranch: {};
  CurrentBranch: {};
  Base: {};
  Dirty: {};
  WorkingCopyStatus: {};
  DiffRange: { readonly paths: string[] };
  DiffNames: { readonly paths: string[] };
  DiffStat: { readonly paths: string[] };
  NewFiles: { readonly paths: string[] };
  LogRange: { readonly paths: string[] };
  LogHead: {};
  Branch: { readonly name: string };
  Commit: { readonly message: string; readonly paths: string[] };
  Push: { readonly ref: string | null };
  FixCommit: { readonly message: string; readonly paths: string[] };
  RefreshDefaultBranch: {};
  FastForwardIfSafe: {};
}>;
/** Constructor bundle for {@link VcsOp} tagged values. */
export const VcsOp = Data.taggedEnum<VcsOp>();

const operationNames = [
  "detect",
  "fetch",
  "remote-url",
  "head-revision",
  "head-commit-sha",
  "default-branch",
  "current-branch",
  "base",
  "dirty",
  "working-copy-status",
  "diff-range",
  "diff-names",
  "diff-stat",
  "new-files",
  "log-range",
  "log-head",
  "branch",
  "commit",
  "push",
  "fix-commit",
  "refresh-default-branch",
  "fast-forward-if-safe",
];

const availableOps = operationNames.join(", ");

/** Canonical VCS name, with `unknown` preserved. */
export function vcsName(kind: VcsKind): string {
  return wire(kind);
}

// Resolve a VCS from already-read inputs. The order is part of the shell
// compatibility contract and is kept in one pure decision function.
export function detectVcs(
  override: string | null,
  fromState: string | null,
  jjPresent: boolean,
  gitPresent: boolean,
): VcsKind {
  if (override !== null) return parseVcsKind(override);
  if (fromState !== null) return parseVcsKind(fromState);
  if (jjPresent) return VcsKind.jj();
  if (gitPresent) return VcsKind.git();
  return VcsKind.unknown();
}

/** Parse a vcs-op command into its typed operation. */
export function parseVcsOp(args: string[]): Result.Result<VcsOp, string> {
  const required = Args.requiredNonEmpty(args);
  if (required === undefined) return Result.fail(unknownOperation(""));
  const { value: name, rest } = required;
  if (!operationNames.includes(name))
    return Result.fail(unknownOperation(name));
  switch (name) {
    case "detect":
      return Result.succeed(VcsOp.Detect());
    case "fetch":
      return Result.succeed(VcsOp.Fetch());
    case "remote-url":
      return Result.succeed(VcsOp.RemoteUrl());
    case "head-revision":
      return Result.succeed(VcsOp.HeadRevision());
    case "head-commit-sha":
      return Result.succeed(VcsOp.HeadCommitSha());
    case "default-branch":
      return Result.succeed(VcsOp.DefaultBranch());
    case "current-branch":
      return Result.succeed(VcsOp.CurrentBranch());
    case "base":
      return Result.succeed(VcsOp.Base());
    case "dirty":
      return Result.succeed(VcsOp.Dirty());
    case "working-copy-status":
      return Result.succeed(VcsOp.WorkingCopyStatus());
    case "diff-range":
      return Result.succeed(VcsOp.DiffRange({ paths: rest }));
    case "diff-names":
      return Result.succeed(VcsOp.DiffNames({ paths: rest }));
    case "diff-stat":
      return Result.succeed(VcsOp.DiffStat({ paths: rest }));
    case "new-files":
      return Result.succeed(VcsOp.NewFiles({ paths: rest }));
    case "log-range":
      return Result.succeed(VcsOp.LogRange({ paths: rest }));
    case "log-head":
      return Result.succeed(VcsOp.LogHead());
    case "branch": {
      const branchName = Args.requiredNonEmpty(rest);
      if (branchName === undefined) {
        return Result.fail("vcs-op branch: branch name required");
      }
      return Result.succeed(VcsOp.Branch({ name: branchName.value }));
    }
    case "commit": {
      const message = Args.requiredNonEmpty(rest);
      if (message === undefined) {
        return Result.fail("vcs-op commit: commit message required");
      }
      return Result.succeed(
        VcsOp.Commit({ message: message.value, paths: message.rest }),
      );
    }
    case "push":
      return Result.succeed(VcsOp.Push({ ref: nonEmptyHead(rest) }));
    case "fix-commit": {
      const message = Args.requiredNonEmpty(rest);
      if (message === undefined) {
        return Result.fail("vcs-op fix-commit: commit message required");
      }
      return Result.succeed(
        VcsOp.FixCommit({ message: message.value, paths: message.rest }),
      );
    }
    case "refresh-default-branch":
      return Result.succeed(VcsOp.RefreshDefaultBranch());
    case "fast-forward-if-safe":
      return Result.succeed(VcsOp.FastForwardIfSafe());
    default:
      return Result.fail(unknownOperation(name));
  }
}

function unknownOperation(name: string): string {
  return "vcs-op: unknown operation '" + name + "'\nAvailable: " + availableOps;
}

function nonEmptyHead(values: string[]): string | null {
  if (values.length === 0) return null;
  return Args.nonEmpty(values[0]!) ?? null;
}

// Run one VCS operation against one resolved workflow context.
export const runVcsOp = Effect.fn("Vcs.runVcsOp")(function* (
  context: WorkflowContext,
  operation: VcsOp,
): Effect.fn.Return<Outcome.OpOutcome, never, StateStore> {
  return yield* Match.valueTags(operation, {
    Detect: () =>
      Effect.succeed(
        Outcome.withValue(
          vcsName(context.vcs),
          Outcome.withStdout(vcsName(context.vcs) + "\n"),
        ),
      ),
    Fetch: () => fetchValue(context),
    RemoteUrl: () => Effect.map(remoteUrlResult(context), renderValue),
    HeadRevision: () => Effect.map(headRevisionValue(context), renderValue),
    HeadCommitSha: () => headCommitShaValue(context),
    DefaultBranch: () => Effect.map(defaultBranchValue(context), renderValue),
    CurrentBranch: () => Effect.map(currentBranchValue(context), renderValue),
    Base: () => resolveBase(context),
    Dirty: () => dirty(context),
    WorkingCopyStatus: () =>
      Effect.map(workingCopyResult(context), Outcome.fromExec),
    DiffRange: (op) => diffRange(context, op.paths),
    DiffNames: (op) => diffNames(context, op.paths),
    DiffStat: (op) => diffStat(context, op.paths),
    NewFiles: (op) => newFiles(context, op.paths),
    LogRange: (op) => logRange(context, op.paths),
    LogHead: () => logHead(context),
    Branch: (op) => branch(context, op.name),
    Commit: (op) => commit(context, op.message, op.paths),
    Push: (op) => push(context, op.ref),
    FixCommit: (op) => fixCommit(context, op.message, op.paths),
    RefreshDefaultBranch: () => refreshDefaultBranchValue(context),
    FastForwardIfSafe: () => fastForwardIfSafe(context),
  });
});

// Fetch only the selected workflow remote. Origin is preferred; a lone
// non-origin remote is accepted, while an ambiguous remote set is rejected.
export const fetchValue = Effect.fn("Vcs.fetchValue")(function* (
  context: WorkflowContext,
): Effect.fn.Return<Outcome.OpOutcome> {
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return yield* Effect.succeed(noVcsOutcome);
  return yield* strategy.fetch(context);
});

function gitFetch(context: WorkflowContext): Effect.Effect<Outcome.OpOutcome> {
  return withRemote(context, (remote) =>
    capturedCommand(Binaries.git, ["fetch", remote], context),
  );
}

function jjFetch(context: WorkflowContext): Effect.Effect<Outcome.OpOutcome> {
  return withRemote(context, (remote) =>
    capturedCommand(Binaries.jj, ["git", "fetch", "--remote", remote], context),
  );
}

// Refresh remote HEAD only when Git has a selected remote.
export const refreshDefaultBranchValue = Effect.fn(
  "Vcs.refreshDefaultBranchValue",
)(function* (context: WorkflowContext): Effect.fn.Return<Outcome.OpOutcome> {
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return yield* Effect.succeed(Outcome.success);
  return yield* strategy.refreshDefault(context);
});

function jjRefreshDefault(
  _context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.succeed(Outcome.success);
}

function jjFastForward(
  _context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.succeed(Outcome.success);
}

function gitRefreshDefault(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome> {
  return withRemote(context, (remote) =>
    capturedCommand(
      Binaries.git,
      ["remote", "set-head", remote, "--auto"],
      context,
    ),
  );
}

function fastForwardIfSafe(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome> {
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return Effect.succeed(Outcome.success);
  return strategy.fastForward(context);
}

function gitFastForward(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const upstream = yield* Sys.execAt(context.stateDir, Binaries.git, [
      "rev-parse",
      "--abbrev-ref",
      "@{u}",
    ]);
    if (upstream.code !== 0) {
      return noUpstream(upstream)
        ? Outcome.success
        : Outcome.fromExec(upstream);
    }
    const upstreamName = upstream.stdout.trim();
    if (upstreamName === "") return Outcome.success;
    const behind = yield* Sys.execAt(context.stateDir, Binaries.git, [
      "rev-list",
      "--count",
      "HEAD.." + upstreamName,
    ]);
    if (behind.code !== 0) return Outcome.fromExec(behind);
    const ahead = yield* Sys.execAt(context.stateDir, Binaries.git, [
      "rev-list",
      "--count",
      upstreamName + "..HEAD",
    ]);
    if (ahead.code !== 0) return Outcome.fromExec(ahead);
    const behindCount = parseIntStrict(behind.stdout.trim());
    const aheadCount = parseIntStrict(ahead.stdout.trim());
    if (behindCount !== null && aheadCount !== null) {
      if (behindCount > 0 && aheadCount === 0) {
        return yield* capturedCommand(
          Binaries.git,
          ["pull", "--ff-only"],
          context,
        );
      }
      return Outcome.success;
    }
    return failureLines([
      "vcs-op: unable to parse git rev-list counts",
      "        HEAD.." + upstreamName + ": " + behind.stdout.trim(),
      "        " + upstreamName + "..HEAD: " + ahead.stdout.trim(),
    ]);
  });
}

function parseIntStrict(value: string): number | null {
  if (!/^-?[0-9]+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed >= -2147483648 && parsed <= 2147483647 ? parsed : null;
}

function noUpstream(result: Sys.ExecResult): boolean {
  const message = result.stderr.trim();
  return (
    result.stdout.trim() === "" &&
    (message.includes("no upstream") ||
      message.includes("does not point to a branch"))
  );
}

// The sync invocations that resolve a base. One owner: both missing-base
// diagnostics render their remediation from these forms.
const baseSyncForms = {
  explicit: 'agency_driver({ op: "sync", noVcs: false, base: "<target>" })',
  stack: 'agency_driver({ op: "sync", noVcs: false, stack: true })',
  default: 'agency_driver({ op: "sync", noVcs: false })',
};

// Read the persisted base from the context resolved by the adapter.
function resolveBase(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  if (context.base !== undefined) {
    const value = context.base;
    return Effect.succeed(
      Outcome.withValue(value, Outcome.withStdout(value + "\n")),
    );
  }
  return Effect.gen(function* () {
    const stateResult = yield* State.readState(context);
    if (Result.isFailure(stateResult)) {
      return failureLines([
        "vcs-op: base is not set and workflow state could not be read: " +
          stateResult.failure,
        "        Resolve the reported state-read error before choosing a run or base.",
      ]);
    }
    const state = stateResult.success;
    if (Option.isNone(state)) {
      return failureLines([
        "vcs-op: base is not set and there is no initialized workflow run.",
        '        Choose noVcs=true with agency_driver({ op: "init", noVcs: true }) or noVcs=false with agency_driver({ op: "init", noVcs: false }), then sync.',
        "        No base or selector can be inferred here.",
      ]);
    }
    if (!WorkflowStatus.$is("running")(state.value.status)) {
      return failureLines([
        "vcs-op: base is not set and this workflow run is not running.",
        "        Choose or resume a run before syncing; no base or run is inferred or written by vcs-op.",
      ]);
    }
    const noVcs = State.stateGetJson("noVcs", state.value);
    if (Option.isSome(noVcs) && noVcs.value === true) {
      return failureLines([
        "vcs-op: base is not set; this run selected noVcs=true.",
        '        Complete or retry sync with agency_driver({ op: "sync", noVcs: true }).',
      ]);
    }
    if (Option.isSome(noVcs) && noVcs.value === false) {
      return failureLines([
        "vcs-op: base is not set; this run selected noVcs=false.",
        "        Sync did not persist a base. The intended selector (--base, --stack, or default) is not recorded, so choose it rather than assuming the default.",
        "        Explicit base: " + baseSyncForms.explicit,
        "        Stack: " + baseSyncForms.stack,
        "        Default: " + baseSyncForms.default,
      ]);
    }
    return failureLines([
      "vcs-op: base is not set and this run has no valid noVcs choice.",
      "        Choose noVcs=true or false and the intended base selector before syncing; repair the missing or invalid persisted choice.",
    ]);
  });
}

// Forge and VCS mutations consume one remote-selection policy: origin when
// present, otherwise exactly one configured remote. Multiple non-origin
// remotes are ambiguous and never selected by position.
export const remoteUrlValue = Effect.fn("Vcs.remoteUrlValue")(function* (
  context: WorkflowContext,
): Effect.fn.Return<Result.Result<string, string>> {
  const result = yield* remoteUrlResult(context);
  if (result.code === 0) return Result.succeed(result.value);
  return Result.fail(
    result.stderr === ""
      ? "vcs-op: unable to read remote URL"
      : result.stderr.trim(),
  );
});

function remoteUrlResult(context: WorkflowContext): Effect.Effect<VcsValue> {
  return Effect.gen(function* () {
    const entries = yield* remoteEntries(context);
    if (Result.isFailure(entries)) return failureValue(entries.failure);
    const selected = selectRemote(entries.success);
    if (Result.isFailure(selected)) return failureValue(selected.failure);
    const remote = selected.success;
    return {
      code: 0,
      value: remote.url,
      stdout: remote.url + "\n",
      stderr: "",
    };
  });
}

// Query the current revision while retaining a failed subprocess status.
// Under jj the bookmark on @ is the head; with no bookmark there, the
// bookmark on @- (the just-described feature change) is the feature
// branch, matching currentBranchValue's --stack semantics.
export const headRevisionValue = Effect.fn("Vcs.headRevisionValue")(function* (
  context: WorkflowContext,
): Effect.fn.Return<VcsValue> {
  const strategy = strategyFor(context.vcs);
  if (strategy === null) {
    return {
      code: 1,
      value: "",
      stdout: "",
      stderr: "vcs-op: no VCS detected\n",
    };
  }
  return yield* strategy.headRevision(context);
});

function gitHeadRevision(context: WorkflowContext): Effect.Effect<VcsValue> {
  return Effect.gen(function* () {
    const result = yield* Sys.execAt(context.stateDir, Binaries.git, [
      "rev-parse",
      "--abbrev-ref",
      "HEAD",
    ]);
    return valueResult(result, result.stdout.trim());
  });
}

// Resolve a real default ref; never manufacture a conventional name.
export const defaultBranchValue = Effect.fn("Vcs.defaultBranchValue")(
  function* (context: WorkflowContext): Effect.fn.Return<VcsValue> {
    const strategy = strategyFor(context.vcs);
    if (strategy === null) {
      return failureValue(
        "vcs-op: unable to resolve default branch (no VCS detected)",
      );
    }
    return yield* strategy.defaultBranch(context);
  },
);

function gitDefaultBranch(context: WorkflowContext): Effect.Effect<VcsValue> {
  return Effect.gen(function* () {
    const remote = yield* remoteName(context);
    if (Result.isSuccess(remote)) {
      const name = remote.success;
      const result = yield* Sys.execAt(context.stateDir, Binaries.git, [
        "symbolic-ref",
        "--short",
        "refs/remotes/" + name + "/HEAD",
      ]);
      const candidate = stripRemote(name, firstLine(result.stdout));
      if (result.code !== 0 || candidate === "") {
        return yield* remoteGitDefault(context, name);
      }
      const exists = yield* gitRefExists(
        context,
        "refs/remotes/" + name + "/" + candidate,
      );
      if (Result.isFailure(exists)) return failureValue(exists.failure);
      if (exists.success) return valueResult(result, candidate);
      return yield* remoteGitDefault(context, name);
    }
    return yield* localGitDefault(context);
  });
}

function jjDefaultBranch(context: WorkflowContext): Effect.Effect<VcsValue> {
  return Effect.gen(function* () {
    const remote = yield* remoteName(context);
    if (Result.isFailure(remote)) return yield* localJjDefault(context);
    const name = remote.success;
    const result = yield* Sys.execAt(context.stateDir, Binaries.jj, [
      "bookmark",
      "list",
      "--remote",
      name,
      "--template",
      'name ++ "\\n"',
    ]);
    if (result.code !== 0) return yield* localJjDefault(context);
    const known = firstKnownDefault(lines(result.stdout));
    if (known !== null) return valueResult(result, known);
    return yield* localJjDefault(context);
  });
}

// Query the branch used by sync's --stack policy, preserving failures.
export const currentBranchValue = Effect.fn("Vcs.currentBranchValue")(
  function* (context: WorkflowContext): Effect.fn.Return<VcsValue> {
    const strategy = strategyFor(context.vcs);
    if (strategy === null) {
      // Unknown is a valid empty query result for --stack: there is no branch
      // to stack onto, and the caller emits its existing guidance.
      return {
        code: 0,
        value: "",
        stdout: "",
        stderr: "",
      };
    }
    return yield* strategy.currentBranch(context);
  },
);

function gitCurrentBranch(context: WorkflowContext): Effect.Effect<VcsValue> {
  return Effect.gen(function* () {
    const result = yield* Sys.execAt(context.stateDir, Binaries.git, [
      "rev-parse",
      "--abbrev-ref",
      "HEAD",
    ]);
    return valueResult(result, result.stdout.trim());
  });
}

// The jj feature-bookmark rule, owned once: the bookmark on @, else the
// bookmark on @- (which may be the base branch). Nothing means neither
// revision carries a bookmark — callers decide what that implies for
// their contract (branch reads report empty; commit refuses; head-commit
// -sha falls back to the parent commit; push refuses a broad push).
function jjFeatureBookmark(
  context: WorkflowContext,
): Effect.Effect<Result.Result<string | null, Outcome.OpOutcome>> {
  return Effect.gen(function* () {
    const at = yield* bookmarkAt(context, "@");
    if (Result.isFailure(at)) return Result.fail(at.failure);
    if (at.success !== null) return at;
    return yield* bookmarkAt(context, "@-");
  });
}

function jjBranchValue(context: WorkflowContext): Effect.Effect<VcsValue> {
  return Effect.gen(function* () {
    const found = yield* jjFeatureBookmark(context);
    if (Result.isFailure(found)) return outcomeValue(found.failure);
    if (found.success === null) {
      return { code: 0, value: "", stdout: "", stderr: "" };
    }
    return {
      code: 0,
      value: found.success,
      stdout: found.success + "\n",
      stderr: "",
    };
  });
}

// Degraded VcsValue from a failed jj bookmark inspection: keeps the
// process status and the underlying stderr so the caller can diagnose it.
function outcomeValue(outcome: Outcome.OpOutcome): VcsValue {
  if (Outcome.Output.$is("Captured")(outcome.output)) {
    return {
      code: outcome.exit,
      value: "",
      stdout: outcome.output.output.stdout,
      stderr: outcome.output.output.stderr,
    };
  }
  return {
    code: outcome.exit,
    value: "",
    stdout: "",
    stderr: "vcs-op: unable to inspect jj bookmarks\n",
  };
}

// Compare the current revision to a resolved default semantically rather
// than treating differently named local aliases as feature branches.
export const currentAtDefault = Effect.fn("Vcs.currentAtDefault")(function* (
  context: WorkflowContext,
  base: string,
): Effect.fn.Return<Result.Result<boolean, string>> {
  const strategy = strategyFor(context.vcs);
  if (strategy === null) {
    return Result.fail("vcs-op: no VCS detected");
  }
  return yield* strategy.currentAtDefault(context, base);
});

function gitCurrentAtDefault(
  context: WorkflowContext,
  base: string,
): Effect.Effect<Result.Result<boolean, string>> {
  return Effect.gen(function* () {
    const defaultRef = yield* gitReadBase(context, base);
    if (Result.isFailure(defaultRef)) return Result.fail(defaultRef.failure);
    return yield* sameGitRevision(context, "HEAD", defaultRef.success);
  });
}

function jjCurrentAtDefault(
  context: WorkflowContext,
  base: string,
): Effect.Effect<Result.Result<boolean, string>> {
  return Effect.gen(function* () {
    const defaultRef = yield* jjResolveBase(context, base);
    if (Result.isFailure(defaultRef)) return Result.fail(defaultRef.failure);
    return yield* sameJjRevision(
      context,
      "@",
      defaultRef.success,
      "vcs-op: unable to compare current branch with default",
    );
  });
}

// Validate persisted and explicit base names against actual refs.
export const validateBase = Effect.fn("Vcs.validateBase")(function* (
  context: WorkflowContext,
  base: string,
): Effect.fn.Return<Result.Result<void, string>> {
  if (base === "") return Result.fail("base must not be empty");
  const strategy = strategyFor(context.vcs);
  if (strategy === null) {
    return Result.fail("vcs-op: no VCS detected");
  }
  return yield* strategy.validateBase(context, base);
});

function gitValidateBase(
  context: WorkflowContext,
  base: string,
): Effect.Effect<Result.Result<void, string>> {
  return Effect.map(gitReadBase(context, base), (result) =>
    Result.isSuccess(result)
      ? Result.succeed(undefined)
      : Result.fail(result.failure),
  );
}

function jjValidateBase(
  context: WorkflowContext,
  base: string,
): Effect.Effect<Result.Result<void, string>> {
  return Effect.map(jjResolveBase(context, base), (result) =>
    Result.isSuccess(result)
      ? Result.succeed(undefined)
      : Result.fail(result.failure),
  );
}

// Inspect the working copy without conflating a clean tree with a failed
// inspection. The sync operation propagates InspectionFailed unchanged.
export const inspectDirty = Effect.fn("Vcs.inspectDirty")(function* (
  context: WorkflowContext,
): Effect.fn.Return<DirtyState> {
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return Dirty.NoVcsDetected();
  const result = yield* strategy.workingCopy(context);
  if (result.code !== 0) {
    return Dirty.InspectionFailed({ outcome: Outcome.fromExec(result) });
  }
  if (result.stdout.trim() !== "") return Dirty.DirtyDetected();
  return Dirty.Clean();
});

// Share the inspection and listing query, retaining subprocess diagnostics.
function workingCopyResult(
  context: WorkflowContext,
): Effect.Effect<Sys.ExecResult> {
  const strategy = strategyFor(context.vcs);
  if (strategy === null) {
    return Effect.succeed({
      code: 1,
      stdout: "",
      stderr: "vcs-op: no VCS detected\n",
    });
  }
  return strategy.workingCopy(context);
}

function gitWorkingCopy(
  context: WorkflowContext,
): Effect.Effect<Sys.ExecResult> {
  return Effect.map(
    Sys.execAt(context.stateDir, Binaries.git, [
      "status",
      "--porcelain",
      "--untracked-files=all",
    ]),
    (result) => withWorkingCopyFallback(context, result),
  );
}

function jjWorkingCopy(
  context: WorkflowContext,
): Effect.Effect<Sys.ExecResult> {
  return Effect.map(
    Sys.execAt(context.stateDir, Binaries.jj, [
      "diff",
      "--revisions",
      "@",
      "--summary",
    ]),
    (result) => withWorkingCopyFallback(context, result),
  );
}

function withWorkingCopyFallback(
  context: WorkflowContext,
  result: Sys.ExecResult,
): Sys.ExecResult {
  if (result.code !== 0 && result.stderr.trim() === "") {
    return {
      ...result,
      stderr:
        "vcs-op: unable to inspect " + vcsName(context.vcs) + " working copy\n",
    };
  }
  return result;
}

function dirty(context: WorkflowContext): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const state = yield* inspectDirty(context);
    return Match.valueTags(state, {
      Clean: () => Outcome.withValue("clean", Outcome.withStdout("clean\n")),
      DirtyDetected: () =>
        Outcome.withValue("dirty", Outcome.withStdout("dirty\n")),
      NoVcsDetected: () =>
        Outcome.withValue("no-vcs", Outcome.withStdout("no-vcs\n")),
      InspectionFailed: (failed) => failed.outcome,
    });
  });
}

function diffRange(
  context: WorkflowContext,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  if (context.base === undefined) return resolveBase(context);
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return Effect.succeed(noVcsOutcome);
  return strategy.diffRange(context, context.base, paths);
}

function gitDiffRange(
  context: WorkflowContext,
  base: string,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return withGitReadBase(context, base, (resolved) =>
    passthroughCommand(context, Binaries.git, [
      "diff",
      resolved + "...HEAD",
      "--",
      ...paths,
    ]),
  );
}

function jjDiffRange(
  context: WorkflowContext,
  base: string,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const source = yield* jjRangeFrom(context, base);
    if (Result.isFailure(source)) return source.failure;
    // --git emits a standard unified diff; jj's default format is not
    // consumable by the unified-diff readers downstream (reviewers,
    // code-police passes). The git branch already emits unified diffs.
    return yield* passthroughCommand(context, Binaries.jj, [
      "diff",
      "--git",
      "--from",
      source.success,
      "--to",
      "@",
      "--",
      ...paths,
    ]);
  });
}

function diffNames(
  context: WorkflowContext,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  if (context.base === undefined) return resolveBase(context);
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return Effect.succeed(noVcsOutcome);
  return strategy.diffNames(context, context.base, paths);
}

function gitDiffNames(
  context: WorkflowContext,
  base: string,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return withGitReadBase(context, base, (resolved) =>
    namedPaths(context, Binaries.git, [
      "diff",
      resolved + "...HEAD",
      "--name-only",
      "-z",
      "--",
      ...paths,
    ]),
  );
}

function jjDiffNames(
  context: WorkflowContext,
  base: string,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const source = yield* jjRangeFrom(context, base);
    if (Result.isFailure(source)) return source.failure;
    return yield* namedPaths(context, Binaries.jj, [
      "diff",
      "--from",
      source.success,
      "--to",
      "@",
      "--name-only",
      "--",
      ...paths,
    ]);
  });
}

// Git's NUL-delimited path mode preserves filenames containing newlines.
// The captured adapter gets semantic paths; the CLI keeps its line-oriented
// command and inherited output unchanged.
function namedPaths(
  context: WorkflowContext,
  command: string,
  args: string[],
): Effect.Effect<Outcome.OpOutcome> {
  if (context.captureOutput) {
    return Effect.gen(function* () {
      const result = yield* Sys.execAt(context.stateDir, command, args);
      if (result.code !== 0) return Outcome.fromExec(result);
      const delimiter = command === Binaries.git ? "\x00" : "\n";
      const paths = result.stdout
        .split(delimiter)
        .filter((path) => path !== "");
      const stdout = paths.length === 0 ? "" : paths.join("\n") + "\n";
      return Outcome.withValue(paths, Outcome.withStdout(stdout));
    });
  }
  const humanArgs = args.filter((arg) => arg !== "-z");
  return passthroughCommand(context, command, humanArgs);
}

function diffStat(
  context: WorkflowContext,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  if (context.base === undefined) return resolveBase(context);
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return Effect.succeed(noVcsOutcome);
  return strategy.diffStat(context, context.base, paths);
}

function gitDiffStat(
  context: WorkflowContext,
  base: string,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return withGitReadBase(context, base, (resolved) =>
    passthroughCommand(context, Binaries.git, [
      "diff",
      resolved + "...HEAD",
      "--shortstat",
      "--",
      ...paths,
    ]),
  );
}

function jjDiffStat(
  context: WorkflowContext,
  base: string,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const source = yield* jjRangeFrom(context, base);
    if (Result.isFailure(source)) return source.failure;
    // --stat emits a histogram with a trailing total, matching the
    // shortstat shape the git branch produces behind the same op.
    return yield* passthroughCommand(context, Binaries.jj, [
      "diff",
      "--stat",
      "--from",
      source.success,
      "--to",
      "@",
      "--",
      ...paths,
    ]);
  });
}

function newFiles(
  context: WorkflowContext,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  if (context.base === undefined) return resolveBase(context);
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return Effect.succeed(noVcsOutcome);
  return strategy.newFiles(context, context.base, paths);
}

function gitNewFiles(
  context: WorkflowContext,
  base: string,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return withGitReadBase(context, base, (resolved) =>
    namedPaths(context, Binaries.git, [
      "diff",
      "--diff-filter=A",
      "--name-only",
      "-z",
      resolved + "...HEAD",
      "--",
      ...paths,
    ]),
  );
}

function jjNewFiles(
  context: WorkflowContext,
  base: string,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const source = yield* jjRangeFrom(context, base);
    if (Result.isFailure(source)) return source.failure;
    const result = yield* Sys.execAt(context.stateDir, Binaries.jj, [
      "diff",
      "--from",
      source.success,
      "--to",
      "@",
      "--summary",
      "--",
      ...paths,
    ]);
    if (result.code !== 0) return Outcome.fromExec(result);
    const added = result.stdout
      .split("\n")
      .map(addedName)
      .filter((name): name is string => name !== null);
    const stdout = added.length === 0 ? "" : added.join("\n") + "\n";
    return Outcome.withValue(added, Outcome.withStdout(stdout));
  });
}

function addedName(line: string): string | null {
  return Args.startsWith("A ", line) ? line.slice(2) : null;
}

function logRange(
  context: WorkflowContext,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  if (context.base === undefined) return resolveBase(context);
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return Effect.succeed(noVcsOutcome);
  return strategy.logRange(context, context.base, paths);
}

function gitLogRange(
  context: WorkflowContext,
  base: string,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return withGitReadBase(context, base, (resolved) =>
    passthroughCommand(context, Binaries.git, [
      "log",
      resolved + "..HEAD",
      "--oneline",
      "--",
      ...paths,
    ]),
  );
}

function jjLogRange(
  context: WorkflowContext,
  base: string,
  paths: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const source = yield* jjResolveBase(context, base);
    if (Result.isFailure(source)) return failureLine(source.failure);
    const resolved = source.success;
    const probe = yield* Sys.execAt(context.stateDir, Binaries.jj, [
      "diff",
      "--revisions",
      "@",
      "--summary",
    ]);
    if (probe.code !== 0) {
      return failureLine(
        "vcs-op: unable to inspect jj working copy for log-range",
      );
    }
    const target = probe.stdout.trim() !== "" ? "@" : "@-";
    return yield* passthroughCommand(context, Binaries.jj, [
      "log",
      "--revision",
      resolved + ".." + target,
      "--no-graph",
      "--template",
      'separate(" ", commit_id.shortest(8), change_id.shortest(8), description.first_line()) ++ "\\n"',
      "--",
      ...paths,
    ]);
  });
}

// The commit CI will run against, post-commit: the feature bookmark's
// commit — the bookmark on @, else the bookmark on @- (the just-described
// change), per jjFeatureBookmark context. With no feature bookmark at either
// revision, the fallback is @-'s commit. Fails loudly when no real
// revision is resolvable: jj's null root commit (all zeros) is not an
// identity, so a fresh repository has no CI target.
function headCommitShaJj(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const found = yield* jjFeatureBookmark(context);
    if (Result.isFailure(found)) return found.failure;
    if (found.success !== null) {
      return yield* scalarCommand(context, Binaries.jj, [
        "log",
        "--revision",
        found.success,
        "--no-graph",
        "--template",
        'commit_id ++ "\\n"',
      ]);
    }
    const parent = yield* jjCommitId(context, "@-");
    if (parent !== null) {
      return Outcome.withValue(parent, Outcome.withStdout(parent + "\n"));
    }
    return failureLine(
      "vcs-op: no resolvable CI-target revision (fresh repository with only the null root commit)",
    );
  });
}

// commit_id of a revision, Nothing when the query fails, resolves to
// several commits, or the revision is jj's null root commit (all zeros),
// which names no real change.
function jjCommitId(
  context: WorkflowContext,
  revision: string,
): Effect.Effect<string | null> {
  return Effect.gen(function* () {
    const result = yield* jjCommitIds(context, revision);
    if (Result.isSuccess(result) && result.success.length === 1) {
      return nullShaGuard(result.success[0]!);
    }
    return null;
  });
}

function nullShaGuard(sha: string): string | null {
  return isNullSha(sha) ? null : sha;
}

function isNullSha(sha: string): boolean {
  return sha.length === 40 && sha.replaceAll("0", "") === "";
}

function headCommitShaValue(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome> {
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return Effect.succeed(noVcsOutcome);
  return strategy.headCommitSha(context);
}

function logHead(context: WorkflowContext): Effect.Effect<Outcome.OpOutcome> {
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return Effect.succeed(noVcsOutcome);
  return strategy.logHead(context);
}

function gitLogHead(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome> {
  return passthroughCommand(context, Binaries.git, [
    "log",
    "--max-count=1",
    "--oneline",
  ]);
}

function jjLogHead(context: WorkflowContext): Effect.Effect<Outcome.OpOutcome> {
  return passthroughCommand(context, Binaries.jj, [
    "log",
    "--revision",
    "@-",
    "--no-graph",
    "--limit",
    "1",
    "--template",
    'separate(" ", commit_id.shortest(8), change_id.shortest(8), description.first_line()) ++ "\\n"',
  ]);
}

// The merge-base pin every range op diffs from: always a commit ID, so the
// later `jj diff --from` stays unambiguous even when the merge-base change
// is divergent (a change-ID revset errors then).
function jjRangeFrom(
  context: WorkflowContext,
  base: string,
): Effect.Effect<Result.Result<string, Outcome.OpOutcome>> {
  return Effect.gen(function* () {
    const resolved = yield* jjResolveBase(context, base);
    if (Result.isFailure(resolved)) {
      return Result.fail(failureLine(resolved.failure));
    }
    const ref = resolved.success;
    const revset = "heads(ancestors(@) & ancestors(" + ref + "))";
    const result = yield* jjCommitIds(context, revset);
    if (Result.isFailure(result)) {
      return Result.fail(
        failureLine(
          commandError(
            "vcs-op: unable to resolve merge-base for base '" + base + "'",
            result.failure,
          ),
        ),
      );
    }
    const shas = result.success;
    if (shas.length === 0) return Result.succeed(ref);
    if (shas.length === 1) return Result.succeed(shas[0]!);
    return Result.fail(
      failureLines([
        "vcs-op: merge-base for base '" +
          base +
          "' is ambiguous (heads: " +
          shas.join(", ") +
          ")",
        "        Several merge bases exist (criss-cross history); diffing would pick one silently. Reconcile the history — for example `jj rebase` — so the range has a single merge base first.",
      ]),
    );
  });
}

function branch(
  context: WorkflowContext,
  name: string,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  const validated = validateBranchName(name);
  if (Result.isFailure(validated)) {
    return Effect.succeed(failureLine(validated.failure));
  }
  if (context.base === undefined) return resolveBase(context);
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return Effect.succeed(noVcsOutcome);
  return strategy.branch(context, context.base, name);
}

function gitBranch(
  context: WorkflowContext,
  base: string,
  name: string,
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const resolved = yield* gitReadBase(context, base);
    if (Result.isFailure(resolved)) return failureLine(resolved.failure);
    return yield* passthroughCommand(context, Binaries.git, [
      "checkout",
      "-b",
      name,
      resolved.success,
    ]);
  });
}

function jjBranch(
  context: WorkflowContext,
  base: string,
  name: string,
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const parent = yield* jjResolveBase(context, base);
    if (Result.isFailure(parent)) return failureLine(parent.failure);
    const ref = parent.success;
    const createBookmark = () =>
      passthroughCommand(context, Binaries.jj, [
        "bookmark",
        "create",
        name,
        "--revision",
        "@",
      ]);
    const pickedUp = yield* jjPickedUpWork(context);
    if (Result.isFailure(pickedUp)) return failureLine(pickedUp.failure);
    if (!pickedUp.success) {
      const first = yield* passthroughCommand(context, Binaries.jj, [
        "new",
        ref,
      ]);
      if (first.exit === 0) return yield* createBookmark();
      return first;
    }
    // Picked-up work already lives in @: the fresh branch must sit on
    // top of these changes (matching the git arm's checkout -b), so the
    // bookmark attaches to the change carrying them instead of
    // `jj new` stranding them behind an empty bookmarked change.
    const atBase = yield* sameJjRevision(
      context,
      "@",
      ref,
      "vcs-op branch: unable to compare the working copy with base '" +
        ref +
        "'",
    );
    if (Result.isFailure(atBase)) return failureLine(atBase.failure);
    if (atBase.success) {
      return failureLine(
        "vcs-op branch: the picked-up working copy changes sit on the base revision '" +
          ref +
          "'; refusing to strand them or retarget the trunk",
      );
    }
    // The deleted `jj new ref` anchored every branch at the base;
    // attaching to picked-up work must keep that parentage guarantee
    // or refuse.
    const stacked = yield* sameJjRevision(
      context,
      "@-",
      ref,
      "vcs-op branch: unable to compare the picked-up working copy's parent with base '" +
        ref +
        "'",
    );
    if (Result.isFailure(stacked)) return failureLine(stacked.failure);
    if (!stacked.success) {
      return failureLine(
        "vcs-op branch: the picked-up working copy changes are not stacked on the base revision '" +
          ref +
          "'; refusing to attach the feature bookmark off-base",
      );
    }
    return yield* createBookmark();
  });
}

function commit(
  context: WorkflowContext,
  message: string,
  files: string[],
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  if (files.length === 0) {
    return Effect.succeed(
      failureLine(
        "vcs-op: at least one file required (got none — pass the files you changed)",
      ),
    );
  }
  return Effect.gen(function* () {
    const strategy = strategyFor(context.vcs);
    // No VCS still runs the dirty-file gate: every file fails the unknown
    // probe, so the caller gets the same "not dirty" diagnostic as before.
    const valid =
      strategy === null
        ? dirtyCheckResult(files)
        : yield* strategy.validateDirty(context, files);
    if (Result.isFailure(valid)) {
      return Outcome.failure(1, valid.failure + "\n");
    }
    if (strategy === null) return noVcsOutcome;
    return yield* strategy.commit(context, message, files);
  });
}

function stageThenCommit(
  context: WorkflowContext,
  message: string,
  files: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const staged = yield* passthroughCommand(context, Binaries.git, [
      "add",
      "--",
      ...files,
    ]);
    if (staged.exit !== 0) return staged;
    return yield* passthroughCommand(context, Binaries.git, [
      "commit",
      "--only",
      "--message",
      message,
      "--",
      ...files,
    ]);
  });
}

function dirtyCheckResult(bad: string[]): Result.Result<void, string> {
  if (bad.length === 0) return Result.succeed(undefined);
  return Result.fail(
    joinLines([
      "vcs-op: file(s) not dirty (not in working-copy changes): " +
        joinWithSpace(bad),
      "        The caller must pass files it actually changed.",
    ]),
  );
}

function gitValidateDirty(
  context: WorkflowContext,
  files: string[],
): Effect.Effect<Result.Result<void, string>> {
  return Effect.gen(function* () {
    const bad: string[] = [];
    for (const file of files) {
      const result = yield* Sys.execAt(context.stateDir, Binaries.git, [
        "status",
        "--porcelain",
        "--",
        file,
      ]);
      if (result.code !== 0 || result.stdout.trim() === "") bad.push(file);
    }
    return dirtyCheckResult(bad);
  });
}

function jjValidateDirty(
  context: WorkflowContext,
  files: string[],
): Effect.Effect<Result.Result<void, string>> {
  return Effect.gen(function* () {
    const bad: string[] = [];
    for (const file of files) {
      const result = yield* Sys.execAt(context.stateDir, Binaries.jj, [
        "diff",
        "--name-only",
        "--",
        file,
      ]);
      if (result.code !== 0 || result.stdout.trim() === "") bad.push(file);
    }
    return dirtyCheckResult(bad);
  });
}

function jjCommit(
  context: WorkflowContext,
  message: string,
  files: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const feature = yield* featureBookmark(context);
    if (Result.isFailure(feature)) return feature.failure;
    const bookmark = feature.success;
    const allResult = yield* Sys.execAt(context.stateDir, Binaries.jj, [
      "diff",
      "--name-only",
    ]);
    if (allResult.code !== 0) return Outcome.fromExec(allResult);
    const canonicalResults: Result.Result<string[], Outcome.OpOutcome>[] = [];
    for (const file of files) {
      const result = yield* Sys.execAt(context.stateDir, Binaries.jj, [
        "diff",
        "--name-only",
        "--",
        file,
      ]);
      canonicalResults.push(
        result.code !== 0
          ? Result.fail(Outcome.fromExec(result))
          : Result.succeed(lines(result.stdout)),
      );
    }
    const canonicalGroups: string[][] = [];
    for (const group of canonicalResults) {
      if (Result.isFailure(group)) return group.failure;
      canonicalGroups.push(group.success);
    }
    const canonical = canonicalGroups.flat();
    const allChanged = lines(allResult.stdout);
    const unrelated = allChanged.filter(
      (changed) => !canonical.some((file) => file === changed),
    );
    if (unrelated.length === 0) {
      return yield* describeAndMove(context, bookmark, message);
    }
    return yield* splitAndMove(context, bookmark, message, unrelated);
  });
}

// A jj commit only advances the feature bookmark created by `branch`.
// Refusing an absent/trunk bookmark avoids ever retargeting the base.
// A prior jj push can make the empty child immutable, leaving the feature
// bookmark on its parent. Either revision is safe unless it is the base.
function featureBookmark(
  context: WorkflowContext,
): Effect.Effect<Result.Result<string, Outcome.OpOutcome>> {
  if (context.base === undefined) {
    return Effect.succeed(
      Result.fail(
        failureLines([
          "vcs-op commit: jj requires a resolved base to protect the trunk bookmark; workflow state resolved no base.",
          "        A prior value that does not name a ref (empty, non-string, or the no-vcs sentinel) is dropped at init — set the base to the branch's PR target.",
          '        Explicit base: agency_driver({ op: "set", field: "base", value: "<target>" })',
          "        Or resolve it via sync: " +
            baseSyncForms.explicit +
            ", " +
            baseSyncForms.stack +
            ", or " +
            baseSyncForms.default +
            " for the default.",
        ]),
      ),
    );
  }
  const base = context.base;
  return Effect.gen(function* () {
    const found = yield* jjFeatureBookmark(context);
    if (Result.isFailure(found)) return Result.fail(found.failure);
    if (found.success === null) {
      return Result.fail(
        failureLine(
          "vcs-op commit: no feature bookmark at the working copy or its parent; refusing to move the trunk",
        ),
      );
    }
    if (found.success === base) {
      return Result.fail(
        failureLine(
          "vcs-op commit: refusing to move trunk bookmark '" +
            found.success +
            "'",
        ),
      );
    }
    return Result.succeed(found.success);
  });
}

function describeAndMove(
  context: WorkflowContext,
  bookmark: string,
  message: string,
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const described = yield* passthroughCommand(context, Binaries.jj, [
      "describe",
      "--message=" + message,
    ]);
    if (described.exit !== 0) return described;
    const newCode = yield* passthroughCommand(context, Binaries.jj, ["new"]);
    if (newCode.exit !== 0) return newCode;
    return yield* moveBookmark(context, bookmark, "@-");
  });
}

function splitAndMove(
  context: WorkflowContext,
  bookmark: string,
  message: string,
  unrelated: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const described = yield* passthroughCommand(context, Binaries.jj, [
      "describe",
      "--message=" + message,
    ]);
    if (described.exit !== 0) return described;
    const splitCode = yield* passthroughCommand(context, Binaries.jj, [
      "split",
      "--message=chore: unrelated changes",
      "--",
      ...unrelated.map(jjSplitPath),
    ]);
    if (splitCode.exit !== 0) return splitCode;
    const rebase = yield* passthroughCommand(context, Binaries.jj, [
      "rebase",
      "--revision",
      "@-",
      "--insert-after",
      "@",
    ]);
    if (rebase.exit !== 0) return rebase;
    const moved = yield* moveBookmark(context, bookmark, "@");
    if (moved.exit !== 0) return moved;
    return yield* passthroughCommand(context, Binaries.jj, ["edit", "@+"]);
  });
}

function moveBookmark(
  context: WorkflowContext,
  name: string,
  target: string,
): Effect.Effect<Outcome.OpOutcome> {
  return passthroughCommand(context, Binaries.jj, [
    "bookmark",
    "move",
    name,
    "--to",
    target,
  ]);
}

function bookmarkAt(
  context: WorkflowContext,
  revision: string,
): Effect.Effect<Result.Result<string | null, Outcome.OpOutcome>> {
  return Effect.gen(function* () {
    const result = yield* Sys.execAt(context.stateDir, Binaries.jj, [
      "bookmark",
      "list",
      "--revision",
      revision,
      "--template",
      'name ++ "\\n"',
    ]);
    if (result.code !== 0) {
      return Result.fail(
        result.stderr === ""
          ? failureLine(
              "vcs-op: unable to inspect bookmark at '" + revision + "'",
            )
          : Outcome.fromExec(result),
      );
    }
    return Result.succeed(Args.nonEmpty(firstLine(result.stdout)) ?? null);
  });
}

function push(
  context: WorkflowContext,
  ref: string | null,
): Effect.Effect<Outcome.OpOutcome> {
  const strategy = strategyFor(context.vcs);
  if (strategy === null) return Effect.succeed(noVcsOutcome);
  return strategy.push(context, ref);
}

function gitPush(
  context: WorkflowContext,
  ref: string | null,
): Effect.Effect<Outcome.OpOutcome> {
  if (ref !== null) {
    return withRemote(context, (remote) =>
      passthroughCommand(context, Binaries.git, [
        "push",
        "--set-upstream",
        remote,
        "--",
        ref,
      ]),
    );
  }
  return passthroughCommand(context, Binaries.git, ["push"]);
}

function jjPush(
  context: WorkflowContext,
  ref: string | null,
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    if (ref !== null && context.base === ref) {
      return failureLine(
        "vcs-op: bookmark '" + ref + "' is the base; refusing jj trunk push",
      );
    }
    let bookmark: Result.Result<string, string>;
    if (ref !== null) {
      bookmark = Result.succeed(ref);
    } else {
      bookmark = yield* currentFeatureBookmark(context);
    }
    if (Result.isFailure(bookmark)) return failureLine(bookmark.failure);
    const value = bookmark.success;
    return yield* withRemote(context, (remote) =>
      passthroughCommand(context, Binaries.jj, [
        "git",
        "push",
        "--remote",
        remote,
        "--bookmark",
        value,
      ]),
    );
  });
}

function fixCommit(
  context: WorkflowContext,
  message: string,
  files: string[],
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const committed = yield* commit(context, message, files);
    if (committed.exit !== 0) return committed;
    return yield* push(context, null);
  });
}

function valueResult(result: Sys.ExecResult, value: string): VcsValue {
  return {
    code: result.code,
    value,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

/** Render a VCS query result as the adapter-facing outcome. */
export function renderValue(result: VcsValue): Outcome.OpOutcome {
  const stdout =
    result.code === 0
      ? result.value === ""
        ? ""
        : result.value + "\n"
      : result.stdout;
  return {
    exit: result.code,
    output: Outcome.Output.Captured({
      output: {
        stdout,
        stderr: result.stderr,
        stderrFirst: false,
      },
    }),
    value: result.code === 0 ? result.value : null,
  };
}

function scalarCommand(
  context: WorkflowContext,
  command: string,
  args: string[],
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const result = yield* Sys.execAt(context.stateDir, command, args);
    return renderValue(valueResult(result, result.stdout.trim()));
  });
}

function headCommitShaGit(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome> {
  return scalarCommand(context, Binaries.git, ["rev-parse", "HEAD"]);
}

function jjHeadCommitSha(
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome> {
  return headCommitShaJj(context);
}

function strategyFor(kind: VcsKind): VcsStrategy | null {
  return Match.valueTags(kind, {
    git: () => gitStrategy,
    jj: () => jjStrategy,
    unknown: () => null,
  });
}

const gitStrategy: VcsStrategy = {
  fetch: gitFetch,
  refreshDefault: gitRefreshDefault,
  fastForward: gitFastForward,
  headRevision: gitHeadRevision,
  defaultBranch: gitDefaultBranch,
  currentBranch: gitCurrentBranch,
  currentAtDefault: gitCurrentAtDefault,
  validateBase: gitValidateBase,
  workingCopy: gitWorkingCopy,
  diffRange: gitDiffRange,
  diffNames: gitDiffNames,
  diffStat: gitDiffStat,
  newFiles: gitNewFiles,
  logRange: gitLogRange,
  headCommitSha: headCommitShaGit,
  logHead: gitLogHead,
  branch: gitBranch,
  validateDirty: gitValidateDirty,
  commit: stageThenCommit,
  push: gitPush,
  remoteEntries: gitRemoteEntries,
};

const jjStrategy: VcsStrategy = {
  fetch: jjFetch,
  refreshDefault: jjRefreshDefault,
  fastForward: jjFastForward,
  headRevision: jjBranchValue,
  defaultBranch: jjDefaultBranch,
  currentBranch: jjBranchValue,
  currentAtDefault: jjCurrentAtDefault,
  validateBase: jjValidateBase,
  workingCopy: jjWorkingCopy,
  diffRange: jjDiffRange,
  diffNames: jjDiffNames,
  diffStat: jjDiffStat,
  newFiles: jjNewFiles,
  logRange: jjLogRange,
  headCommitSha: jjHeadCommitSha,
  logHead: jjLogHead,
  branch: jjBranch,
  validateDirty: jjValidateDirty,
  commit: jjCommit,
  push: jjPush,
  remoteEntries: jjRemoteEntries,
};

function capturedCommand(
  command: string,
  args: string[],
  context: WorkflowContext,
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.map(
    Sys.execAt(context.stateDir, command, args),
    Outcome.fromExec,
  );
}

function passthroughCommand(
  context: WorkflowContext,
  command: string,
  args: string[],
): Effect.Effect<Outcome.OpOutcome> {
  if (context.captureOutput) {
    return Effect.map(
      Sys.execAt(context.stateDir, command, args),
      Outcome.fromExec,
    );
  }
  return Effect.gen(function* () {
    const result = yield* Sys.execInheritAt(context.stateDir, command, args);
    if (result.error !== null) {
      return Outcome.failure(
        1,
        "vcs-op: " + command + " failed to spawn: " + result.error + "\n",
      );
    }
    return Outcome.passthrough(result.code);
  });
}

function withRemote(
  context: WorkflowContext,
  action: (remote: string) => Effect.Effect<Outcome.OpOutcome>,
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const selected = yield* remoteName(context);
    if (Result.isFailure(selected)) return failureLine(selected.failure);
    return yield* action(selected.success);
  });
}

function remoteName(
  context: WorkflowContext,
): Effect.Effect<Result.Result<string, string>> {
  return Effect.gen(function* () {
    const entries = yield* remoteEntries(context);
    if (Result.isFailure(entries)) return Result.fail(entries.failure);
    const selected = selectRemote(entries.success);
    return Result.isFailure(selected)
      ? Result.fail(selected.failure)
      : Result.succeed(selected.success.name);
  });
}

function remoteEntries(
  context: WorkflowContext,
): Effect.Effect<Result.Result<Remote[], string>> {
  const strategy = strategyFor(context.vcs);
  if (strategy === null) {
    return Effect.succeed(Result.fail("vcs-op: no VCS detected"));
  }
  return strategy.remoteEntries(context);
}

function gitRemoteEntries(
  context: WorkflowContext,
): Effect.Effect<Result.Result<Remote[], string>> {
  return Effect.gen(function* () {
    const listed = yield* Sys.execAt(context.stateDir, Binaries.git, [
      "remote",
    ]);
    if (listed.code !== 0) {
      return Result.fail(
        commandError("vcs-op: unable to list git remotes", listed),
      );
    }
    const remotes: Result.Result<Remote, string>[] = [];
    for (const name of lines(listed.stdout)) {
      const url = yield* Sys.execAt(context.stateDir, Binaries.git, [
        "remote",
        "get-url",
        name,
      ]);
      remotes.push(
        url.code === 0 && url.stdout.trim() !== ""
          ? Result.succeed({ name, url: url.stdout.trim() })
          : Result.fail(
              commandError("vcs-op: unable to read remote '" + name + "'", url),
            ),
      );
    }
    const collected: Remote[] = [];
    for (const remote of remotes) {
      if (Result.isFailure(remote)) return Result.fail(remote.failure);
      collected.push(remote.success);
    }
    return Result.succeed(collected);
  });
}

function jjRemoteEntries(
  context: WorkflowContext,
): Effect.Effect<Result.Result<Remote[], string>> {
  return Effect.gen(function* () {
    const listed = yield* Sys.execAt(context.stateDir, Binaries.jj, [
      "git",
      "remote",
      "list",
    ]);
    if (listed.code !== 0) {
      return Result.fail(
        commandError("vcs-op: unable to list jj remotes", listed),
      );
    }
    return Result.succeed(
      lines(listed.stdout)
        .map(parseJjRemote)
        .filter((remote): remote is Remote => remote !== null),
    );
  });
}

function selectRemote(remotes: Remote[]): Result.Result<Remote, string> {
  const origin = remotes.find((remote) => remote.name === "origin");
  if (origin !== undefined) return Result.succeed(origin);
  if (remotes.length === 1) return Result.succeed(remotes[0]!);
  if (remotes.length === 0) {
    return Result.fail("vcs-op: no remote configured");
  }
  return Result.fail(
    "vcs-op: multiple remotes configured but none is named origin",
  );
}

function parseJjRemote(line: string): Remote | null {
  const parts = line
    .trim()
    .split(" ")
    .filter((part) => part !== "");
  if (parts.length === 0) return null;
  if (parts.length < 2) return null;
  return { name: parts[0]!, url: parts[1]! };
}

function remoteGitDefault(
  context: WorkflowContext,
  remote: string,
): Effect.Effect<VcsValue> {
  return Effect.gen(function* () {
    const main = yield* gitRefExists(
      context,
      "refs/remotes/" + remote + "/main",
    );
    if (Result.isFailure(main)) return failureValue(main.failure);
    if (main.success) {
      return { code: 0, value: "main", stdout: "main\n", stderr: "" };
    }
    const master = yield* gitRefExists(
      context,
      "refs/remotes/" + remote + "/master",
    );
    if (Result.isFailure(master)) return failureValue(master.failure);
    if (master.success) {
      return { code: 0, value: "master", stdout: "master\n", stderr: "" };
    }
    return yield* localGitDefault(context);
  });
}

function localGitDefault(context: WorkflowContext): Effect.Effect<VcsValue> {
  return Effect.gen(function* () {
    const main = yield* gitLocalRef(context, "main");
    if (Result.isFailure(main)) return failureValue(main.failure);
    if (main.success) {
      return { code: 0, value: "main", stdout: "main\n", stderr: "" };
    }
    const master = yield* gitLocalRef(context, "master");
    if (Result.isFailure(master)) return failureValue(master.failure);
    if (master.success) {
      return { code: 0, value: "master", stdout: "master\n", stderr: "" };
    }
    return failureValue(
      "vcs-op: unable to resolve default branch (no remote HEAD and no verified local main/master) — pass --base <branch> explicitly",
    );
  });
}

function localJjDefault(context: WorkflowContext): Effect.Effect<VcsValue> {
  return Effect.gen(function* () {
    const main = yield* jjBookmarkCommit(context, "main", null);
    if (Result.isFailure(main)) return failureValue(main.failure);
    if (main.success !== null) {
      return { code: 0, value: "main", stdout: "main\n", stderr: "" };
    }
    const master = yield* jjBookmarkCommit(context, "master", null);
    if (Result.isFailure(master)) return failureValue(master.failure);
    if (master.success !== null) {
      return { code: 0, value: "master", stdout: "master\n", stderr: "" };
    }
    return failureValue(
      "vcs-op: unable to resolve default branch (no remote main/master bookmark and no verified local main/master) — pass --base <branch> explicitly",
    );
  });
}

function firstKnownDefault(names: string[]): string | null {
  for (const name of names) {
    if (name === "main" || name === "master") return name;
  }
  return null;
}

function gitReadBase(
  context: WorkflowContext,
  base: string,
): Effect.Effect<Result.Result<string, string>> {
  return Effect.gen(function* () {
    const remote = yield* remoteName(context);
    if (Result.isSuccess(remote)) {
      const name = remote.success;
      const exists = yield* gitRefExists(
        context,
        "refs/remotes/" + name + "/" + base,
      );
      if (Result.isFailure(exists)) return Result.fail(exists.failure);
      if (exists.success) return Result.succeed(name + "/" + base);
      return yield* gitLocalBase(context, base);
    }
    return yield* gitLocalBase(context, base);
  });
}

function withGitReadBase(
  context: WorkflowContext,
  base: string,
  action: (ref: string) => Effect.Effect<Outcome.OpOutcome>,
): Effect.Effect<Outcome.OpOutcome> {
  return Effect.gen(function* () {
    const resolved = yield* gitReadBase(context, base);
    if (Result.isFailure(resolved)) return failureLine(resolved.failure);
    return yield* action(resolved.success);
  });
}

function gitLocalBase(
  context: WorkflowContext,
  base: string,
): Effect.Effect<Result.Result<string, string>> {
  return Effect.gen(function* () {
    const exists = yield* gitRefExists(context, "refs/heads/" + base);
    if (Result.isFailure(exists)) return Result.fail(exists.failure);
    if (exists.success) return Result.succeed(base);
    return Result.fail(
      "vcs-op: base '" +
        base +
        "' does not name a local or selected-remote branch",
    );
  });
}

function gitRefExists(
  context: WorkflowContext,
  ref: string,
): Effect.Effect<Result.Result<boolean, string>> {
  return Effect.gen(function* () {
    const result = yield* Sys.execAt(context.stateDir, Binaries.git, [
      "show-ref",
      "--verify",
      "--quiet",
      ref,
    ]);
    switch (result.code) {
      case 0:
        return Result.succeed(true);
      case 1:
        return Result.succeed(false);
      default:
        return Result.fail(
          commandError(
            "vcs-op: unable to verify git ref '" + ref + "'",
            result,
          ),
        );
    }
  });
}

function gitLocalRef(
  context: WorkflowContext,
  name: string,
): Effect.Effect<Result.Result<boolean, string>> {
  return gitRefExists(context, "refs/heads/" + name);
}

// Resolve a base selector to the one commit its bookmark names. State keeps
// the bookmark name so `base` follows the advancing trunk, while jj argv
// receives the commit ID: a commit ID resolves even when its change is
// divergent, where a change-ID revset errors. A selector is a local bookmark
// name or a remote-qualified `name@remote`; unqualified names fall back to
// the selected remote.
function jjResolveBase(
  context: WorkflowContext,
  base: string,
): Effect.Effect<Result.Result<string, string>> {
  return Effect.gen(function* () {
    const local = yield* jjBookmarkCommit(context, base, null);
    if (Result.isFailure(local)) return Result.fail(local.failure);
    if (local.success !== null) return Result.succeed(local.success);
    const split = splitRemoteRef(base);
    if (split !== null) {
      return yield* remoteCommit(split.name, split.scope);
    }
    const remote = yield* remoteName(context);
    if (Result.isFailure(remote)) return Result.fail(baseNotBookmark(base));
    return yield* remoteCommit(base, remote.success);
  });

  function remoteCommit(
    name: string,
    scope: string,
  ): Effect.Effect<Result.Result<string, string>> {
    return Effect.gen(function* () {
      const found = yield* jjBookmarkCommit(context, name, scope);
      if (Result.isFailure(found)) return Result.fail(found.failure);
      if (found.success !== null) return Result.succeed(found.success);
      return Result.fail(baseNotBookmark(base));
    });
  }
}

// `name@remote` addresses a remote-tracking bookmark in jj revsets, and jj
// refuses `@` in bookmark names — so a two-part `@` split is exactly that
// form and nothing else.
function splitRemoteRef(value: string): { name: string; scope: string } | null {
  const parts = value.split("@");
  if (
    parts.length === 2 &&
    parts[0] !== "" &&
    parts[1] !== "" &&
    parts[0] !== undefined &&
    parts[1] !== undefined
  ) {
    return { name: parts[0], scope: parts[1] };
  }
  return null;
}

// The one "revset → commit IDs" query: one template contract (one commit ID
// per line), one parse. Callers classify the result; the raw result rides
// along on failure so a caller may render jj's stderr where its own contract
// allows — not every caller does.
// `head-commit-sha` deliberately stays outside this seam: its contract is
// byte-faithful passthrough of jj's stdout, with nothing to classify.
function jjCommitIds(
  context: WorkflowContext,
  revset: string,
): Effect.Effect<Result.Result<string[], Sys.ExecResult>> {
  return Effect.gen(function* () {
    const result = yield* Sys.execAt(context.stateDir, Binaries.jj, [
      "log",
      "--revision",
      revset,
      "--no-graph",
      "--template",
      'commit_id ++ "\\n"',
    ]);
    if (result.code !== 0) return Result.fail(result);
    return Result.succeed(lines(result.stdout));
  });
}

// The one commit a bookmark names, optionally scoped to a remote. Right
// Nothing when no bookmark matches; a conflicted bookmark names several
// commits, so nothing can be pinned and the error lists every target. The
// label and revset derive from the same name here so an actionable error can
// never cite a bookmark the probe did not query.
function jjBookmarkCommit(
  context: WorkflowContext,
  name: string,
  remote: string | null,
): Effect.Effect<Result.Result<string | null, string>> {
  return Effect.gen(function* () {
    const label = remote === null ? name : name + "@" + remote;
    const revset =
      remote === null
        ? "bookmarks(" + exactPattern(name) + ")"
        : "remote_bookmarks(" +
          exactPattern(name) +
          ", remote=" +
          exactPattern(remote) +
          ")";
    const result = yield* jjCommitIds(context, revset);
    if (Result.isFailure(result)) {
      return Result.fail(
        commandError(
          "vcs-op: unable to resolve jj bookmark '" + label + "'",
          result.failure,
        ),
      );
    }
    const shas = result.success;
    if (shas.length === 0) return Result.succeed(null);
    if (shas.length === 1) return Result.succeed(shas[0]!);
    return Result.fail(
      joinLines([
        "vcs-op: jj bookmark '" +
          label +
          "' is conflicted (targets: " +
          shas.join(", ") +
          ")",
        remote === null
          ? "        Nothing can be pinned while it names several revisions; point it at one with `jj bookmark set " +
            name +
            " -r <commit-id>`."
          : "        Nothing can be pinned while the remote bookmark '" +
            name +
            "' names several revisions on '" +
            remote +
            "'; re-sync its record with `jj git fetch --remote " +
            remote +
            "` and retry, or resolve the remote ref to a single target.",
      ]),
    );
  });
}

// An exact jj string pattern: a bookmark name is an opaque literal, never a
// glob (jj parses bare strings as glob patterns).
function exactPattern(value: string): string {
  return "exact:" + revsetString(value);
}

// The quoted literal body: backslash and quote are escaped so a name with
// either survives jj's string-literal parsing instead of breaking the
// pattern.
function revsetString(value: string): string {
  return '"' + value.replaceAll('"', '\\"').replaceAll("\\", "\\\\") + '"';
}

function baseNotBookmark(base: string): string {
  return (
    "vcs-op: base '" +
    base +
    "' does not name a local or selected-remote bookmark"
  );
}

function sameGitRevision(
  context: WorkflowContext,
  left: string,
  right: string,
): Effect.Effect<Result.Result<boolean, string>> {
  return Effect.gen(function* () {
    const leftResult = yield* Sys.execAt(context.stateDir, Binaries.git, [
      "rev-parse",
      left,
    ]);
    const rightResult = yield* Sys.execAt(context.stateDir, Binaries.git, [
      "rev-parse",
      right,
    ]);
    if (leftResult.code !== 0 || rightResult.code !== 0) {
      return Result.fail(
        "vcs-op: unable to compare current branch with default",
      );
    }
    return Result.succeed(
      leftResult.stdout.trim() === rightResult.stdout.trim(),
    );
  });
}

// Whether @ carries picked-up work: an undescribed change with content
// beyond the legacy workflow state document, which migration leaves behind as
// recovery residue rather than repository work. `jj new` would strand such a
// change behind an empty bookmarked one, so the feature branch must attach to
// it instead. Described changes stay where their author put them.
function jjPickedUpWork(
  context: WorkflowContext,
): Effect.Effect<Result.Result<boolean, string>> {
  return Effect.gen(function* () {
    const inspectFallback =
      "vcs-op: unable to inspect jj working copy for branch";
    const described = yield* Sys.execAt(context.stateDir, Binaries.jj, [
      "log",
      "--revisions",
      "@",
      "--no-graph",
      "--template",
      "description",
    ]);
    if (described.code !== 0) {
      return Result.fail(commandError(inspectFallback, described));
    }
    if (described.stdout.trim() !== "") return Result.succeed(false);
    const probe = yield* Sys.execAt(context.stateDir, Binaries.jj, [
      "diff",
      "--revisions",
      "@",
      "--name-only",
    ]);
    if (probe.code !== 0) {
      return Result.fail(commandError(inspectFallback, probe));
    }
    return Result.succeed(
      lines(probe.stdout).some((path) => path !== ".do-results.json"),
    );
  });
}

// Whether a revision is the pinned commit. Only the left side is queried:
// the right side arrives already pinned by jjResolveBase, so resolving it
// again would be dead work with an unreachable failure branch.
function sameJjRevision(
  context: WorkflowContext,
  left: string,
  rightSha: string,
  fallback: string,
): Effect.Effect<Result.Result<boolean, string>> {
  return Effect.gen(function* () {
    const result = yield* jjCommitIds(context, left);
    if (Result.isFailure(result)) return Result.fail(fallback);
    const shas = result.success;
    if (shas.length === 1) return Result.succeed(shas[0] === rightSha);
    return Result.succeed(false);
  });
}

function currentFeatureBookmark(
  context: WorkflowContext,
): Effect.Effect<Result.Result<string, string>> {
  return Effect.gen(function* () {
    const current = yield* currentBranchValue(context);
    if (current.code !== 0) {
      return Result.fail(
        commandError("vcs-op: unable to resolve current feature bookmark", {
          code: current.code,
          stdout: current.stdout,
          stderr: current.stderr,
        }),
      );
    }
    if (current.value === "") {
      return Result.fail(
        "vcs-op: no feature bookmark is checked out; refusing broad jj push",
      );
    }
    if (context.base === current.value) {
      return Result.fail(
        "vcs-op: current bookmark '" +
          current.value +
          "' is the base; refusing broad jj push",
      );
    }
    return Result.succeed(current.value);
  });
}

function validateBranchName(name: string): Result.Result<void, string> {
  if (
    name === "" ||
    Args.startsWith("-", name) ||
    Args.startsWith(".", name) ||
    name.includes("..") ||
    name.includes("@{") ||
    [" ", "~", "^", ":", "?", "*", "[", "\\", ";"].some((invalid) =>
      name.includes(invalid),
    )
  ) {
    return Result.fail("vcs-op branch: invalid branch name '" + name + "'");
  }
  return Result.succeed(undefined);
}

function failureValue(message: string): VcsValue {
  return { code: 1, value: "", stdout: "", stderr: message + "\n" };
}

function commandError(fallback: string, result: Sys.ExecResult): string {
  return result.stderr.trim() === "" ? fallback : result.stderr.trim();
}

function lines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function joinWithSpace(values: string[]): string {
  return values.join(" ");
}

// jj split requires a `./` prefix for a dash-leading path, even after `--`.
function jjSplitPath(path: string): string {
  return Args.startsWith("-", path) ? "./" + path : path;
}

const noVcsOutcome: Outcome.OpOutcome = failureLine("vcs-op: no VCS detected");

function failureLine(value: string): Outcome.OpOutcome {
  return Outcome.failure(1, value + "\n");
}

function failureLines(values: string[]): Outcome.OpOutcome {
  return Outcome.failure(1, joinLines(values) + "\n");
}

function joinLines(values: string[]): string {
  return values.join("\n");
}

function firstLine(output: string): string {
  return output.split("\n")[0]!.trim();
}

function stripRemote(remote: string, value: string): string {
  return Args.startsWith(remote + "/", value)
    ? value.slice(remote.length + 1)
    : value;
}
