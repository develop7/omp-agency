// Operation results: semantic values alongside CLI stream output.
// `withValue` attaches values only to successful outcomes; `append` combines
// streams and drops intermediate values, so composite operations declare
// their own result.

import { Data } from "effect";
import * as Match from "effect/Match";
import type { ExecResult } from "./sys.js";

/** Project an unknown thrown value to its human-readable message. */
export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** A failure line: message on stderr, conventional trailing newline. */
export function failText(message: string): OpOutcome {
  return failure(1, `${message}\n`);
}

/** A failure with an explicit exit code and the conventional trailing newline. */
export function failWithCode(code: number, message: string): OpOutcome {
  return failure(code, `${message}\n`);
}

/** Buffered stdout/stderr and whether stderr must be emitted first. */
export type Captured = {
  stdout: string;
  stderr: string;
  stderrFirst: boolean;
};

// Captured output is rendered by the adapter; passthrough output has already
// been connected to the adapter's streams by its child process.
export type OpOutput = Data.TaggedEnum<{
  Captured: { readonly output: Captured };
  Passthrough: {};
}>;
/** Constructor bundle for {@link OpOutput} tagged values. */
export const Output = Data.taggedEnum<OpOutput>();

/** An operation's exit status, rendered output, and optional semantic value. */
export type OpOutcome = {
  exit: number;
  output: OpOutput;
  value: unknown;
};

function captured(output: Captured): OpOutput {
  return Output.Captured({ output });
}

const passthroughOutput: OpOutput = Output.Passthrough();

// A successful operation with no output.
export const success: OpOutcome = {
  exit: 0,
  output: captured({ stdout: "", stderr: "", stderrFirst: false }),
  value: null,
};

// A successful operation with adapter-rendered standard output.
export function withStdout(stdout: string): OpOutcome {
  return {
    exit: 0,
    output: captured({ stdout, stderr: "", stderrFirst: false }),
    value: null,
  };
}

// Attach a semantic result without changing the human CLI rendering.
export function withValue(value: unknown, outcome: OpOutcome): OpOutcome {
  return outcome.exit === 0 ? { ...outcome, value } : outcome;
}

// Convert captured subprocess output into an adapter-rendered outcome.
export function fromExec(result: ExecResult): OpOutcome {
  return {
    exit: result.code,
    value: null,
    output: captured({
      stdout: result.stdout,
      stderr: result.stderr,
      stderrFirst: false,
    }),
  };
}

// A failure whose message belongs on stderr.
export function failure(code: number, message: string): OpOutcome {
  return {
    exit: code,
    value: null,
    output: captured({ stdout: "", stderr: message, stderrFirst: true }),
  };
}

// A child process has inherited the adapter's streams and already rendered.
export function passthrough(code: number): OpOutcome {
  return { exit: code, output: passthroughOutput, value: null };
}

// Compose streams, not semantic results. A composite declares its own value.
export function append(first: OpOutcome, second: OpOutcome): OpOutcome {
  return {
    exit: first.exit !== 0 ? first.exit : second.exit,
    output: appendOutput(first.output, second.output),
    value: null,
  };
}

function appendOutput(first: OpOutput, second: OpOutput): OpOutput {
  if (Output.$is("Passthrough")(first) && Output.$is("Passthrough")(second))
    return passthroughOutput;
  if (Output.$is("Captured")(first) && Output.$is("Captured")(second)) {
    return captured({
      stdout: first.output.stdout + second.output.stdout,
      stderr: first.output.stderr + second.output.stderr,
      stderrFirst:
        first.output.stderrFirst ||
        (first.output.stdout === "" && second.output.stderrFirst),
    });
  }
  return Match.valueTags(first, {
    Captured: (value) => value,
    Passthrough: () => second,
  });
}
