// Nickel runtime bridge (ported from Agency.Scripts.Do.NickelRuntime): forward
// a workflow request to the Node adapter, which owns workflow asset and state
// discovery and returns a JSON-encoded exit/stdout/stderr/value result. The
// context's captureOutput flag is intentionally ignored: the bridge
// communicates over stdin/stdout.

import { Effect } from "effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import type { WorkflowContext } from "./context.js";
import * as Bridge from "./nickel-bridge.js";
import * as Outcome from "./outcome.js";
import * as State from "./state.js";
import type { StateStore } from "./state-store.js";
import * as Sys from "./sys.js";

/** Forward a workflow request to the Nickel bridge and return its outcome. */
export function run(
  context: WorkflowContext,
  seed: string | null,
): Effect.Effect<Outcome.OpOutcome, never, StateStore> {
  return Effect.gen(function* () {
    const bundle = yield* Sys.bundleDir();
    const loaded = yield* State.readState(context);
    if (Result.isFailure(loaded)) {
      return Outcome.failure(
        1,
        `nickel-cli: unable to read workflow state: ${loaded.failure}\n`,
      );
    }
    if (Option.isNone(loaded.success)) {
      return Outcome.failure(
        1,
        "nickel-cli: workflow state not found — run do-driver init first\n",
      );
    }
    const request = Bridge.bridgeRequest(
      context,
      State.stringifyState(loaded.success.value),
      seed,
    );
    const result = yield* Sys.execInputAt(
      context.stateDir,
      "node",
      [Bridge.bridgePath(bundle)],
      request,
    );
    return Bridge.bridgeOutcome(result);
  });
}
