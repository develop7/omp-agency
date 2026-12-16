// Executable names used by the workflow's process boundary.
// Keeping these names in one module leaves one indirection point for future
// path overrides, instrumentation, or test fakes.

export const git = "git";
export const jj = "jj";
export const gh = "gh";
