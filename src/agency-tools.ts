import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";
import type { Type } from "@oh-my-pi/omptype";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { evaluateWorkflow } from "../nickel-vm/scripts/workflow-runtime.mjs";
import {
  activeStatuses,
  allJobOutcomes,
  stepStatuses,
  workflowStatuses,
} from "./status-vocabulary.js";
import { workflowEntryPoints, workflowSteps } from "./workflow-vocabulary.js";
import { toolResult } from "./tool-results.js";
import { renderResult } from "./tool-result-renderer.js";

type ApiRequest = {
  tool: string;
  args: string[];
  captureOutput: boolean;
  stateRoot?: string | null;
  workspaceDir?: string | null;
};

type ApiResult = {
  exit: number;
  stdout: string;
  stderr: string;
  value: unknown;
};

type AgencyApi = {
  runTool(request: ApiRequest): Promise<ApiResult>;
};

type ToolContext = {
  cwd: string;
};

let apiPromise: Promise<AgencyApi> | undefined;

async function loadApi(): Promise<AgencyApi> {
  apiPromise ??= import("../dist/agency-api.js").then(
    (module) => module as unknown as AgencyApi,
    (error) => {
      apiPromise = undefined;
      throw error;
    },
  );
  return apiPromise;
}

function agencyStateRoot(pi: ExtensionAPI): string | undefined {
  if (typeof pi.getAgentDir !== "function") {
    if (process.env.AGENCY_STATE_DIR) return undefined;
    throw new Error(
      "agency: host does not expose getAgentDir(); cannot resolve the workflow state root",
    );
  }
  const agentDir = pi.getAgentDir();
  if (typeof agentDir !== "string" || agentDir.trim() === "") {
    throw new Error(
      "agency: host returned an empty agent directory; cannot resolve the workflow state root",
    );
  }
  return join(agentDir, "agency");
}

async function runApi(
  tool: string,
  args: string[],
  pi: ExtensionAPI,
  cwd?: string,
) {
  const api = await loadApi();
  return api.runTool({
    tool,
    args,
    captureOutput: true,
    stateRoot: agencyStateRoot(pi),
    workspaceDir: cwd,
  });
}

async function executeApi(
  tool: string,
  args: string[],
  pi: ExtensionAPI,
  cwd?: string,
) {
  const result = await runApi(tool, args, pi, cwd);
  if (result.exit !== 0) {
    throw new Error(
      result.stderr ||
        result.stdout ||
        `${tool} ${args[0] ?? "operation"} failed: exit ${result.exit} (no output)`,
    );
  }
  return toolResult(args[0], result);
}

// Lower typed option values into the existing CLI parser's operands. Lists remain
// lists of values; models never supply flag syntax or positional argument vectors.
function option(
  args: string[],
  flag: string,
  value: string | number | boolean | string[] | undefined,
): void {
  if (value === undefined || value === false) return;
  if (value === true) args.push(flag);
  else if (Array.isArray(value)) {
    for (const item of value) args.push(flag, item);
  } else args.push(flag, String(value));
}

async function executeForge(
  op: string,
  args: string[],
  body: string | undefined,
  pi: ExtensionAPI,
  ctx: ToolContext,
) {
  let tempDir: string | undefined;
  try {
    if (body !== undefined) {
      tempDir = await mkdtemp(join(ctx.cwd, ".agency-forge-"));
      const bodyPath = join(tempDir, "body.md");
      await writeFile(bodyPath, body, "utf8");
      args.push("--body-file", bodyPath);
    }
    return await executeApi("forge", [op, ...args], pi, ctx.cwd);
  } finally {
    if (tempDir !== undefined)
      await rm(tempDir, { recursive: true, force: true });
  }
}

/** Register the model-facing contracts; the shared core retains semantic validation. */
export default function (pi: ExtensionAPI) {
  const z = pi.zod;
  const text = z.string().min(1);
  const selector = text.regex(/^[^-]/, "A selector cannot be a CLI flag");
  const strings = z.array(text);
  const step = z.enum(workflowSteps);
  const status = z.enum(stepStatuses);

  // Only traverse the union/object forms emitted by these operation contracts.
  // Names stay owned by the schemas, including nested body-operation unions.
  type OperationJson = {
    properties?: { op?: { const?: string; enum?: string[] } };
    anyOf?: OperationJson[];
  };
  function operationNames(json: OperationJson): string[] {
    const op = json.properties?.op;
    return [
      ...(op?.enum ?? (op?.const === undefined ? [] : [op.const])),
      ...(json.anyOf ?? []).flatMap(operationNames),
    ];
  }

  /** Add rejection guidance without widening the wire contract or repairing input. */
  function operationSchema<Output>(
    name: string,
    schema: Type<Output, unknown>,
    exampleFields: Record<string, Record<string, unknown>> = {},
  ) {
    const json = schema.toJsonSchema();
    const operations = [...new Set(operationNames(json))];
    const examples = new Map(
      operations.map((op) => {
        const example = { op, ...exampleFields[op] };
        if (!schema.allows(example))
          throw new Error(`${name}: invalid diagnostic example for ${op}`);
        return [op, example] as const;
      }),
    );
    // Narrowing preserves input identity. A pipe/morph would change the contract
    // and is deliberately forbidden by withJsonSchema.
    const runtime = pi.arktype("unknown").narrow((input, ctx) => {
      // Non-object requests have no operation evidence, but still need guidance.
      // This empty record is only for diagnostics; input itself is never changed.
      const request: Record<string, unknown> =
        input !== null && typeof input === "object" && !Array.isArray(input)
          ? (input as Record<string, unknown>)
          : {};
      if (typeof request.op === "string" && operations.includes(request.op)) {
        const result = schema(input);
        return result instanceof pi.arktype.errors ? result : true;
      }

      // Candidate requests are diagnostic evidence only: never return or execute
      // them. Ignore argv operands entirely; only an exact operation token helps.
      const { op: _op, args, ...fields } = request;
      const candidates =
        Object.keys(fields).length === 0
          ? []
          : operations.filter((op) => schema.allows({ ...fields, op }));
      const hint =
        Array.isArray(args) && operations.includes(args[0])
          ? (args[0] as string)
          : undefined;
      const conflict =
        hint !== undefined &&
        candidates.length > 0 &&
        !candidates.includes(hint);
      const choices = conflict
        ? [hint, ...candidates]
        : candidates.length > 1
          ? candidates
          : hint !== undefined
            ? [hint]
            : candidates;
      const specific = choices.length > 0;
      const shown = specific ? choices : [operations[0]];
      const guidance = shown.map((op) =>
        JSON.stringify(
          candidates.includes(op) ? { ...fields, op } : examples.get(op),
        ),
      );
      return ctx.reject({
        path: ["op"],
        expected:
          `a supported explicit "op" for ${name}; use named fields, not raw "args". ` +
          `Supported ops: ${operations.join(", ")}. ` +
          (choices.length > 1
            ? `${conflict ? "Conflicting" : "Ambiguous"} operation hints; choose an op explicitly. Alternatives: `
            : specific
              ? "Named-field example: "
              : "Choose an op explicitly. Illustrative example only: ") +
          guidance.join(" or "),
      });
    });
    return pi.arktype.withJsonSchema(runtime.as<Output>(), json);
  }

  pi.registerTool({
    name: "vcs_read",
    label: "VCS Read",
    renderResult,
    description:
      "Read-only VCS operations selected by op. Diff, new-files, and log-range optionally filter paths. dirty reports clean/dirty/no-vcs status, not a file list; these are successful results, while inspection errors fail. working-copy-status reports the working-copy changes for supported Git/jj repositories. head-revision/current-branch return the current branch/bookmark (under jj, on @ or its parent); head-commit-sha returns the feature commit CI will run against. Sync owns fetching. No raw CLI arguments are accepted.",
    parameters: operationSchema(
      "vcs_read",
      z.union([
        z
          .object({
            op: z.enum([
              "detect",
              "remote-url",
              "head-revision",
              "head-commit-sha",
              "default-branch",
              "current-branch",
              "base",
              "dirty",
              "working-copy-status",
              "log-head",
            ]),
          })
          .strict(),
        z
          .object({
            op: z.enum([
              "diff-range",
              "diff-names",
              "diff-stat",
              "new-files",
              "log-range",
            ]),
            paths: strings.optional(),
          })
          .strict(),
      ]),
    ),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      return executeApi(
        "vcs_read",
        [params.op, ...("paths" in params ? (params.paths ?? []) : [])],
        pi,
        ctx.cwd,
      );
    },
  });
  const commitExample = {
    message: "Describe the change",
    files: ["src/example.ts"],
  };

  pi.registerTool({
    name: "vcs_write",
    label: "VCS Write",
    renderResult,
    description:
      "Mutating VCS operations: branch requires name; commit/fix-commit require message and files; push accepts ref. Only files the caller actually changed may be committed. Fields from other operations are rejected.",
    parameters: operationSchema(
      "vcs_write",
      z.union([
        z.object({ op: z.literal("branch"), name: text }).strict(),
        z
          .object({
            op: z.enum(["commit", "fix-commit"]),
            message: text,
            files: strings.min(1),
          })
          .strict(),
        z.object({ op: z.literal("push"), ref: selector.optional() }).strict(),
      ]),
      {
        branch: { name: "topic" },
        commit: commitExample,
        "fix-commit": commitExample,
      },
    ),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      if (params.op === "branch")
        return executeApi("vcs_write", [params.op, params.name], pi, ctx.cwd);
      if (params.op === "push")
        return executeApi(
          "vcs_write",
          [params.op, ...(params.ref === undefined ? [] : [params.ref])],
          pi,
          ctx.cwd,
        );
      return executeApi(
        "vcs_write",
        [params.op, params.message, ...params.files],
        pi,
        ctx.cwd,
      );
    },
  });

  // GitHub's CLI vocabulary is a provider extension, not part of the neutral
  // operation fields. Each option owns its schema and lowering flag together.
  function githubOptions<
    Fields extends Record<
      string,
      { schema: Parameters<typeof z.object>[0][string]; flag: string }
    >,
  >(fields: Fields) {
    const entries = Object.entries(fields);
    const shape = Object.fromEntries(
      entries.map(([name, field]) => [name, field.schema]),
    ) as {
      [Name in keyof Fields]: Fields[Name]["schema"];
    };
    return {
      schema: z.object(shape).strict().optional(),
      append(
        args: string[],
        values: Record<string, Parameters<typeof option>[2]> | undefined,
      ) {
        if (values === undefined) return;
        for (const [name, field] of entries)
          option(args, field.flag, values[name]);
      },
    };
  }
  const githubOutput = githubOptions({
    jq: { schema: text.optional(), flag: "--jq" },
    template: { schema: text.optional(), flag: "--template" },
  });
  const githubCreate = githubOptions({
    fill: { schema: z.boolean().optional(), flag: "--fill" },
    fillFirst: { schema: z.boolean().optional(), flag: "--fill-first" },
    fillVerbose: { schema: z.boolean().optional(), flag: "--fill-verbose" },
    noMaintainerEdit: {
      schema: z.boolean().optional(),
      flag: "--no-maintainer-edit",
    },
    editor: { schema: z.boolean().optional(), flag: "--editor" },
    web: { schema: z.boolean().optional(), flag: "--web" },
    recover: { schema: text.optional(), flag: "--recover" },
    templateFile: { schema: text.optional(), flag: "--template" },
    dryRun: { schema: z.boolean().optional(), flag: "--dry-run" },
  });
  const githubComment = githubOptions({
    editor: { schema: z.boolean().optional(), flag: "--editor" },
    web: { schema: z.boolean().optional(), flag: "--web" },
    yes: { schema: z.boolean().optional(), flag: "--yes" },
  });
  const outputFields = {
    repo: text.optional(),
    json: strings.min(1).optional(),
    web: z.boolean().optional(),
    github: githubOutput.schema,
  };
  const bodyFields = { attachments: strings.optional() };
  // Body alternatives are distinct closed shapes, so exclusivity is visible
  // to both runtime validation and the model-facing JSON Schema.
  function bodyOperation<Shape extends Parameters<typeof z.object>[0]>(
    shape: Shape,
  ) {
    return z.union([
      z.object({ ...shape, body: z.string() }).strict(),
      z.object({ ...shape, bodyFile: text }).strict(),
      z.object(shape).strict(),
    ]);
  }

  pi.registerTool({
    name: "forge",
    label: "Forge",
    renderResult,
    description:
      "Forge operations with named fields, never CLI flags. pr/issue identify a number, URL, or (PR only) branch; absent pr selects the current branch. JSON field names are supplied as a list. body and bodyFile are mutually exclusive. GitHub-only options such as jq, commit-based fill, and editor flows belong in github. Backend capability checks remain authoritative.",
    parameters: operationSchema(
      "forge",
      z.union([
        z.object({ op: z.literal("detect") }).strict(),
        z.object({ op: z.literal("supports"), operation: text }).strict(),
        z
          .object({
            op: z.literal("pr-view"),
            pr: selector.optional(),
            comments: z.boolean().optional(),
            ...outputFields,
          })
          .strict(),
        z
          .object({
            op: z.literal("issue-view"),
            issue: selector,
            comments: z.boolean().optional(),
            ...outputFields,
          })
          .strict(),
        z
          .object({
            op: z.literal("pr-checks"),
            pr: selector.optional(),
            ...outputFields,
            watch: z.boolean().optional(),
            required: z.boolean().optional(),
            failFast: z.boolean().optional(),
            interval: z.number().int().positive().optional(),
          })
          .strict(),
        bodyOperation({
          op: z.literal("pr-create"),
          repo: text.optional(),
          title: text.optional(),
          ...bodyFields,
          base: text.optional(),
          head: text.optional(),
          draft: z.boolean().optional(),
          reviewers: strings.optional(),
          assignees: strings.optional(),
          labels: strings.optional(),
          projects: strings.optional(),
          milestone: text.optional(),
          github: githubCreate.schema,
        }),
        bodyOperation({
          op: z.literal("pr-edit"),
          pr: selector.optional(),
          repo: text.optional(),
          title: text.optional(),
          ...bodyFields,
          base: text.optional(),
          milestone: text.optional(),
          removeMilestone: z.boolean().optional(),
          addAssignees: strings.optional(),
          removeAssignees: strings.optional(),
          addLabels: strings.optional(),
          removeLabels: strings.optional(),
          addProjects: strings.optional(),
          removeProjects: strings.optional(),
          addReviewers: strings.optional(),
          removeReviewers: strings.optional(),
        }),
        bodyOperation({
          op: z.literal("pr-comment"),
          pr: selector.optional(),
          repo: text.optional(),
          ...bodyFields,
          editLast: z.boolean().optional(),
          deleteLast: z.boolean().optional(),
          createIfNone: z.boolean().optional(),
          github: githubComment.schema,
        }),
      ]),
      {
        supports: { operation: "pr-view" },
        "issue-view": { issue: "81" },
      },
    ),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      const args: string[] = [];
      if (params.op === "detect")
        return executeApi("forge", [params.op], pi, ctx.cwd);
      if (params.op === "supports")
        return executeApi("forge", [params.op, params.operation], pi, ctx.cwd);
      if ("pr" in params && params.pr !== undefined) args.push(params.pr);
      if (params.op === "issue-view") args.push(params.issue);
      option(args, "--repo", params.repo);
      switch (params.op) {
        case "pr-view":
        case "issue-view":
        case "pr-checks":
          option(args, "--json", params.json?.join(","));
          githubOutput.append(args, params.github);
          option(args, "--web", params.web);
          if (params.op === "pr-checks") {
            option(args, "--watch", params.watch);
            option(args, "--required", params.required);
            option(args, "--fail-fast", params.failFast);
            option(args, "--interval", params.interval);
          } else option(args, "--comments", params.comments);
          return executeApi("forge", [params.op, ...args], pi, ctx.cwd);
        case "pr-create":
          option(args, "--title", params.title);
          option(args, "--base", params.base);
          option(args, "--head", params.head);
          option(args, "--draft", params.draft);
          githubCreate.append(args, params.github);
          option(args, "--reviewer", params.reviewers);
          option(args, "--assignee", params.assignees);
          option(args, "--label", params.labels);
          option(args, "--project", params.projects);
          option(args, "--milestone", params.milestone);
          break;
        case "pr-edit":
          option(args, "--title", params.title);
          option(args, "--base", params.base);
          option(args, "--milestone", params.milestone);
          option(args, "--remove-milestone", params.removeMilestone);
          option(args, "--add-assignee", params.addAssignees);
          option(args, "--remove-assignee", params.removeAssignees);
          option(args, "--add-label", params.addLabels);
          option(args, "--remove-label", params.removeLabels);
          option(args, "--add-project", params.addProjects);
          option(args, "--remove-project", params.removeProjects);
          option(args, "--add-reviewer", params.addReviewers);
          option(args, "--remove-reviewer", params.removeReviewers);
          break;
        case "pr-comment":
          option(args, "--edit-last", params.editLast);
          option(args, "--delete-last", params.deleteLast);
          option(args, "--create-if-none", params.createIfNone);
          githubComment.append(args, params.github);
          break;
      }
      option(
        args,
        "--body-file",
        "bodyFile" in params ? params.bodyFile : undefined,
      );
      option(args, "--attach", params.attachments);
      return executeForge(
        params.op,
        args,
        "body" in params ? params.body : undefined,
        pi,
        ctx,
      );
    },
  });

  const cliField = "cli";
  const cliSeedField = "cli_seed";
  const cliShape = { field: z.literal(cliField) };
  const cliSeedShape = {
    field: z.literal(cliSeedField),
    from: z.enum(workflowEntryPoints),
  };
  // The one rule for unrecognized keys across both arms: each arm's own shape
  // owns the recognized set (plus `from`, which the cli hint owns), and the cli
  // arm's sibling-arm guidance precedes the key enumeration in the same single
  // issue. It runs as the union's refinement, so a misspelled `field` never
  // sees the hint — the arms' literals reject it first.
  function checkWorkflowKeys(
    value: Record<string, unknown>,
    ctx: { addIssue(issue: { message: string }): void },
  ): void {
    const cli = value.field === cliField;
    const knownKeys = cli
      ? [...Object.keys(cliShape), "from"]
      : Object.keys(cliSeedShape);
    const hint =
      cli && Object.hasOwn(value, "from")
        ? `cli takes no "from"; use the sibling arm { field: "${cliSeedField}", from: <entry point> } to supply one`
        : undefined;
    const others = Object.keys(value).filter((key) => !knownKeys.includes(key));
    const parts = [
      hint,
      others.length > 0
        ? `unrecognized keys: ${others.map(JSON.stringify).join(", ")}`
        : undefined,
    ].filter((part): part is string => part !== undefined);
    if (parts.length > 0) ctx.addIssue({ message: parts.join("; ") });
  }
  const workflowArms = z.union([
    z.object(cliShape).passthrough(),
    z.object(cliSeedShape).passthrough(),
  ]);
  const workflowJson = workflowArms.toJsonSchema() as {
    anyOf: Array<Record<string, unknown>>;
  };
  pi.registerTool({
    name: "workflow",
    label: "Workflow",
    renderResult,
    description:
      "Evaluate the Nickel /do workflow. Use field cli for the next-step decision or cli_seed with a declared entry point to seed/resume.",
    // The model-facing schema stays closed like the deleted `.strict()` arms
    // (each emitted arm carries additionalProperties: false) while the runtime
    // refinement names unrecognized keys in one issue. The emission override
    // wraps the union whose members stay pure, so union errors keep routing
    // through the `field` discriminant to the aimed arm.
    parameters: pi.arktype.withJsonSchema(
      workflowArms.superRefine(checkWorkflowKeys),
      {
        ...workflowJson,
        anyOf: workflowJson.anyOf.map((arm) => ({
          ...arm,
          additionalProperties: false,
        })),
      },
    ),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      const state = await runApi("agency_driver", ["state"], pi, ctx.cwd);
      if (state.exit !== 0) {
        throw new Error(
          state.stderr || "workflow: unable to load workflow state",
        );
      }
      const request =
        params.field === cliField
          ? {
              operation: cliField,
              cwd: ctx.cwd,
              state_source: JSON.stringify(state.value),
            }
          : {
              operation: cliSeedField,
              seed: params.from,
              cwd: ctx.cwd,
              state_source: JSON.stringify(state.value),
            };
      const result = await evaluateWorkflow(request);
      if (result.exit !== 0) {
        throw new Error(
          result.stderr ||
            result.stdout ||
            `workflow: evaluation failed with exit ${result.exit}`,
        );
      }
      return toolResult(params.field, result);
    },
  });

  const boolean = z.boolean();
  const recordedStep = z
    .object({
      name: step,
      status,
      verification: z.string(),
      startedAt: text,
      completedAt: text,
      reason: text.optional(),
    })
    .strict();
  const pendingStep = z.object({ name: step, startedAt: text }).strict();
  const completion = {
    status,
    verification: z.string().optional(),
    reason: text.optional(),
  };
  // These keys define both the typed cases and the custom-field exclusion.
  const stateValues = {
    review: boolean,
    noVcs: boolean,
    minimal: boolean,
    hasEvidence: boolean,
    supportsPrCreate: boolean,
    supportsPrComment: boolean,
    supportsIssueView: boolean,
    supportsPrChecks: boolean,
    requireRemote: boolean,
    active: z.enum(activeStatuses),
    status: z.enum(workflowStatuses),
    from: z.enum(workflowEntryPoints),
    steps: z.array(recordedStep),
    pendingStep: pendingStep.nullable(),
    // The jobs ledger is driver-owned (job-start/job-end only): a value
    // schema that always rejects keeps it out of custom string fields and
    // makes every set spelling unparseable. The wire schema says the same
    // (`not: {}`), as the deleted z.never() emitted.
    jobs: pi.arktype.withJsonSchema(
      z
        .unknown()
        .refine(
          () => false,
          "never set directly; the jobs ledger is driver-owned (job-start/job-end only)",
        ),
      { not: {} },
    ),
  };
  const stepExample = { step: workflowSteps[0] };
  const completionExample = { status: "passed", verification: "Checks passed" };

  pi.registerTool({
    name: "agency_driver",
    label: "Agency Driver",
    renderResult,
    description:
      "Advance/inspect /do state with operation-specific named fields. init accepts task/review/noVcs/minimal/restart/from; base and stack belong to sync and are mutually exclusive. start/skip use step; end uses status/verification/reason. Two skip spellings: skip records a scheduler-level skip (step not yet started, refuses on an active step); end with status skipped records a node-local skip (step already active) and requires a reason. job-start records a bounded worker job (id/name/step, optional budgetMinutes 1-120, driver-computed timestamps); job-end resolves it with an outcome plus optional verification. set takes typed value: booleans for capability/options, structured values for steps/pendingStep, strings for custom fields; the jobs ledger itself is never set directly. Step names and entry points come from the workflow manifest. No raw CLI args.",
    parameters: operationSchema(
      "agency_driver",
      z.union([
        z
          .object({
            op: z.literal("init"),
            task: text
              .refine(
                (value) => !value.startsWith("--"),
                "Task must not be a CLI flag",
              )
              .optional(),
            review: z.boolean().optional(),
            noVcs: z.boolean().optional(),
            minimal: z.boolean().optional(),
            restart: z.boolean().optional(),
            from: z.enum(workflowEntryPoints).optional(),
          })
          .strict()
          .refine(
            (value) =>
              !value.review ||
              value.from === undefined ||
              value.from === "default",
            "review requires the default entry point",
          ),
        z.object({ op: z.enum(["start", "step-start"]), step }).strict(),
        z.object({ op: z.enum(["end", "step-end"]), ...completion }).strict(),
        z.object({ op: z.literal("skip"), step, reason: text }).strict(),
        z
          .object({
            op: z.literal("job-start"),
            id: text,
            name: text,
            step,
            budgetMinutes: z.number().int().min(1).max(120).optional(),
          })
          .strict(),
        z
          .object({
            op: z.literal("job-end"),
            id: text,
            outcome: z.enum(allJobOutcomes),
            // The driver maps "" to absent, so an empty reason would fail the
            // non-completed outcome rule only after passing the schema — the
            // contract must reject it up front instead.
            verification: z.string().min(1).optional(),
          })
          .strict(),
        z.object({ op: z.literal("summary") }).strict(),
        z.object({ op: z.literal("state") }).strict(),
        z.object({ op: z.literal("migrate") }).strict(),
        z.object({ op: z.literal("sync"), noVcs: z.boolean() }).strict(),
        z
          .object({
            op: z.literal("sync"),
            noVcs: z.literal(false),
            base: text,
          })
          .strict(),
        z
          .object({
            op: z.literal("sync"),
            noVcs: z.literal(false),
            stack: z.literal(true),
          })
          .strict(),
        ...Object.entries(stateValues).map(([field, value]) =>
          z
            .object({ op: z.literal("set"), field: z.literal(field), value })
            .strict(),
        ),
        // State intentionally supports additional string fields. Exclude typed
        // fields here so malformed typed values cannot fall through to this arm.
        z
          .object({
            op: z.literal("set"),
            field: text.refine(
              (value) => !Object.hasOwn(stateValues, value),
              "Use the typed value for this field",
            ),
            value: text,
          })
          .strict(),
        z
          .object({
            op: z.literal("step"),
            step,
            status,
            verification: z.string(),
            startedAt: text,
            completedAt: text,
            reason: text.optional(),
          })
          .strict(),
      ]),
      {
        start: stepExample,
        "step-start": stepExample,
        end: completionExample,
        "step-end": completionExample,
        skip: { ...stepExample, reason: "Not required for this task" },
        "job-start": { ...stepExample, id: "worker-1", name: "Review changes" },
        "job-end": { id: "worker-1", outcome: "completed" },
        sync: { noVcs: true },
        set: { field: "minimal", value: true },
        step: {
          ...stepExample,
          ...completionExample,
          startedAt: "2026-01-01T00:00:00Z",
          completedAt: "2026-01-01T00:00:01Z",
        },
      },
    ),
    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      const args: string[] = [params.op];
      switch (params.op) {
        case "init":
          option(args, "--review", params.review);
          option(args, "--no-vcs", params.noVcs);
          option(args, "--minimal", params.minimal);
          option(args, "--restart", params.restart);
          if (params.from !== undefined) args.push("--from=" + params.from);
          if (params.task !== undefined) args.push(params.task);
          break;
        case "start":
        case "step-start":
          args.push(params.step);
          break;
        case "end":
        case "step-end":
          args.push(params.status);
          if (params.verification !== undefined || params.reason !== undefined)
            args.push(params.verification ?? "");
          if (params.reason !== undefined) args.push(params.reason);
          break;
        case "skip":
          args.push(params.step, params.reason);
          break;
        case "job-start":
          args.push(params.id, params.name, params.step);
          if (params.budgetMinutes !== undefined)
            args.push(String(params.budgetMinutes));
          break;
        case "job-end":
          args.push(params.id, params.outcome);
          if (params.verification !== undefined) args.push(params.verification);
          break;
        case "summary":
          break;
        case "sync":
          args.push(String(params.noVcs));
          option(args, "--base", "base" in params ? params.base : undefined);
          option(args, "--stack", "stack" in params ? params.stack : undefined);
          break;
        case "set":
          args.push(
            params.field,
            typeof params.value === "string"
              ? params.value
              : JSON.stringify(params.value),
          );
          break;
        case "step":
          args.push(
            params.step,
            params.status,
            params.verification,
            params.startedAt,
            params.completedAt,
          );
          if (params.reason !== undefined) args.push(params.reason);
          break;
      }
      return executeApi("agency_driver", args, pi, ctx.cwd);
    },
  });
}
