import assert from "node:assert/strict";
import test from "node:test";
import { registerTools, tool } from "./helpers.mjs";

const render = (result, expanded = true) =>
  tool(registerTools(), "vcs_read").renderResult(result, { expanded });

const details = (value) => ({ content: [], details: { op: "test", value } });

test("renderer returns the view as one text node string", () => {
  const out = render(details("hello"));
  assert.equal(typeof out, "string");
  assert.equal(out, "hello");
});

test("empty views keep the rows renderer single row", () => {
  // The deleted rows renderer drew one row for every view, empty ones
  // included; the host draws nothing for an empty string node.
  assert.equal(render(details("")), " ");
  assert.equal(render(details({})), " ");
  assert.equal(
    render({ content: [], details: { op: "test", value: null } }),
    " ",
  );
});

test("multi-part content joins with newlines", () => {
  const out = render({
    content: [
      { type: "text", text: "a\n\nb" },
      { type: "text", text: "c" },
    ],
    details: { op: "test", value: null },
  });
  assert.equal(out, "a\n\nb\nc");
});

test("collapsed views clamp at twelve lines with an expand hint", () => {
  const value = Object.fromEntries(
    Array.from({ length: 15 }, (_, i) => [`key${i}`, `value${i}`]),
  );
  const collapsed = render(details(value), false).split("\n");
  assert.equal(collapsed.length, 13);
  assert.equal(collapsed[12], "… 3 more lines (expand)");
  assert.equal(render(details(value), true).split("\n").length, 15);
});

test("ANSI escape sequences and carriage returns are stripped", () => {
  assert.equal(render(details("a\u001b[31mred\r")), "ared");
});
