// Persisted protocol status vocabularies. Unknown spellings never reach a
// State (the validators reject them at the boundary) so the accepted literals
// are the whole representation. Parsers, schemas, and message builders derive
// from these tuples instead of re-spelling the names.

/** Workflow activity signal: idle, working, or waiting on a worker. */
export const activeStatuses = ["idle", "working", "waiting"] as const;

/** Workflow lifecycle status: idle, running, completed, or failed. */
export const workflowStatuses = [
  "idle",
  "running",
  "completed",
  "failed",
] as const;

/** Step outcome status: passed, failed, or skipped. */
export const stepStatuses = ["passed", "failed", "skipped"] as const;

/** Every terminal job outcome. */
export const allJobOutcomes = [
  "completed",
  "failed",
  "cancelled",
  "escalated",
] as const;

/** Rendered names of every job outcome, for hints and error messages. */
export const jobOutcomeNames: string[] = [...allJobOutcomes];
