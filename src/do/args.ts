// Command-line argument primitives shared by the operation parsers.

// A required command-line value and the arguments that follow it.
export type RequiredArg = {
  value: string;
  rest: string[];
};

// Read one argument and reject both a missing and an empty value.
export function requiredNonEmpty(values: string[]): RequiredArg | undefined {
  const [value, ...rest] = values;
  return value !== undefined && value !== "" ? { value, rest } : undefined;
}

// Keep only non-empty environment or optional argument values.
export function nonEmpty(value: string): string | undefined {
  return value === "" ? undefined : value;
}

/** True when `value` begins with `prefix`; used to strip command labels. */
export function startsWith(prefix: string, value: string): boolean {
  return value.startsWith(prefix);
}
