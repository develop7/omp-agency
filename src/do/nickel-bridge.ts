// Nickel bridge transport: owns the cli-bridge path, the JSON request wire
// encoding, and decoding of the bridge's JSON response. The runtime module
// keeps state discovery and subprocess invocation.

import * as Result from "effect/Result";
import type { WorkflowContext } from "./context.js";
import * as Outcome from "./outcome.js";
import { errorText } from "./outcome.js";
import type * as Sys from "./sys.js";

/** Resolve the cli-bridge script relative to the calling bundle directory. */
export function bridgePath(bundle: string): string {
  return `${bundle}/../nickel-vm/scripts/cli-bridge.mjs`;
}

// Key order is part of the wire contract: operation, [seed], cwd,
// state_source.
export function bridgeRequest(
  context: WorkflowContext,
  stateSource: string,
  seed: string | null,
): string {
  return seed === null
    ? JSON.stringify({
        operation: "cli",
        cwd: context.stateDir,
        state_source: stateSource,
      })
    : JSON.stringify({
        operation: "cli_seed",
        seed,
        cwd: context.stateDir,
        state_source: stateSource,
      });
}

type DecodedBridge = {
  exit: number;
  stdout: string;
  stderr: string;
  value: unknown;
};

/** Decode the bridge's JSON response into an adapter-facing outcome. */
export function bridgeOutcome(result: Sys.ExecResult): Outcome.OpOutcome {
  if (result.code !== 0) return Outcome.fromExec(result);
  let parsed: unknown;
  try {
    parsed = JSON.parse(result.stdout);
  } catch (error) {
    return Outcome.failure(
      1,
      `nickel-cli: invalid bridge response: ${errorText(error)}\n`,
    );
  }
  const decoded = decodeBridge(parsed);
  if (Result.isFailure(decoded)) {
    return Outcome.failure(
      1,
      `nickel-cli: invalid bridge response: ${decoded.failure}\n`,
    );
  }
  const value = decoded.success;
  return Outcome.withValue(value.value, {
    exit: value.exit,
    output: Outcome.Output.Captured({
      output: {
        stdout: value.stdout,
        stderr: value.stderr,
        stderrFirst: false,
      },
    }),
    value: null,
  });
}

function decodeBridge(json: unknown): Result.Result<DecodedBridge, string> {
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    return Result.fail("response must be an object");
  }
  const object = json as Record<string, unknown>;
  const exitValue = "exit" in object ? object["exit"] : undefined;
  if (typeof exitValue !== "number") {
    return Result.fail("response exit must be a number");
  }
  const exit = floorInt(exitValue);
  const stdout = requiredJsonString("stdout", object);
  if (Result.isFailure(stdout)) return Result.fail(stdout.failure);
  const stderr = requiredJsonString("stderr", object);
  if (Result.isFailure(stderr)) return Result.fail(stderr.failure);
  if (!("value" in object)) {
    return Result.fail("response value is required");
  }
  return Result.succeed({
    exit,
    stdout: stdout.success,
    stderr: stderr.success,
    value: object["value"],
  });
}

function requiredJsonString(
  field: string,
  object: Record<string, unknown>,
): Result.Result<string, string> {
  const value = field in object ? object[field] : undefined;
  return typeof value === "string"
    ? Result.succeed(value)
    : Result.fail(`response ${field} must be a string`);
}

// The original core's Int.floor clamps to int32 and maps non-finite values to 0.
function floorInt(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const floored = Math.floor(value);
  if (floored >= 2147483647) return 2147483647;
  if (floored <= -2147483648) return -2147483648;
  return floored;
}
