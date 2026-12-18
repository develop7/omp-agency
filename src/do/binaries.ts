// Executable names used by the workflow's process boundary.
// Keeping these names in one module leaves one indirection point for future
// path overrides, instrumentation, or test fakes.

/** The git executable name. */
export const git = "git";
/** The jj executable name. */
export const jj = "jj";
/** The gh executable name. */
export const gh = "gh";
