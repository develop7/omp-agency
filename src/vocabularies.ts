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
export function wire(value: { readonly _tag: string }): string {
  return value._tag;
}

type Vocabulary<A> = {
  readonly parse: (value: string) => Option.Option<A>;
  readonly valid: (value: string) => Result.Result<A, string>;
};

// Every variant of these vocabularies is an empty payload, so a constructor
// takes no arguments; the lookup table is built from the exported name tuple.
function makeVocabulary<A extends { readonly _tag: string }>(
  names: readonly string[],
  constructors: object,
  invalid: (value: string) => string,
): Vocabulary<A> {
  const table = constructors as unknown as Record<
    string,
    (() => A) | undefined
  >;
  const parse = (value: string): Option.Option<A> => {
    if (!names.includes(value)) return Option.none();
    const construct = table[value];
    return construct === undefined ? Option.none() : Option.some(construct());
  };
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
const activeVocab = makeVocabulary<ActiveStatus>(
  activeStatuses,
  ActiveStatus,
  (value) => `state: invalid active '${value}'`,
);
/** Parse a persisted activity status, rejecting unknown spellings. */
export const parseActiveStatus = activeVocab.parse;
/** Validate a persisted activity status with its codec error message. */
export const validActiveStatus = activeVocab.valid;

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
const workflowVocab = makeVocabulary<WorkflowStatus>(
  workflowStatuses,
  WorkflowStatus,
  (value) => `state: invalid status '${value}'`,
);
/** Parse a persisted workflow status, rejecting unknown spellings. */
export const parseWorkflowStatus = workflowVocab.parse;
/** Validate a persisted workflow status with its codec error message. */
export const validWorkflowStatus = workflowVocab.valid;

/** Workflow name vocabulary: only the built-in `do` workflow exists. */
export const workflowNames = ["do"] as const;
export type WorkflowName = Data.TaggedEnum<{
  [K in (typeof workflowNames)[number]]: {};
}>;
export const WorkflowName = Data.taggedEnum<WorkflowName>();
const workflowNameVocab = makeVocabulary<WorkflowName>(
  workflowNames,
  WorkflowName,
  (value) => `state: invalid workflow '${value}'`,
);
/** Parse a persisted workflow name, rejecting unknown spellings. */
export const parseWorkflowName = workflowNameVocab.parse;
/** Validate a persisted workflow name with its codec error message. */
export const validWorkflowName = workflowNameVocab.valid;

// ── Steps and jobs ──────────────────────────────────────────────────────────

/** Step outcome status: passed, failed, or skipped. */
export const stepStatuses = ["passed", "failed", "skipped"] as const;
export type StepStatus = Data.TaggedEnum<{
  [K in (typeof stepStatuses)[number]]: {};
}>;
export const StepStatus = Data.taggedEnum<StepStatus>();
const stepVocab = makeVocabulary<StepStatus>(
  stepStatuses,
  StepStatus,
  (value) => `state: invalid step status '${value}'`,
);
/** Parse a persisted step status, rejecting unknown spellings. */
export const parseStepStatus = stepVocab.parse;
/** Validate a persisted step status with its codec error message. */
export const validStepStatus = stepVocab.valid;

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
const jobVocab = makeVocabulary<JobOutcome>(
  allJobOutcomes,
  JobOutcome,
  (value) => `state: invalid job outcome '${value}'`,
);
/** Parse a persisted job outcome, rejecting unknown spellings. */
export const parseJobOutcome = jobVocab.parse;
/** Validate a persisted job outcome with its codec error message. */
export const validJobOutcome = jobVocab.valid;

/** Rendered names of every job outcome, for hints and error messages. */
export const jobOutcomeNames: string[] = [...allJobOutcomes];

/** Ordered workflow steps accepted by lifecycle operations. */
export type StepName = Data.TaggedEnum<{
  [K in (typeof workflowSteps)[number]]: {};
}>;
export const StepName = Data.taggedEnum<StepName>();
const stepNameVocab = makeVocabulary<StepName>(
  workflowSteps,
  StepName,
  (name) => `state: unknown step '${name}'`,
);
/** Parse a workflow step name, rejecting names outside the manifest. */
export const parseStepName = stepNameVocab.parse;
/** Validate a workflow step name with its codec error message. */
export const validStepName = stepNameVocab.valid;

const pendingStepNameVocab = makeVocabulary<StepName>(
  workflowSteps,
  StepName,
  (name) => `state: unknown pending step '${name}'`,
);
/** Parse a pending step name, rejecting names outside the manifest. */
export const parsePendingStepName = pendingStepNameVocab.parse;
/** Validate a pending step name with its codec error message. */
export const validPendingStepName = pendingStepNameVocab.valid;

/** Declared workflow entry points accepted by init and cli_seed. */
export type EntryPoint = Data.TaggedEnum<{
  [K in (typeof workflowEntryPoints)[number]]: {};
}>;
export const EntryPoint = Data.taggedEnum<EntryPoint>();
const entryPointVocab = makeVocabulary<EntryPoint>(
  workflowEntryPoints,
  EntryPoint,
  (entry) =>
    `do-driver: unknown --from entry point '${entry}' (allowed: ${workflowEntryPoints.join(", ")})`,
);
/** Parse an entry point name, rejecting names outside the manifest. */
export const parseEntryPoint = entryPointVocab.parse;
/** Validate an entry point name with the driver's usage error message. */
export const validEntryPoint = entryPointVocab.valid;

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
