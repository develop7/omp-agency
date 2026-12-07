---
name: research
description: Research the task thoroughly before writing code.
---

# Research

## Requires

- Task prompt or issue URL

## Ensures

- Research map: file paths, intended approach, key constraints
- Plan (if `--review`)

## Strategies

- If given a GitHub issue URL **and** `supportsIssueView` is true (read from state), fetch it with the
  `forge` tool using `{ op: "issue-view", issue: <url> }`. On forges that don't support issue viewing,
  treat any issue-like URL as opaque context — use the prompt text as-is. (Bitbucket issue/Jira
  fetching is tracked in #10.)
- **Never assume** how something works. Read the code. Check the config.
- If the prompt involves external tools/libraries, prefer `git clone` to a scratch dir (e.g.
  `/tmp/<name>`) at the version the project actually uses, then read the source on disk with
  `read`/`grep`/`glob`. Fall back to `web_search` only when the source genuinely isn't a clonable repo.

**Keep the main context lean.** Before your third `read` in this step, delegate the rest via the `task`
tool (`agent: "scout"`). Main-context reads are reserved for (a) specific files the user named in the
prompt, and (b) verifying a specific file:line a scout cited — only with a ranged `path:N-M` selector
(`offset`/`limit` args are ignored and return the whole file), never full-file. Anything that smells like "map the codebase", "find all callers", "understand how X works
across the repo" — delegate. The scout returns a file:line map; keep that map and reference it in
later steps instead of re-reading. Use `grep`/`glob` before `read`: if the question can be answered by
searching, don't open the file.

**Verify**: can articulate what needs to change, where, and why, with file:line citations drawn from
the research map (not re-read in main context).
