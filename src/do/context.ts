// Shared workflow contracts: resolved context, store identity, VCS/forge kinds.
// Resolution happens in the adapter (ops.ts); providers only consume the value.

/** Detected version-control backend, or `unknown` when neither is present. */
export type VcsKind = "git" | "jj" | "unknown";

/** Detected forge host, or `unknown` when no supported host matches. */
export type ForgeKind = "github" | "bitbucket" | "unknown";

// One resolved worktree database and the canonical path that owns it.
export type StoreIdentity = {
  dbPath: string;
  workspacePath: string;
};

// Immutable capabilities and resolved inputs shared by one workflow run.
// captureOutput controls subprocess providers; the Nickel bridge always
// captures its subprocess output because it communicates over stdin/stdout.
export type WorkflowContext = {
  stateDir: string;
  store: StoreIdentity;
  vcs: VcsKind;
  forge: ForgeKind;
  base: string | undefined;
  captureOutput: boolean;
};

// The shared corrupt-state error shape: which reader failed, the underlying
// read error, and what to do about it. The subject names the actual store,
// never a working-tree file that the current backend does not write.
export function stateCorruptError(
  label: string,
  error: string,
  remedy: string,
): string {
  return `${label}: workflow state store is corrupt or unreadable — ${error}; ${remedy}`;
}
