import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, realpathSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { invoke, registerTools } from "./helpers.mjs";

// OMP 19.x hosts expose no getAgentDir(); the API must resolve its default
// state location from the environment instead of the host.
test("tools resolve state from the environment when the host lacks getAgentDir", async () => {
  const workspace = await mkdtemp(join(tmpdir(), "agency-workspace-"));
  const agentDir = await mkdtemp(join(tmpdir(), "agency-agent-"));
  const oldEnv = { ...process.env };
  try {
    delete process.env.AGENCY_STATE_DIR;
    process.env.PI_CODING_AGENT_DIR = agentDir;
    const tools = registerTools();
    await invoke(tools, "agency_driver", { op: "init" }, workspace);
    const result = await invoke(
      tools,
      "agency_driver",
      { op: "state" },
      workspace,
    );
    assert.equal(result.details.value.workflow, "do");
    const digest = createHash("sha256")
      .update(realpathSync.native(workspace))
      .digest("hex");
    assert.equal(
      existsSync(join(agentDir, "agency", `${digest}.db`)),
      true,
      "state database must live under PI_CODING_AGENT_DIR/agency",
    );
  } finally {
    for (const key of Object.keys(process.env)) {
      if (!(key in oldEnv)) delete process.env[key];
    }
    Object.assign(process.env, oldEnv);
    await rm(workspace, { recursive: true, force: true });
    await rm(agentDir, { recursive: true, force: true });
  }
});
