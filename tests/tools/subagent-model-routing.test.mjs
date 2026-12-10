import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createSubagentModelRouter } from "../../dist/agency-tools.mjs";
import { registerTools } from "./helpers.mjs";

// Minimal ExtensionContext double — only models.resolve matters.
function ctx(availableModels) {
  const set = new Set(availableModels);
  return {
    models: {
      resolve(spec) {
        return set.has(spec)
          ? { id: spec, provider: spec.split("/")[0] }
          : undefined;
      },
    },
  };
}

const ALL = ["a/x", "a/y", "b/z", "b/w"];

function event(overrides = {}) {
  return {
    type: "before_subagent_spawn",
    agent: "hickey",
    invocationKind: "task",
    modelRole: "task",
    patterns: [...ALL],
    spawnKey: "test:0",
    parentToolCallId: "tc-1",
    itemIndex: 0,
    ...overrides,
  };
}

describe("createSubagentModelRouter", () => {
  it("registers before_subagent_spawn handler", () => {
    const { handlers } = registerTools();
    assert.ok(
      handlers.has("before_subagent_spawn"),
      "before_subagent_spawn handler is registered",
    );
    assert.equal(typeof handlers.get("before_subagent_spawn"), "function");
  });

  it("returns undefined for non-routed agents", () => {
    const route = createSubagentModelRouter();
    assert.equal(route(event({ agent: "other" }), ctx(ALL)), undefined);
  });

  it("returns undefined when modelRole is absent (literal pin)", () => {
    const route = createSubagentModelRouter();
    assert.equal(route(event({ modelRole: undefined }), ctx(ALL)), undefined);
  });

  it("returns undefined for single-entry pools", () => {
    const route = createSubagentModelRouter();
    const e = event({ patterns: ["a/x"] });
    assert.equal(route(e, ctx(ALL)), undefined);
  });

  it("returns undefined when no models are available", () => {
    const route = createSubagentModelRouter();
    assert.equal(route(event(), ctx([])), undefined);
  });

  it("filters unavailable models from the pool", () => {
    const route = createSubagentModelRouter();
    const result = route(event(), ctx(["a/x", "b/z"]));
    assert.ok(result);
    assert.equal(result.model[0], "a/x");
    assert.deepEqual(result.model, ["a/x", "b/z"]);
  });

  it("rotates through the pool on successive spawns", () => {
    const route = createSubagentModelRouter();
    const picks = [];
    for (let i = 0; i < ALL.length; i++) {
      const r = route(
        event({ parentToolCallId: `tc-${i}`, itemIndex: 0 }),
        ctx(ALL),
      );
      assert.ok(r, `spawn ${i} returned undefined`);
      picks.push(r.model[0]);
    }
    // Each pick is unique — full cycle covers every entry.
    assert.equal(new Set(picks).size, ALL.length);
  });

  it("keeps rotation modulus stable under exclusion", () => {
    const route = createSubagentModelRouter();
    // Spawn hickey and lowy in the same batch — lowy excludes hickey's pick.
    const r1 = route(
      event({ agent: "hickey", parentToolCallId: "tc-b", itemIndex: 0 }),
      ctx(ALL),
    );
    const r2 = route(
      event({ agent: "lowy", parentToolCallId: "tc-b", itemIndex: 1 }),
      ctx(ALL),
    );
    assert.ok(r1);
    assert.ok(r2);
    assert.notEqual(r1.model[0], r2.model[0]);

    // Next batch: both advance by one. The second agent must not be pinned
    // to pool[1] forever — it should see different models over time.
    const r3 = route(
      event({ agent: "hickey", parentToolCallId: "tc-c", itemIndex: 0 }),
      ctx(ALL),
    );
    const r4 = route(
      event({ agent: "lowy", parentToolCallId: "tc-c", itemIndex: 1 }),
      ctx(ALL),
    );
    assert.ok(r3);
    assert.ok(r4);
    assert.notEqual(r3.model[0], r4.model[0]);
    // lowy's second pick differs from its first (rotation, not pinning).
    assert.notEqual(r2.model[0], r4.model[0]);
  });

  it("excludes same-agent siblings within a batch", () => {
    const route = createSubagentModelRouter();
    const r1 = route(
      event({ agent: "hickey", parentToolCallId: "tc-same", itemIndex: 0 }),
      ctx(ALL),
    );
    const r2 = route(
      event({ agent: "hickey", parentToolCallId: "tc-same", itemIndex: 1 }),
      ctx(ALL),
    );
    assert.ok(r1);
    assert.ok(r2);
    assert.notEqual(r1.model[0], r2.model[0]);
  });

  it("does not exclude across different batches", () => {
    const route = createSubagentModelRouter();
    const r1 = route(
      event({ parentToolCallId: "tc-x", itemIndex: 0 }),
      ctx(ALL),
    );
    const r2 = route(
      event({ parentToolCallId: "tc-y", itemIndex: 0 }),
      ctx(ALL),
    );
    assert.ok(r1);
    assert.ok(r2);
    // Different batches — no exclusion, but rotation advances.
    // r2 should be the next entry in the cycle, not the same as r1.
    assert.notEqual(r1.model[0], r2.model[0]);
  });

  it("returns undefined when all candidates are excluded", () => {
    const route = createSubagentModelRouter();
    const two = ["a/x", "a/y"];
    // Fill the batch with both models.
    route(
      event({ patterns: two, parentToolCallId: "tc-full", itemIndex: 0 }),
      ctx(two),
    );
    route(
      event({
        agent: "lowy",
        patterns: two,
        parentToolCallId: "tc-full",
        itemIndex: 1,
      }),
      ctx(two),
    );
    // Third spawn in the same batch — both excluded.
    const r = route(
      event({ patterns: two, parentToolCallId: "tc-full", itemIndex: 2 }),
      ctx(two),
    );
    assert.equal(r, undefined);
  });

  it("handles spawns without parentToolCallId (eval agent)", () => {
    const route = createSubagentModelRouter();
    const r1 = route(
      event({ parentToolCallId: undefined, itemIndex: undefined }),
      ctx(ALL),
    );
    assert.ok(r1);
    // Rotation still works without batch identity.
    const r2 = route(
      event({ parentToolCallId: undefined, itemIndex: undefined }),
      ctx(ALL),
    );
    assert.ok(r2);
    assert.notEqual(r1.model[0], r2.model[0]);
  });

  it("returns picked model first, rest as fallback chain", () => {
    const route = createSubagentModelRouter();
    const r = route(event(), ctx(ALL));
    assert.ok(r);
    assert.equal(r.model.length, ALL.length);
    assert.equal(r.model[0], ALL[0]); // first pick is pool[0]
    assert.deepEqual([...r.model].sort(), [...ALL].sort());
  });

  it("includes note with model and role, not counter index", () => {
    const route = createSubagentModelRouter();
    const r = route(event(), ctx(ALL));
    assert.ok(r);
    assert.ok(r.note.includes(r.model[0]));
    assert.ok(r.note.includes("@task"));
    assert.ok(!r.note.includes("rotation["));
    assert.ok(!r.note.includes("counter"));
  });

  it("evicts oldest batch when capacity is reached", () => {
    const route = createSubagentModelRouter();
    const two = ["a/x", "a/y"];

    // Fill batch tc-old with both models.
    route(
      event({ patterns: two, parentToolCallId: "tc-old", itemIndex: 0 }),
      ctx(two),
    );
    route(
      event({
        agent: "lowy",
        patterns: two,
        parentToolCallId: "tc-old",
        itemIndex: 1,
      }),
      ctx(two),
    );

    // Overflow the batch map (MAX_BATCHES = 32).
    for (let i = 0; i < 33; i++) {
      route(
        event({
          patterns: two,
          parentToolCallId: `tc-flood-${i}`,
          itemIndex: 0,
        }),
        ctx(two),
      );
    }

    // tc-old should be evicted — its picks no longer exclude.
    // A new spawn on tc-old's id starts fresh.
    const r = route(
      event({ patterns: two, parentToolCallId: "tc-old", itemIndex: 0 }),
      ctx(two),
    );
    assert.ok(r); // not blocked by stale exclusion
  });

  it("deduplicates patterns before pooling", () => {
    const route = createSubagentModelRouter();
    const dup = ["a/x", "a/x", "a/y", "a/y"];
    const r = route(event({ patterns: dup }), ctx(dup));
    assert.ok(r);
    assert.equal(r.model.length, 2);
  });
});
