// Canonical UTC-second ISO timestamps: the exact wire format the legacy shell
// protocol requires. Pure, so the state codec and tests share one implementation.

import * as Result from "effect/Result";

/** Render a Date exactly as nowIso: whole seconds, always UTC with a Z. */
function canonicalIso(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

/** Current time in the canonical format. */
export function nowIso(): string {
  return canonicalIso(new Date());
}

/** Render epoch seconds in the same canonical UTC format as nowIso. */
export function formatEpochIso(epoch: number): string {
  return canonicalIso(new Date(epoch * 1000));
}

/** True for exactly `YYYY-MM-DDTHH:MM:SSZ` with a round-trippable value. */
export function isCanonicalIso(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.valueOf()) && canonicalIso(date) === value;
}

/**
 * Convert an exact UTC-second ISO timestamp to epoch seconds.
 * The failure carries the legacy error text for any non-canonical value.
 */
export function isoToEpoch(value: string): Result.Result<number, string> {
  if (!isCanonicalIso(value))
    return Result.fail(`invalid timestamp '${value}'`);
  return Result.succeed(Math.floor(new Date(value).valueOf() / 1000));
}
