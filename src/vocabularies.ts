// Closed vocabularies as Effect tagged enums. Every tag name is the exact
// wire spelling, so `value._tag` is the persisted / CLI / tool JSON string.
// Parsers live here so every boundary (state codec, op parsers, schema) rejects
// unknown spellings with the same historical message.

import { Data } from "effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import {
  activeStatuses,
  allJobOutcomes,
  stepStatuses,
  workflowEntryPoints,
  workflowNames,
  workflowStatuses,
  workflowSteps,
} from "./vocabulary-names.js";

export {
  activeStatuses,
  allJobOutcomes,
  jobOutcomeNames,
  stepStatuses,
  workflowEntryPoints,
  workflowNames,
  workflowStatuses,
  workflowSteps,
} from "./vocabulary-names.js";

/** Project a tagged enum value to its wire spelling. */
export function wire<A extends { readonly _tag: string }>(value: A): A["_tag"] {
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
export type ActiveStatus = Data.TaggedEnum<{
  [K in (typeof activeStatuses)[number]]: {};
}>;
/** Constructor bundle for {@link ActiveStatus} tagged values. */
export const ActiveStatus = Data.taggedEnum<ActiveStatus>();
/** Parse/validate codec for {@link ActiveStatus} wire spellings. */
export const activeStatusCodec = makeVocabulary<ActiveStatus>(
  activeStatuses,
  ActiveStatus,
  (value) => `state: invalid active '${value}'`,
);

/** Workflow lifecycle status: idle, running, completed, or failed. */
export type WorkflowStatus = Data.TaggedEnum<{
  [K in (typeof workflowStatuses)[number]]: {};
}>;
/** Constructor bundle for {@link WorkflowStatus} tagged values. */
export const WorkflowStatus = Data.taggedEnum<WorkflowStatus>();
/** Parse/validate codec for {@link WorkflowStatus} wire spellings. */
export const workflowStatusCodec = makeVocabulary<WorkflowStatus>(
  workflowStatuses,
  WorkflowStatus,
  (value) => `state: invalid status '${value}'`,
);

/** Workflow name vocabulary: only the built-in `do` workflow exists. */
export type WorkflowName = Data.TaggedEnum<{
  [K in (typeof workflowNames)[number]]: {};
}>;
/** Constructor bundle for {@link WorkflowName} tagged values. */
export const WorkflowName = Data.taggedEnum<WorkflowName>();
/** Parse/validate codec for {@link WorkflowName} wire spellings. */
export const workflowNameCodec = makeVocabulary<WorkflowName>(
  workflowNames,
  WorkflowName,
  (value) => `state: invalid workflow '${value}'`,
);

// ── Steps and jobs ──────────────────────────────────────────────────────────

/** Step outcome status: passed, failed, or skipped. */
export type StepStatus = Data.TaggedEnum<{
  [K in (typeof stepStatuses)[number]]: {};
}>;
/** Constructor bundle for {@link StepStatus} tagged values. */
export const StepStatus = Data.taggedEnum<StepStatus>();
/** Parse/validate codec for {@link StepStatus} wire spellings. */
export const stepStatusCodec = makeVocabulary<StepStatus>(
  stepStatuses,
  StepStatus,
  (value) => `state: invalid step status '${value}'`,
);

/** Every terminal job outcome. */
export type JobOutcome = Data.TaggedEnum<{
  [K in (typeof allJobOutcomes)[number]]: {};
}>;
/** Constructor bundle for {@link JobOutcome} tagged values. */
export const JobOutcome = Data.taggedEnum<JobOutcome>();
/** Parse/validate codec for {@link JobOutcome} wire spellings. */
export const jobOutcomeCodec = makeVocabulary<JobOutcome>(
  allJobOutcomes,
  JobOutcome,
  (value) => `state: invalid job outcome '${value}'`,
);

/** Ordered workflow steps accepted by lifecycle operations. */
export type StepName = Data.TaggedEnum<{
  [K in (typeof workflowSteps)[number]]: {};
}>;
/** Constructor bundle for {@link StepName} tagged values. */
export const StepName = Data.taggedEnum<StepName>();
/** Parse/validate codec for {@link StepName} wire spellings. */
export const stepNameCodec = makeVocabulary<StepName>(
  workflowSteps,
  StepName,
  (name) => `state: unknown step '${name}'`,
);

/** Parse/validate codec for pending-step {@link StepName} wire spellings. */
export const pendingStepNameCodec = makeVocabulary<StepName>(
  workflowSteps,
  StepName,
  (name) => `state: unknown pending step '${name}'`,
);

/** Declared workflow entry points accepted by init and cli_seed. */
export type EntryPoint = Data.TaggedEnum<{
  [K in (typeof workflowEntryPoints)[number]]: {};
}>;
/** Constructor bundle for {@link EntryPoint} tagged values. */
export const EntryPoint = Data.taggedEnum<EntryPoint>();
/** Parse codec for declared workflow entry points. */
export const entryPointCodec = {
  parse: makeParser<EntryPoint>(workflowEntryPoints, EntryPoint),
} as const;

// ── Backend kinds ───────────────────────────────────────────────────────────

/** Detected version-control backend, or `unknown` when neither is present. */
export type VcsKind = Data.TaggedEnum<{
  git: {};
  jj: {};
  unknown: {};
}>;
/** Constructor bundle for {@link VcsKind} tagged values. */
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
/** Constructor bundle for {@link ForgeKind} tagged values. */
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
