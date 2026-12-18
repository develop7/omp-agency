// Forge operation algebra and dispatch (ported from Agency.Scripts.Do.Forge).
// Arguments remain verbatim for the forge CLI.

import { Data, Effect } from "effect";
import * as Match from "effect/Match";
import * as Result from "effect/Result";
import { ForgeKind, parseForgeKind, wire } from "../vocabularies.js";
import type { WorkflowContext } from "./context.js";
import * as Args from "./args.js";
import * as Binaries from "./binaries.js";
import * as Outcome from "./outcome.js";
import * as Sys from "./sys.js";

/** The forge-op command algebra; arguments pass through verbatim. */
export type ForgeOp = Data.TaggedEnum<{
  Detect: {};
  Supports: { readonly name: string };
  PrView: { readonly args: string[] };
  PrCreate: { readonly args: string[] };
  PrEdit: { readonly args: string[] };
  PrComment: { readonly args: string[] };
  IssueView: { readonly args: string[] };
  PrChecks: { readonly args: string[] };
}>;
/** Constructor bundle for {@link ForgeOp} tagged values. */
export const ForgeOp = Data.taggedEnum<ForgeOp>();

/** Canonical forge name, with `unknown` preserved. */
export function forgeName(kind: ForgeKind): string {
  return wire(kind);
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
  if (url.includes("github.com")) return ForgeKind.github();
  if (url.includes("bitbucket.")) return ForgeKind.bitbucket();
  return ForgeKind.unknown();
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
        return Result.succeed(ForgeOp.Detect());
      case "supports": {
        const operation = Args.requiredNonEmpty(rest);
        if (operation === undefined) {
          return Result.fail(
            "forge-op: supports requires an operation (e.g. forge-op supports pr-create)",
          );
        }
        return Result.succeed(ForgeOp.Supports({ name: operation.value }));
      }
      case "pr-view":
        return Result.succeed(ForgeOp.PrView({ args: rest }));
      case "pr-create":
        return Result.succeed(ForgeOp.PrCreate({ args: rest }));
      case "pr-edit":
        return Result.succeed(ForgeOp.PrEdit({ args: rest }));
      case "pr-comment":
        return Result.succeed(ForgeOp.PrComment({ args: rest }));
      case "issue-view":
        return Result.succeed(ForgeOp.IssueView({ args: rest }));
      case "pr-checks":
        return Result.succeed(ForgeOp.PrChecks({ args: rest }));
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
  return ForgeKind.$is("github")(forge)
    ? operationNames.includes(operation)
    : false;
}

// Resolve forge from already-read overrides, state, and remote lookup.
// Providers do not access process environment or state files themselves.
export function detectForge(
  override: string | null,
  fromState: string | null,
  remote: Result.Result<string, string>,
): ForgeKind {
  if (override !== null) return parseForgeKind(override);
  if (fromState !== null) return parseForgeKind(fromState);
  return Result.isSuccess(remote)
    ? classifyUrl(remote.success)
    : ForgeKind.unknown();
}

// Execute one forge operation against a resolved context. gh output is
// captured for tool adapters and inherited for the CLI adapter.
export const runForgeOp = Effect.fn("Forge.runForgeOp")(function* (
  context: WorkflowContext,
  operation: ForgeOp,
): Effect.fn.Return<Outcome.OpOutcome> {
  return yield* Match.valueTags(operation, {
    Detect: () =>
      Effect.succeed(
        Outcome.withValue(
          forgeName(context.forge),
          Outcome.withStdout(forgeName(context.forge) + "\n"),
        ),
      ),
    Supports: (op) =>
      Effect.succeed(
        supports(context.forge, op.name)
          ? Outcome.success
          : Outcome.failure(1, ""),
      ),
    PrView: (op) => dispatch(context, "pr-view", "pr", "view", op.args),
    PrCreate: (op) => dispatch(context, "pr-create", "pr", "create", op.args),
    PrEdit: (op) => dispatch(context, "pr-edit", "pr", "edit", op.args),
    PrComment: (op) =>
      dispatch(context, "pr-comment", "pr", "comment", op.args),
    IssueView: (op) =>
      dispatch(context, "issue-view", "issue", "view", op.args),
    PrChecks: (op) => dispatch(context, "pr-checks", "pr", "checks", op.args),
  });
});

function dispatch(
  ctx: WorkflowContext,
  opName: string,
  command: string,
  subcommand: string,
  args: string[],
): Effect.Effect<Outcome.OpOutcome> {
  if (!ForgeKind.$is("github")(ctx.forge)) {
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
