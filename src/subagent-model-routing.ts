/**
 * Spawn-time model routing for paired reviewer agents.
 *
 * Rotates model selection across the user-configured pool (`modelRoles.<role>`
 * comma-separated value) and ensures children of the same `task` batch land on
 * different models. No hardcoded model names — the pool comes entirely from
 * the event's expanded `patterns`.
 *
 * Contract: alias → eligible pool; literal selector → user pin (skipped).
 * Returning multiple models supplies the child's attempt list; core ignores
 * `retry.fallbackChains.<role>` for multi-pattern roles.
 */

import type {
  BeforeSubagentSpawnEvent,
  BeforeSubagentSpawnEventResult,
  ExtensionContext,
} from "@oh-my-pi/pi-coding-agent";

/** Agents that participate in pool rotation. Routing scope, not model config. */
const ROUTED_AGENTS = new Set(["hickey", "lowy"]);

/** Maximum tracked batches before FIFO eviction. */
const MAX_BATCHES = 32;

export function createSubagentModelRouter() {
  // Per-session state: the factory closure is rebound per session without
  // re-evaluating the module graph (extensions/loader.ts:753-754).
  const cursors = new Map<string, number>();
  const batches = new Map<string, Set<string>>();

  return function onSpawn(
    event: BeforeSubagentSpawnEvent,
    ctx: ExtensionContext,
  ): BeforeSubagentSpawnEventResult | undefined {
    if (!ROUTED_AGENTS.has(event.agent)) return;
    if (!event.modelRole) return; // literal/per-call pin — leave alone

    const pool = [...new Set(event.patterns)].filter(
      (s) => ctx.models.resolve(s) !== undefined,
    );
    if (pool.length <= 1) return;

    const n = cursors.get(event.agent) ?? 0;
    cursors.set(event.agent, n + 1);

    // Batch-scoped exclusion: all children of one task call must differ.
    const batchId = event.parentToolCallId;
    const avoid = (batchId && batches.get(batchId)) ?? new Set<string>();

    // Stable modulus + forward-skip: rotation coverage does not depend on
    // how many entries the exclusion filter removes.
    const picked = pool
      .map((_, i) => pool[(n + i) % pool.length])
      .find((m) => !avoid.has(m));
    if (!picked) return; // all excluded — defer to core (differ not guaranteed)

    if (batchId) {
      let batch = batches.get(batchId);
      if (!batch) {
        if (batches.size >= MAX_BATCHES) {
          const oldest = batches.keys().next().value;
          if (oldest !== undefined) batches.delete(oldest);
        }
        batch = new Set();
        batches.set(batchId, batch);
      }
      batch.add(picked);
    }

    return {
      model: [picked, ...pool.filter((m) => m !== picked)],
      note: `${picked} (pool: @${event.modelRole})`,
    };
  };
}
