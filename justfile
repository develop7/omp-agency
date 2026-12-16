repo := justfile_directory()

# Route every recipe through the pinned Nix toolchain. No-op inside the
# dev shell (`nix develop`), so recipes stay recursion-safe there.
nix_shell := if env('IN_NIX_SHELL', '') != '' { '' } else { 'nix develop ' + repo + ' --accept-flake-config -c' }

# Run the TS core unit tests (vitest), the typed tool boundary suite, and
# all bats tests (unit + integration).
test: test-tools test-do
    {{ nix_shell }} env REPO_ROOT={{ repo }} bats -r tests/

# Run the TypeScript core unit tests (vitest).
test-do:
    {{ nix_shell }} npx vitest run tests/do

# Install the lockfile-pinned Node dependencies for all Node consumers.
node-deps:
    {{ nix_shell }} npm ci

# Build the extension with the pinned esbuild and run boundary tests against
# OMP's own zod builder (the @oh-my-pi/omptype facade, pinned to the OMP
# version) and the real API. npm ci is deterministic from the committed
# lockfile.
test-tools: build nickel-build node-deps
    {{ nix_shell }} esbuild src/do/api.ts --bundle --format=esm --platform=node --packages=external --outfile=dist/agency-api.js
    {{ nix_shell }} esbuild src/do/cli.ts --bundle --format=esm --platform=node --packages=external --outfile=dist/agency-do.js
    {{ nix_shell }} esbuild src/agency-tools.ts --bundle --format=esm --platform=node --packages=external --external:../dist/agency-api.js --external:../nickel-vm/scripts/workflow-runtime.mjs --outfile=dist/agency-tools.mjs
    {{ nix_shell }} npm run test:tools

# Run unit tests only (black-box, no VCS fixtures). Builds first: some suites
# invoke the generated CLI artifact a clean checkout does not ship.
test-unit: build nickel-build
    {{ nix_shell }} env REPO_ROOT={{ repo }} bats -r tests/unit/

# Run integration tests (real git fixtures). Builds first for the same reason.
test-integration: build nickel-build
    {{ nix_shell }} env REPO_ROOT={{ repo }} bats -r tests/integration/

# Run the Nickel WASM VM unit tests in the artifact's build profile. Debug
# asserts stay out on purpose: nickel-lang-core 0.18.0's fixpoint debug_assert
# (value.is_constant() in eval/fixpoint.rs) misfires on open record-contract
# application in debug builds, while the shipped WASM is release and smoke
# verifies release semantics byte-for-byte.
test-vm:
    {{ nix_shell }} bash -c 'cd nickel-vm && cargo test --release'

# Run shellcheck on all bash scripts
# SC2148/SC1113/SC2096: scripts are intentionally shebang-less (run via `bash script`)
lint:
    {{ nix_shell }} bash -c 'find scripts tests/helpers \
        -type f \( -name "*.sh" -o -name "*.bash" \) \
        -exec shellcheck --shell=bash --exclude=SC2148,SC1113,SC2096 {} +'

# Lint skill markdown: no raw VCS/forge commands where the vcs_* / forge tools
# should be used. Scans the real skills/ tree, not test fixtures.
lint-skills:
    {{ nix_shell }} bash scripts/lint-vcs-refs.sh

# Lint GitHub Actions workflow files with actionlint. `cd` to the repo
# root first so bare invocation resolves `.github/workflows/` from a
# cwd-stable location (actionlint exits 3 when no project is found in
# any parent directory — a git-root requirement that does not constrain
# the justfile's own cwd). Non-zero exit on any finding is CI-gateable.
lint-workflows:
    {{ nix_shell }} bash -c 'cd "{{ repo }}" && actionlint'

# Format all source files via treefmt (nix fmt).
fmt: node-deps
    {{ nix_shell }} nix fmt

# CI gate: fail if any file would be reformatted. Uses --ci mode (enables
# --no-cache and --fail-on-change). The treefmt binary comes from the devShell.
fmt-check: node-deps
    {{ nix_shell }} treefmt --ci --no-cache

workflow-vocabulary:
    {{ nix_shell }} node scripts/generate-workflow-vocabulary.mjs

# Build the CLI/API bundles from the TypeScript sources.
# Keep the checkout's generated vocabulary current for TypeScript consumers too.
build: workflow-vocabulary
    mkdir -p dist
    {{ nix_shell }} esbuild src/do/api.ts --bundle --format=esm --platform=node --packages=external --outfile=dist/agency-api.js
    {{ nix_shell }} esbuild src/do/cli.ts --bundle --format=esm --platform=node --packages=external --outfile=dist/agency-do.js

# Full CI: bats + typed tool boundary + TS core and VM unit tests + all quality gates.
ci: test test-vm lint lint-workflows lint-skills fmt-check runtime-check

# Stage the minimal runtime package and verify it end-to-end: manifest paths,
# staged imports, catalog consistency (when --catalog is passed), and the
# Nickel workflow-contract smoke scenarios run against the staged runtime.
# Builds artifacts even in a clean checkout.
runtime-check out='dist-package': build nickel-build
    {{ nix_shell }} bash -c 'set -euo pipefail; \
      trap "rm -rf {{ out }}" EXIT; \
      node scripts/package-runtime.mjs --out {{ out }} --verify \
      && node nickel-vm/scripts/smoke.mjs'

# Build the Nickel WASM VM with the pinned toolchain and install it into
# nickel-vm/dist/ (the generated runtime artifact; no longer checked in).
nickel-build:
    @out=$(nix build {{ repo }}#nickelVmWasm --print-out-paths --no-link); \
      rm -rf nickel-vm/dist; \
      mkdir -p nickel-vm/dist; \
      cp -fr "$out/dist/." nickel-vm/dist/; \
      printf '{"type":"commonjs"}\n' > nickel-vm/dist/package.json
