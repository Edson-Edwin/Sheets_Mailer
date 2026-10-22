import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { engine } from "../src/lib/mail-engine.mjs";
import { generateAppsScript, runCampaign } from "../src/lib/apps-script.mjs";
import { googleMocks, hash } from "./support/google-mocks.mjs";
const matrix = [
  ["Email", "Name", "Count"],
  ["one@example.com", "Ada", "0"],
];
function fixture(data = matrix, overrides = {}, options = {}) {
  const sheet = engine.normalize(data);
  const config = {
    campaignId: "campaign-test",
    sheetName: "Contacts",
    to: "{{Email}}",
    subject: "Hello {{Name}}",
    body: "Value: {{Count}}",
    attachment: "",
    conditions: [],
    headers: sheet.headers,
    ...overrides,
  };
  config.expectedDigest = hash(
    engine.canonical(engine.plan(sheet, config).emails),
  );
  return { config, ...googleMocks(data, options) };
}
test("bound script works without a sheet ID and preserves literal user content", () => {
  const { config, services, state } = fixture(matrix, {
    body: 'Literal ${7*7} ` " \\ path\n<img src=x onerror=alert(1)> {{Count}}',
  });
  const context = vm.createContext(services);
  assert.equal(config.spreadsheetId, undefined);
  vm.runInContext(generateAppsScript(config), context);
  vm.runInContext("dryRunEmails(); sendEmails(); sendEmails();", context);
  assert.equal(state.sent.length, 1);
  assert.equal(
    state.sent[0].body,
    'Literal ${7*7} ` " \\ path\n<img src=x onerror=alert(1)> 0',
  );
  assert.equal(state.sent[0].htmlBody, undefined);
  assert.equal(state.ledger.data[1][2], "SENT");
});
test("standalone scripts explain how to bind a spreadsheet and never send", () => {
  const { config, services, state } = fixture();
  services.SpreadsheetApp.getActiveSpreadsheet = () => null;
  const context = vm.createContext(services);
  vm.runInContext(generateAppsScript(config), context);
  for (const command of ["dryRunEmails()", "sendEmails()"])
    assert.throws(
      () => vm.runInContext(command, context),
      /No bound spreadsheet.*Extensions/,
    );
  assert.equal(state.sent.length, 0);
  assert.equal(state.properties.size, 0);
});
test("requires a successful dry run before sending", () => {
  const { config, services, state } = fixture();
  assert.throws(
    () => runCampaign(config, engine, services, false),
    /dryRunEmails/,
  );
  assert.equal(state.sent.length, 0);
});
test("legacy spreadsheet restriction, wrong worksheet, changed headers and changed messages fail closed", () => {
  for (const change of [
    (f) => {
      f.config.spreadsheetId = "wrong";
    },
    (f) => {
      f.config.sheetName = "Other";
    },
    (f) => {
      f.state.matrix = [["Email", "Wrong", "Count"], matrix[1]];
    },
    (f) => {
      f.state.matrix = [matrix[0], ["another@example.com", "Ada", "0"]];
    },
  ]) {
    const f = fixture();
    change(f);
    assert.throws(
      () => runCampaign(f.config, engine, f.services, true),
      /Wrong spreadsheet|missing|headers changed|differ/,
    );
    assert.equal(f.state.sent.length, 0);
  }
});
test("quota counts recipients and a later run resumes without duplicates", () => {
  const data = [
    matrix[0],
    ["one@example.com,two@example.com", "Ada", "0"],
    ["three@example.com", "Grace", "1"],
  ];
  const f = fixture(data, {}, { quota: 2 });
  runCampaign(f.config, engine, f.services, true);
  runCampaign(f.config, engine, f.services, false);
  assert.equal(f.state.sent.length, 1);
  f.state.quota = 1;
  runCampaign(f.config, engine, f.services, false);
  runCampaign(f.config, engine, f.services, false);
  assert.equal(f.state.sent.length, 2);
});
test("batches at 50 messages and resumes the rest", () => {
  const data = [
    matrix[0],
    ...Array.from({ length: 51 }, (_, i) => [
      `person${i}@example.com`,
      "Ada",
      "0",
    ]),
  ];
  const f = fixture(data);
  runCampaign(f.config, engine, f.services, true);
  runCampaign(f.config, engine, f.services, false);
  assert.equal(f.state.sent.length, 50);
  runCampaign(f.config, engine, f.services, false);
  assert.equal(f.state.sent.length, 51);
});
test("failed attachment prevents sending and revokes dry-run approval", () => {
  const f = fixture(matrix, { attachment: "123456789012345" });
  runCampaign(f.config, engine, f.services, true);
  f.state.attachmentFailure = true;
  assert.throws(
    () => runCampaign(f.config, engine, f.services, false),
    /Attachment denied/,
  );
  assert.equal(f.state.sent.length, 0);
  assert.equal(f.state.ledger.data.length, 1);
  assert.throws(
    () => runCampaign(f.config, engine, f.services, true),
    /Attachment denied/,
  );
  assert.equal(f.state.properties.size, 0);
});
test("ambiguous send failure leaves PENDING and prevents automatic retries", () => {
  const f = fixture();
  runCampaign(f.config, engine, f.services, true);
  f.state.sendFailure = true;
  assert.throws(
    () => runCampaign(f.config, engine, f.services, false),
    /Unknown delivery/,
  );
  assert.equal(f.state.ledger.data[1][2], "PENDING");
  f.state.sendFailure = false;
  assert.throws(
    () => runCampaign(f.config, engine, f.services, false),
    /uncertain outcome/,
  );
  assert.equal(f.state.sent.length, 0);
});
test("concurrent execution is refused and exceptions release held locks", () => {
  const f = fixture();
  f.state.lock = false;
  assert.throws(
    () => runCampaign(f.config, engine, f.services, true),
    /Another run/,
  );
  f.state.lock = true;
  f.config.sheetName = "missing";
  assert.throws(() => runCampaign(f.config, engine, f.services, true));
  assert.equal(f.state.released, 1);
});
test("time budget pauses before sending without creating PENDING", () => {
  const f = fixture();
  runCampaign(f.config, engine, f.services, true);
  const context = vm.createContext({
    ...f.services,
    Date: class extends Date {
      static now() {
        f.state.now += 240001;
        return f.state.now;
      }
    },
  });
  vm.runInContext(generateAppsScript(f.config) + "\nsendEmails();", context);
  assert.equal(f.state.sent.length, 0);
  assert.equal(f.state.ledger.data.length, 1);
});
