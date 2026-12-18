// Pure closed-vocabulary name tuples. Deliberately free of Effect imports so
// the dependency-free staged plugin runtime (agency-tools.ts) can import the
// wire spellings without pulling in any runtime package.

import { workflowEntryPoints, workflowSteps } from "./workflow-vocabulary.js";

export { workflowEntryPoints, workflowSteps };

/** Workflow activity signal names: idle, working, or waiting on a worker. */
export const activeStatuses = ["idle", "working", "waiting"] as const;

/** Workflow lifecycle status names: idle, running, completed, or failed. */
export const workflowStatuses = [
  "idle",
  "running",
  "completed",
  "failed",
] as const;

/** Workflow name spellings: only the built-in `do` workflow exists. */
export const workflowNames = ["do"] as const;

/** Step outcome status names: passed, failed, or skipped. */
export const stepStatuses = ["passed", "failed", "skipped"] as const;

/** Every terminal job outcome name. */
export const allJobOutcomes = [
  "completed",
  "failed",
  "cancelled",
  "escalated",
] as const;

/** Rendered names of every job outcome, for hints and error messages. */
export const jobOutcomeNames: string[] = [...allJobOutcomes];
