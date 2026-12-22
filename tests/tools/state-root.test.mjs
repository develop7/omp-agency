import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  initState,
  readState,
  stateDbPath,
  withIsolatedRepo,
} from "./helpers.mjs";

// OMP 19.x hosts expose no getAgentDir(). initState/readState register the
// built extension bundle through registerTools(), whose host stub omits
// getAgentDir, so the API must resolve its state location from the environment.
test("tools resolve state from the environment when the host lacks getAgentDir", async () => {
  await withIsolatedRepo(async (cwd) => {
    const agentDir = join(cwd, "agent");
    // withIsolatedRepo snapshots and restores process.env in its finally block.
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
