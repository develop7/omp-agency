// Closed vocabularies as Effect tagged enums. Every tag name is the exact
// wire spelling, so `value._tag` is the persisted / CLI / tool JSON string.
// Parsers live here so every boundary (state codec, op parsers, schema) rejects
// unknown spellings with the same historical message.

import { Data } from "effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import { workflowEntryPoints, workflowSteps } from "./workflow-vocabulary.js";

export { workflowEntryPoints, workflowSteps };

/** Project a tagged enum value to its wire spelling. */
export function wire<A extends { readonly _tag: string }>(
  value: A,
): A["_tag"] {
  return value._tag;
}

type Vocabulary<A> = {
  readonly parse: (value: string) => Option.Option<A>;
  readonly valid: (value: string) => Result.Result<A, string>;
};

function makeParser<A extends { readonly _tag: string }>(
  names: readonly A["_tag"][],
  constructors: Record<A["_tag"], () => A>,
): (value: string) => Option.Option<A> {
  return (value) => {
    const match = names.find((name) => name === value);
    return match === undefined
      ? Option.none()
      : Option.some(constructors[match]());
  };
}

// Every variant of these vocabularies is an empty payload, so a constructor
// takes no arguments; the lookup is a total record keyed by the tag union.
function makeVocabulary<A extends { readonly _tag: string }>(
  names: readonly A["_tag"][],
  constructors: Record<A["_tag"], () => A>,
  invalid: (value: string) => string,
): Vocabulary<A> {
  const parse = makeParser(names, constructors);
  const valid = (value: string): Result.Result<A, string> => {
    const parsed = parse(value);
    return Option.isNone(parsed)
      ? Result.fail(invalid(value))
      : Result.succeed(parsed.value);
  };
  return { parse, valid };
}

// ── Workflow activity and lifecycle ─────────────────────────────────────────

/** Workflow activity signal: idle, working, or waiting on a worker. */
export const activeStatuses = ["idle", "working", "waiting"] as const;
export type ActiveStatus = Data.TaggedEnum<{
  [K in (typeof activeStatuses)[number]]: {};
}>;
export const ActiveStatus = Data.taggedEnum<ActiveStatus>();
export const activeStatusCodec = makeVocabulary<ActiveStatus>(
  activeStatuses,
  ActiveStatus,
  (value) => `state: invalid active '${value}'`,
);

/** Workflow lifecycle status: idle, running, completed, or failed. */
export const workflowStatuses = [
  "idle",
  "running",
  "completed",
  "failed",
] as const;
export type WorkflowStatus = Data.TaggedEnum<{
  [K in (typeof workflowStatuses)[number]]: {};
}>;
export const WorkflowStatus = Data.taggedEnum<WorkflowStatus>();
export const workflowStatusCodec = makeVocabulary<WorkflowStatus>(
  workflowStatuses,
  WorkflowStatus,
  (value) => `state: invalid status '${value}'`,
);

/** Workflow name vocabulary: only the built-in `do` workflow exists. */
const workflowNames = ["do"] as const;
export type WorkflowName = Data.TaggedEnum<{
  [K in (typeof workflowNames)[number]]: {};
}>;
export const WorkflowName = Data.taggedEnum<WorkflowName>();
export const workflowNameCodec = makeVocabulary<WorkflowName>(
  workflowNames,
  WorkflowName,
  (value) => `state: invalid workflow '${value}'`,
);

// ── Steps and jobs ──────────────────────────────────────────────────────────

/** Step outcome status: passed, failed, or skipped. */
export const stepStatuses = ["passed", "failed", "skipped"] as const;
export type StepStatus = Data.TaggedEnum<{
  [K in (typeof stepStatuses)[number]]: {};
}>;
export const StepStatus = Data.taggedEnum<StepStatus>();
export const stepStatusCodec = makeVocabulary<StepStatus>(
  stepStatuses,
  StepStatus,
  (value) => `state: invalid step status '${value}'`,
);

/** Every terminal job outcome. */
export const allJobOutcomes = [
  "completed",
  "failed",
  "cancelled",
  "escalated",
] as const;
export type JobOutcome = Data.TaggedEnum<{
  [K in (typeof allJobOutcomes)[number]]: {};
}>;
export const JobOutcome = Data.taggedEnum<JobOutcome>();
export const jobOutcomeCodec = makeVocabulary<JobOutcome>(
  allJobOutcomes,
  JobOutcome,
  (value) => `state: invalid job outcome '${value}'`,
);

/** Rendered names of every job outcome, for hints and error messages. */
export const jobOutcomeNames: string[] = [...allJobOutcomes];

/** Ordered workflow steps accepted by lifecycle operations. */
export type StepName = Data.TaggedEnum<{
  [K in (typeof workflowSteps)[number]]: {};
}>;
export const StepName = Data.taggedEnum<StepName>();
export const stepNameCodec = makeVocabulary<StepName>(
  workflowSteps,
  StepName,
  (name) => `state: unknown step '${name}'`,
);

export const pendingStepNameCodec = makeVocabulary<StepName>(
  workflowSteps,
  StepName,
  (name) => `state: unknown pending step '${name}'`,
);

/** Declared workflow entry points accepted by init and cli_seed. */
export type EntryPoint = Data.TaggedEnum<{
  [K in (typeof workflowEntryPoints)[number]]: {};
}>;
export const EntryPoint = Data.taggedEnum<EntryPoint>();
export const entryPointCodec = {
  parse: makeParser<EntryPoint>(workflowEntryPoints, EntryPoint),
};

// ── Backend kinds ───────────────────────────────────────────────────────────

/** Detected version-control backend, or `unknown` when neither is present. */
export type VcsKind = Data.TaggedEnum<{
  git: {};
  jj: {};
  unknown: {};
}>;
export const VcsKind = Data.taggedEnum<VcsKind>();

/** Resolve a persisted/override VCS spelling; anything else is `unknown`. */
export function parseVcsKind(value: string): VcsKind {
  switch (value) {
    case "git":
      return VcsKind.git();
    case "jj":
      return VcsKind.jj();
    default:
      return VcsKind.unknown();
  }
}

/** Detected forge host, or `unknown` when no supported host matches. */
export type ForgeKind = Data.TaggedEnum<{
  github: {};
  bitbucket: {};
  unknown: {};
}>;
export const ForgeKind = Data.taggedEnum<ForgeKind>();

/** Resolve a persisted/override forge spelling; anything else is `unknown`. */
export function parseForgeKind(value: string): ForgeKind {
  switch (value) {
    case "github":
      return ForgeKind.github();
    case "bitbucket":
      return ForgeKind.bitbucket();
    default:
      return ForgeKind.unknown();
  }
}
