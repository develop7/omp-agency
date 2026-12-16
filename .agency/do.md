# /do config

All commands below self-route through the pinned Nix toolchain (esbuild,
bats, shellcheck, actionlint, git, jj, Node.js, just — see the root
`flake.nix`); run them as-is from a bare host. Enter `nix develop`
only to get the tools on PATH directly. `just build` esbuilds the TypeScript
core (`src/do/api.ts`, `src/do/cli.ts`) into `dist/`. The Nickel WASM evaluator artifact
is produced by `nickelVmWasm`; `just nickel-build` installs it into `nickel-vm/dist/` (see `nickel-vm/README.md` for the
resolver-order patch).

## Format command

just fmt

## Check command

just lint

## Test command

just test

This repo's TypeScript core tests are module-level unit tests under
`tests/do/`, mirroring the implementation modules under `src/do/` (for example,
`ops.ts` is covered by `ops.test.ts`). Resolve a coverage gap by comparing the `vcs_read` tool with
`{ op: "diff-names" }` (changed source files) against those mirrored test
paths. The `tests/` bats suites provide bundle-level black-box coverage for the
CLI and should also be considered when a source change affects a bundled
entrypoint.

Test files under `tests/` still mirror the repo-root `skills/` structure; use the
matching `tests/unit/skills/do/` or `tests/integration/skills/do/` suite for
workflow behavior.

## CI command

just ci

## Documentation

README.md — keep the Development section in sync with the available just recipes.
