import { stripVTControlCharacters } from "node:util";
import type { ToolDetails } from "./tool-results.js";

/** The tool result the renderer draws; OMP's `AgentToolResult`, structurally. */
type Result = {
  content: readonly { type: string; text?: string }[];
  details?: ToolDetails | undefined;
};

/** The render options the renderer reads; OMP's tool render options, structurally. */
type Options = {
  expanded: boolean;
};

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** The summary view owns its schema; other tool values use the generic projection. */
function summaryLines(value: Record<string, unknown>): string[] | undefined {
  const { workflow, steps, jobs, totalSeconds } = value;
  if (
    !record(workflow) ||
    !Array.isArray(steps) ||
    !steps.every(record) ||
    !Array.isArray(jobs) ||
    !jobs.every(record) ||
    typeof totalSeconds !== "number"
  )
    return;
  const timeline = steps.map(
    (step) =>
      `${step.startedAt} → ${step.completedAt}  ${step.name}: ${step.status} (${step.seconds}s)`,
  );
  const ledger = jobs.map(
    (job) =>
      `${job.id} | ${job.step} | ${job.outcome ?? "running"} | ${job.deadline ?? "unbounded"}`,
  );
  return [
    `${workflow.workflow}: ${workflow.status} — ${totalSeconds}s`,
    "Step timeline",
    ...timeline,
    "Jobs",
    "Job | Step | Outcome | Deadline",
    ...ledger,
  ];
}

/** Human views project semantic data, never parse the model-facing representation. */
function valueLines(value: unknown, indent = ""): string[] {
  if (Array.isArray(value)) {
    return value.length === 0
      ? [`${indent}(none)`]
      : value.flatMap((item) => valueLines(item, `${indent}  `));
  }
  if (record(value)) {
    return Object.entries(value).flatMap(([key, item]) =>
      item !== null && typeof item === "object"
        ? [`${indent}${key}:`, ...valueLines(item, `${indent}  `)]
        : [`${indent}${key}: ${String(item)}`],
    );
  }
  return [`${indent}${String(value)}`];
}

function presentation(result: Result, expanded: boolean): string {
  const value = result.details?.value;
  const summary =
    result.details?.op === "summary" && record(value)
      ? summaryLines(value)
      : undefined;
  // Oversized semantic values are intentionally not duplicated in details. Show
  // their complete content representation instead of introducing another channel.
  const lines =
    value === null || value === undefined
      ? result.content.flatMap((part) =>
          part.type === "text" ? (part.text ?? "").split("\n") : [],
        )
      : (summary ?? valueLines(value));
  const visible =
    expanded || lines.length <= 12
      ? lines
      : [...lines.slice(0, 12), `… ${lines.length - 12} more lines (expand)`];
  const clean = visible.map((line) =>
    stripVTControlCharacters(line).replace(/\r/g, ""),
  );
  const text = clean.join("\n");
  // A view of only blank lines still draws one row (the rows renderer did);
  // only a truly empty view draws nothing.
  return clean.length > 0 && text === "" ? " " : text;
}

/** The human view as one pi-tui text node; the host splits lines and wraps. */
export function renderResult(result: Result, options: Options): string {
  return presentation(result, options.expanded);
}
