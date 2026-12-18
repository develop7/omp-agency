import { describe, test, expect } from "vitest";
import * as Result from "effect/Result";
import * as Vcs from "../../src/do/vcs.js";
import { wire } from "../../src/vocabularies.js";

describe("vcs", () => {
  test("VCS override has highest precedence", () => {
    expect(wire(Vcs.detectVcs("git", "jj", true, false))).toBe("git");
  });

  test("state VCS precedes filesystem", () => {
    expect(wire(Vcs.detectVcs(null, "jj", false, true))).toBe("jj");
  });

  test("jj filesystem precedes git filesystem", () => {
    expect(wire(Vcs.detectVcs(null, null, true, true))).toBe("jj");
  });

  test("detect parses", () => {
    const parsed = Vcs.parseVcsOp(["detect"]);
    expect(Result.isSuccess(parsed)).toBe(true);
    if (Result.isSuccess(parsed)) {
      expect(parsed.success._tag).toBe("Detect");
    }
  });

  test("commit preserves message and file arguments", () => {
    const parsed = Vcs.parseVcsOp(["commit", "message", "src/Main.purs"]);
    expect(Result.isSuccess(parsed)).toBe(true);
    if (Result.isSuccess(parsed)) {
      expect(parsed.success._tag).toBe("Commit");
      if (parsed.success._tag === "Commit") {
        expect(parsed.success.message).toBe("message");
        expect(parsed.success.paths).toEqual(["src/Main.purs"]);
      }
    }
  });

  test("refresh-default-branch parses", () => {
    const parsed = Vcs.parseVcsOp(["refresh-default-branch"]);
    expect(Result.isSuccess(parsed)).toBe(true);
    if (Result.isSuccess(parsed)) {
      expect(parsed.success._tag).toBe("RefreshDefaultBranch");
    }
  });

  test("fast-forward-if-safe parses", () => {
    const parsed = Vcs.parseVcsOp(["fast-forward-if-safe"]);
    expect(Result.isSuccess(parsed)).toBe(true);
    if (Result.isSuccess(parsed)) {
      expect(parsed.success._tag).toBe("FastForwardIfSafe");
    }
  });
});
