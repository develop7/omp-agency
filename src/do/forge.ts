// Forge operation algebra and dispatch (ported from Agency.Scripts.Do.Forge).
// Arguments remain verbatim for the forge CLI.

import { Effect } from "effect";
import * as Result from "effect/Result";
import * as Args from "./args.js";
import * as Binaries from "./binaries.js";
import type { ForgeKind, WorkflowContext } from "./context.js";
import * as Outcome from "./outcome.js";
import * as Sys from "./sys.js";

/** Forge host classification re-exported for forge consumers. */
export type { ForgeKind };

/** The forge-op command algebra; arguments pass through verbatim. */
export type ForgeOp =
  | { readonly _tag: "Detect" }
  | { readonly _tag: "Supports"; readonly name: string }
  | { readonly _tag: "PrView"; readonly args: string[] }
  | { readonly _tag: "PrCreate"; readonly args: string[] }
  | { readonly _tag: "PrEdit"; readonly args: string[] }
  | { readonly _tag: "PrComment"; readonly args: string[] }
  | { readonly _tag: "IssueView"; readonly args: string[] }
  | { readonly _tag: "PrChecks"; readonly args: string[] };

/** Canonical forge name, with `unknown` preserved. */
export function forgeName(kind: ForgeKind): string {
  switch (kind) {
    case "github":
      return "github";
    case "bitbucket":
      return "bitbucket";
    case "unknown":
      return "unknown";
  }
}

const operationNames: string[] = [
  "pr-view",
  "pr-create",
  "pr-edit",
  "pr-comment",
  "issue-view",
  "pr-checks",
];

const commandNames: string[] = ["detect", "supports", ...operationNames];

const availableOps = commandNames.join(", ");

// Classify an origin URL. This is intentionally the sole URL classifier.
export function classifyUrl(url: string): ForgeKind {
  if (url.includes("github.com")) return "github";
  if (url.includes("bitbucket.")) return "bitbucket";
  return "unknown";
}

/** Parse a forge-op command into its typed operation. */
export function parseForgeOp(args: string[]): Result.Result<ForgeOp, string> {
  const required = Args.requiredNonEmpty(args);
  if (required === undefined) {
    return Result.fail(
      "forge-op: no operation given\nUsage: forge-op <detect|supports|op> [args]\nOps: " +
        operationNames.join(" "),
    );
  }
  const { value: name, rest } = required;
  if (commandNames.includes(name)) {
    switch (name) {
      case "detect":
        return Result.succeed({ _tag: "Detect" });
      case "supports": {
        const operation = Args.requiredNonEmpty(rest);
        if (operation === undefined) {
          return Result.fail(
            "forge-op: supports requires an operation (e.g. forge-op supports pr-create)",
          );
        }
        return Result.succeed({ _tag: "Supports", name: operation.value });
      }
      case "pr-view":
        return Result.succeed({ _tag: "PrView", args: rest });
      case "pr-create":
        return Result.succeed({ _tag: "PrCreate", args: rest });
      case "pr-edit":
        return Result.succeed({ _tag: "PrEdit", args: rest });
      case "pr-comment":
        return Result.succeed({ _tag: "PrComment", args: rest });
      case "issue-view":
        return Result.succeed({ _tag: "IssueView", args: rest });
      case "pr-checks":
        return Result.succeed({ _tag: "PrChecks", args: rest });
      default:
        return Result.fail(unknownOperation(name));
    }
  }
  return Result.fail(unknownOperation(name));
}

function unknownOperation(name: string): string {
  return (
    "forge-op: unknown operation '" + name + "'\nAvailable: " + availableOps
  );
}

/** Whether the detected forge supports the named PR/issue operation. */
export function supports(forge: ForgeKind, operation: string): boolean {
  return forge === "github" ? operationNames.includes(operation) : false;
}

// Resolve forge from already-read overrides, state, and remote lookup.
// Providers do not access process environment or state files themselves.
export function detectForge(
  override: string | null,
  fromState: string | null,
  remote: Result.Result<string, string>,
): ForgeKind {
  if (override !== null) return parseKind(override);
  if (fromState !== null) return parseKind(fromState);
  return Result.isSuccess(remote) ? classifyUrl(remote.success) : "unknown";
}

function parseKind(value: string): ForgeKind {
  switch (value) {
    case "github":
      return "github";
    case "bitbucket":
      return "bitbucket";
    default:
      return "unknown";
  }
}

// Execute one forge operation against a resolved context. gh output is
// captured for tool adapters and inherited for the CLI adapter.
export function runForgeOp(
  context: WorkflowContext,
  operation: ForgeOp,
): Effect.Effect<Outcome.OpOutcome> {
  switch (operation._tag) {
    case "Detect":
      return Effect.succeed(
        Outcome.withValue(
          forgeName(context.forge),
          Outcome.withStdout(forgeName(context.forge) + "\n"),
        ),
      );
    case "Supports":
      return Effect.succeed(
        supports(context.forge, operation.name)
          ? Outcome.success
          : Outcome.failure(1, ""),
      );
    case "PrView":
      return dispatch(context, "pr-view", "pr", "view", operation.args);
    case "PrCreate":
      return dispatch(context, "pr-create", "pr", "create", operation.args);
    case "PrEdit":
      return dispatch(context, "pr-edit", "pr", "edit", operation.args);
    case "PrComment":
      return dispatch(context, "pr-comment", "pr", "comment", operation.args);
    case "IssueView":
      return dispatch(context, "issue-view", "issue", "view", operation.args);
    case "PrChecks":
      return dispatch(context, "pr-checks", "pr", "checks", operation.args);
  }
}

function dispatch(
  ctx: WorkflowContext,
  opName: string,
  command: string,
  subcommand: string,
  args: string[],
): Effect.Effect<Outcome.OpOutcome> {
  if (ctx.forge !== "github") {
    return Effect.succeed(
      Outcome.failure(
        1,
        "forge-op: forge '" +
          forgeName(ctx.forge) +
          "' does not support '" +
          opName +
          "'\n" +
          "        Bitbucket support is tracked in srid/agency#10.\n",
      ),
    );
  }
  const jsonProjection =
    args.includes("--json") &&
    !args.includes("--jq") &&
    !args.includes("--template");
  if (ctx.captureOutput) {
    return Effect.gen(function* () {
      const result = yield* Sys.execAt(ctx.stateDir, Binaries.gh, [
        command,
        subcommand,
        ...args,
      ]);
      if (result.code !== 0) return Outcome.fromExec(result);
      if (jsonProjection) {
        let value: unknown;
        try {
          value = JSON.parse(result.stdout);
        } catch {
          return Outcome.failure(
            1,
            "forge-op: gh returned invalid JSON for '" + opName + "'\n",
          );
        }
        return Outcome.withValue(value, Outcome.fromExec(result));
      }
      return Outcome.fromExec(result);
    });
  }
  return Effect.gen(function* () {
    const result = yield* Sys.execInheritAt(ctx.stateDir, Binaries.gh, [
      command,
      subcommand,
      ...args,
    ]);
    if (result.error !== null) {
      return Outcome.failure(
        1,
        "forge-op: gh failed to spawn: " + result.error + "\n",
      );
    }
    return Outcome.passthrough(result.code);
  });
}
