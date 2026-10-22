import test from "node:test";
import assert from "node:assert/strict";
import { engine } from "../src/lib/mail-engine.mjs";
const config = {
  to: "{{ Email }}",
  subject: "Hello {{Name}}",
  body: "{{Count}} / {{Active}}",
  attachment: "",
  conditions: [],
};
const sheet = engine.normalize([
  [" Email ", "Name", "Count", "Active"],
  ["one@example.com", "Ada", 0, false],
]);
test("normalizes headers, preserves zero and false, trims placeholder names", () => {
  const plan = engine.plan(sheet, config);
  assert.equal(plan.emails[0].body, "0 / false");
  assert.equal(plan.emails[0].to, "one@example.com");
  assert.equal(plan.errors.length, 0);
});
test("rejects duplicate/blank headers and oversized worksheets", () => {
  assert.throws(
    () =>
      engine.normalize([
        ["A", " A "],
        [1, 2],
      ]),
    /Duplicate/,
  );
  assert.throws(
    () =>
      engine.normalize([
        ["A", ""],
        [1, 2],
      ]),
    /needs a header/,
  );
  assert.throws(() => engine.normalize([Array(201).fill("column")]), /at most/);
  assert.throws(() => engine.normalize([]), /empty/);
});
test("supports unusual own-property header names without prototype pollution", () => {
  const data = engine.normalize([
    ["__proto__", "constructor"],
    ["safe", "value"],
  ]);
  assert.equal(
    engine.render("{{__proto__}} {{constructor}}", data.rows[0].values),
    "safe value",
  );
});
test("missing filters and placeholders fail closed", () => {
  assert.throws(
    () =>
      engine.plan(sheet, {
        ...config,
        conditions: [{ column: "Missing", operator: "equals", value: "yes" }],
      }),
    /missing/,
  );
  assert.throws(
    () => engine.plan(sheet, { ...config, body: "{{Missing}}" }),
    /Unknown placeholder/,
  );
  assert.throws(
    () => engine.plan(sheet, { ...config, body: "{{Name}" }),
    /balanced/,
  );
});
test("numeric filters never fall back to alphabetical or partial number comparisons", () => {
  const condition = [
    { column: "Amount", operator: "greater_than", value: "10" },
  ];
  assert.equal(engine.matches({ Amount: "20" }, condition), true);
  for (const Amount of ["20abc", "zebra", "", "1,000"])
    assert.equal(engine.matches({ Amount }, condition), false);
  assert.throws(
    () =>
      engine.validateConditions(
        [{ ...condition[0], value: "10abc" }],
        ["Amount"],
      ),
    /plain number/,
  );
});
test("blank checks, case insensitive text and all-conditions matching", () => {
  assert.equal(
    engine.matches({ A: " YES ", B: "" }, [
      { column: "A", operator: "equals", value: "yes" },
      { column: "B", operator: "is_empty", value: "" },
    ]),
    true,
  );
  assert.equal(
    engine.matches({ A: "YES" }, [
      { column: "A", operator: "contains", value: "no" },
    ]),
    false,
  );
});
test("exact duplicate messages are skipped; conflicting duplicate recipients block export", () => {
  const data = engine.normalize([
    ["Email", "Name", "Count", "Active"],
    ["one@example.com", "Ada", 0, false],
    ["ONE@example.com", "Ada", 0, false],
    ["one@example.com", "Grace", 0, false],
  ]);
  const plan = engine.plan(data, config);
  assert.equal(plan.duplicates, 1);
  assert.equal(plan.errors.length, 1);
  assert.equal(plan.emails.length, 1);
});
test("invalid recipient and empty rendered subject/body are row errors", () => {
  assert.equal(
    engine.plan(
      engine.normalize([
        ["Email", "Name", "Count", "Active"],
        ["bad", "Ada", 0, false],
      ]),
      config,
    ).errors.length,
    1,
  );
  assert.throws(
    () => engine.plan(sheet, { ...config, subject: "{{Missing}}" }),
    /Unknown/,
  );
  const empty = engine.normalize([
    ["Email", "Name", "Count", "Active"],
    ["one@example.com", "", 0, false],
  ]);
  assert.match(
    engine.plan(empty, { ...config, subject: "{{Name}}" }).errors[0].message,
    /Subject/,
  );
});
test("literal code and HTML stay text; placeholder-like cell values are not recursively expanded", () => {
  assert.equal(
    engine.render("Literal ${7*7} ` \\ <img onerror=alert(1)> {{Name}}", {
      Name: "{{Other}}",
    }),
    "Literal ${7*7} ` \\ <img onerror=alert(1)> {{Other}}",
  );
});
test("normalizes recipients and validates attachment sources", () => {
  assert.deepEqual(
    engine.recipients("ONE@example.com; two@example.com one@example.com"),
    ["one@example.com", "two@example.com"],
  );
  assert.deepEqual(
    engine.attachments(
      "https://drive.google.com/file/d/123456789012345/view?usp=sharing,123456789012345",
    ),
    ["123456789012345"],
  );
  assert.deepEqual(
    engine.attachments("https://drive.google.com/open?id=123456789012345"),
    ["123456789012345"],
  );
  assert.throws(
    () => engine.attachments("https://evil.example/file/d/123456789012345"),
    /Attachment/,
  );
});

test("rejects invalid dot placement and malformed domain labels", () => {
  for (const address of [
    ".one@example.com",
    "one.@example.com",
    "one@example.-com",
    "one@example-.com",
  ])
    assert.throws(() => engine.recipients(address), /valid email/);
});
