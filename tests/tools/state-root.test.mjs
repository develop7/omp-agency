import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import {
  initState,
  readState,
  stateDbPath,
  withIsolatedRepo,
} from "./helpers.mjs";

// OMP 19.x hosts expose no getAgentDir(); the API must resolve its default
// state location from the environment instead of the host.
test("tools resolve state from the environment when the host lacks getAgentDir", async () => {
  await withIsolatedRepo(async (cwd) => {
    const agentDir = join(cwd, "agent");
    await mkdir(agentDir);
    delete process.env.AGENCY_STATE_DIR;
    process.env.PI_CODING_AGENT_DIR = agentDir;
    await initState(cwd);
    assert.equal((await readState(cwd)).workflow, "do");
    assert.ok(
      existsSync(stateDbPath(cwd, join(agentDir, "agency"))),
      "state database must live under PI_CODING_AGENT_DIR/agency",
    );
  });
});
