import { describe, test, expect } from "vitest";
import * as Result from "effect/Result";
import * as Forge from "../../src/do/forge.js";
import { ForgeKind, wire } from "../../src/vocabularies.js";

const kindOf = (kind: ForgeKind): string => wire(kind);

describe("forge", () => {
  test("forge override has highest precedence", () => {
    expect(
      kindOf(
        Forge.detectForge(
          "bitbucket",
          "github",
          Result.succeed("https://github.com/example/project.git"),
        ),
      ),
    ).toBe("bitbucket");
  });

  test("forge state precedes remote URL", () => {
    expect(
      kindOf(
        Forge.detectForge(
          null,
          "bitbucket",
          Result.succeed("https://github.com/example/project.git"),
        ),
      ),
    ).toBe("bitbucket");
  });

  test("forge remote URL is fallback", () => {
    expect(
      kindOf(
        Forge.detectForge(
          null,
          null,
          Result.succeed("https://github.com/example/project.git"),
        ),
      ),
    ).toBe("github");
  });

  test("github URL classification", () => {
    expect(
      kindOf(Forge.classifyUrl("https://github.com/example/project.git")),
    ).toBe("github");
  });

  test("bitbucket URL classification", () => {
    expect(
      kindOf(Forge.classifyUrl("ssh://git@bitbucket.org/example/project.git")),
    ).toBe("bitbucket");
  });

  test("unknown URL classification", () => {
    expect(
      kindOf(Forge.classifyUrl("https://gitlab.com/example/project.git")),
    ).toBe("unknown");
  });

  test("github supports pull request view", () => {
    expect(Forge.supports(ForgeKind.github(), "pr-view")).toBe(true);
  });

  test("github supports issue checks", () => {
    expect(Forge.supports(ForgeKind.github(), "pr-checks")).toBe(true);
  });

  test("bitbucket has no supported operations", () => {
    expect(Forge.supports(ForgeKind.bitbucket(), "pr-create")).toBe(false);
  });

  test("unknown forge has no supported operations", () => {
    expect(Forge.supports(ForgeKind.unknown(), "issue-view")).toBe(false);
  });
});
