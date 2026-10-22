import { test, expect, type Page } from "@playwright/test";
import * as XLSX from "xlsx";
import vm from "node:vm";
import { googleMocks } from "../support/google-mocks.mjs";
const data = [
  ["Email", "Name", "Count"],
  ["one@example.com", "Ada", "0"],
  ["two@example.com", "Grace", "2"],
];
function workbook(sheets: Record<string, string[][]>) {
  const book = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets))
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), name);
  return XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
async function upload(
  page: Page,
  sheets: Record<string, string[][]> = { Contacts: data },
) {
  await page.getByLabel("Choose spreadsheet").setInputFiles({
    name: "contacts.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: workbook(sheets),
  });
  await expect(page.getByLabel("Worksheet", { exact: true })).toHaveValue(
    "Contacts",
  );
  await expect(
    page.getByRole("button", { name: "Continue to writing" }),
  ).toBeEnabled();
}
async function compose(page: Page) {
  await page.getByRole("button", { name: "Continue to writing" }).click();
  await page
    .getByLabel("Where are the email addresses?", { exact: false })
    .selectOption("__custom__");
  await page.getByLabel("To", { exact: true }).fill("{{ Email }}");
  await page.getByLabel(/^Subject/).fill("Hello {{Name}}");
  await page
    .getByLabel(/^Message/)
    .fill("Count={{Count}}; literal ${7*7} <img src=x onerror=alert(1)>");
}
test("imports in worker, previews safe text, and exports executable production-bundled script", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await upload(page);
  await compose(page);
  await expect(page.locator(".email-body").first()).toContainText(
    "Count=0; literal ${7*7} <img",
  );
  await expect(page.locator(".email-preview img")).toHaveCount(0);
  await page.getByRole("button", { name: "Review my emails" }).click();
  await page.getByRole("button", { name: "Continue to sending setup" }).click();
  await expect(page.getByLabel("Google Sheet link")).toHaveCount(0);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Prepare my sending script" }).click();
  await page.getByText("View script (advanced)").click();
  const script = await page
    .getByLabel("Generated Google Apps Script")
    .inputValue();
  expect(script).not.toContain('"spreadsheetId":');
  const { services, state } = googleMocks(data, {
    spreadsheetId: "different-bound-sheet-id",
  });
  const context = vm.createContext(services);
  vm.runInContext(
    script + "\ndryRunEmails(); sendEmails(); sendEmails();",
    context,
  );
  expect(state.sent).toHaveLength(2);
  expect((state.sent[0] as { body: string }).body).toContain(
    "Count=0; literal ${7*7}",
  );
  await page.getByRole("button", { name: /Write email/ }).click();
  await page.getByLabel(/^Subject/).fill("Changed");
  await page.getByRole("button", { name: "Review my emails" }).click();
  await page.getByRole("button", { name: "Continue to sending setup" }).click();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(
    page.getByRole("button", { name: "Download script" }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});
test("filters, draft restore after reload, worksheet switching and complete reset", async ({
  page,
}) => {
  await page.goto("/");
  await upload(page, { Contacts: data, Other: [["Other"], ["Value"]] });
  await page.getByText("Choose who to include", { exact: false }).click();
  await page.getByRole("button", { name: "+ Add condition" }).click();
  await page.getByLabel("Filter 1 column").selectOption("Count");
  await page.getByLabel("Filter 1 value").fill("0");
  await compose(page);
  await page
    .getByRole("button", { name: "Add an attachment", exact: false })
    .click();
  await page.getByLabel("Attachments · optional").fill("123456789012345");
  await expect(page.locator(".email-preview")).toHaveCount(1);
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  expect(
    await page.evaluate(() => localStorage.getItem("autosheets-draft-v1")),
  ).not.toContain("one@example.com");
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("autosheets-draft-v1")!);
    saved.spreadsheetId = "legacy-spreadsheet-id";
    localStorage.setItem("autosheets-draft-v1", JSON.stringify(saved));
  });
  await page.reload();
  await page.getByText("Draft options", { exact: true }).click();
  await page.getByRole("button", { name: "Resume saved draft" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Draft restored" }),
  ).toBeVisible();
  await upload(page, { Contacts: data, Other: [["Other"], ["Value"]] });
  await expect(page.getByLabel("Filter 1 value")).toHaveValue("0");
  await page.getByRole("button", { name: "Continue to writing" }).click();
  await expect(page.getByLabel("Attachments · optional")).toHaveValue(
    "123456789012345",
  );
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("autosheets-draft-v1")!),
    ),
  ).not.toHaveProperty("spreadsheetId");
  await page.getByRole("button", { name: /Add contacts/ }).click();
  await page.getByLabel("Worksheet", { exact: true }).selectOption("Other");
  await expect(page.getByLabel("Filter 1 value")).toHaveCount(0);
  await page.getByRole("button", { name: "Continue to writing" }).click();
  await expect(
    page.getByText("Unknown placeholder: Email", { exact: false }).first(),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByText("Draft options", { exact: true }).click();
  await page.getByRole("button", { name: "Start over", exact: true }).click();
  await upload(page);
  await page.getByRole("button", { name: "Continue to writing" }).click();
  await page
    .getByRole("button", { name: "Add an attachment", exact: false })
    .click();
  await expect(page.getByLabel("Attachments · optional")).toHaveValue("");
});
test("rejects duplicate headers and oversize files, and paginates rows", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Choose spreadsheet").setInputFiles({
    name: "bad.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Email,Email\none@example.com,two@example.com"),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: "Duplicate header" }),
  ).toBeVisible();
  await page.getByLabel("Choose spreadsheet").setInputFiles({
    name: "large.csv",
    mimeType: "text/csv",
    buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: "10 MB" }),
  ).toBeVisible();
  const rows = [
    data[0],
    ...Array.from({ length: 120 }, (_, i) => [
      `person${i}@example.com`,
      "Name",
      String(i),
    ]),
  ];
  await upload(page, { Contacts: rows });
  await page.getByText("View your contacts", { exact: false }).click();
  await expect(page.locator(".data-card tbody tr")).toHaveCount(50);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator(".data-card tbody tr").first()).toContainText(
    "person50@example.com",
  );
});
test("mobile layout stays within the viewport, and column tokens work with keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await upload(page);
  await page.getByRole("button", { name: "Continue to writing" }).click();
  await page.getByLabel(/^Message/).focus();
  await page.getByRole("button", { name: "Name", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel(/^Message/)).toHaveValue("{{Name}}");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Use a starter email" }).click();
  await page.getByRole("button", { name: "Review my emails" }).click();
  await page.getByRole("button", { name: "Continue to sending setup" }).click();
  await expect(
    page.getByText("The script uses that spreadsheet automatically", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Google Sheet link")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "test-results/mobile-setup.png",
    fullPage: true,
  });
});

test("can select a valid worksheet after the first worksheet fails validation", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Choose spreadsheet").setInputFiles({
    name: "multiple.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: workbook({ Empty: [], Contacts: data }),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: "empty" }),
  ).toBeVisible();
  await page.getByLabel("Worksheet", { exact: true }).selectOption("Contacts");
  await compose(page);
  await page.getByRole("button", { name: "Review my emails" }).click();
  await expect(page.locator(".email-preview")).toHaveCount(2);
});

test("clipboard failure offers manual copying and download still works", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("denied")) },
    });
  });
  await page.goto("/");
  await upload(page);
  await compose(page);
  await page.getByRole("button", { name: "Review my emails" }).click();
  await page.getByRole("button", { name: "Continue to sending setup" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Prepare my sending script" }).click();
  await page.getByRole("button", { name: "Copy script" }).click();
  await expect(
    page.getByText("Clipboard unavailable.", { exact: false }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download script" }).click();
  expect((await download).suggestedFilename()).toBe("AutoSheets.gs");
});

test("renders light and dark desktop layouts without external data requests", async ({
  page,
}) => {
  const external: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("http://127.0.0.1:4179"))
      external.push(request.url());
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  await page.screenshot({
    path: "test-results/desktop-empty.png",
    fullPage: true,
  });
  await upload(page);
  await compose(page);
  await page
    .getByLabel(/^Message/)
    .fill(
      "Hi {{Name}},\n\nI wanted to share a quick update with you. Please let me know if you have any questions.\n\nThank you!",
    );
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "test-results/desktop-writing.png",
    fullPage: true,
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({
    path: "test-results/desktop-dark.png",
    fullPage: true,
  });
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("button", { name: "Review my emails" }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "test-results/desktop-review.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Continue to sending setup" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Prepare my sending script" }).click();
  await expect(page.getByRole("button", { name: "Copy script" })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: "test-results/desktop-setup.png",
    fullPage: true,
  });
  expect(external).toEqual([]);
});

test("beginner sample flow explains each step and cannot export sample recipients", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Continue to writing" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: /Write email/ }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Try sample data", exact: false })
    .click();
  await expect(
    page.getByText("3 contacts loaded", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue to writing" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(
    page.getByLabel("Where are the email addresses?", { exact: false }),
  ).toHaveValue("Email");
  await expect(page.getByLabel("Live email preview")).toContainText("Hi Maya,");
  await page.getByRole("button", { name: "Review my emails" }).click();
  await expect(page.locator(".email-preview")).toHaveCount(3);
  await page.getByRole("button", { name: "Continue to sending setup" }).click();
  await expect(
    page.getByRole("heading", { name: "You’ve learned the whole workflow." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Prepare my sending script" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Add my own contacts" }).click();
  await upload(page);
  await expect(page.getByText("Practice mode", { exact: false })).toHaveCount(
    0,
  );
});

test("column picker, starter email and empty-filter recovery work without typing placeholders", async ({
  page,
}) => {
  await page.goto("/");
  await upload(page);
  await page.getByText("Choose who to include", { exact: false }).click();
  await page.getByRole("button", { name: "+ Add condition" }).click();
  await page.getByLabel("Filter 1 value").fill("nobody@example.com");
  await expect(
    page.getByRole("button", { name: "Continue to writing" }),
  ).toBeDisabled();
  await expect(
    page.getByText(
      "No contacts match. Adjust or remove your filters to continue.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Remove filter 1" }).click();
  await page.getByRole("button", { name: "Continue to writing" }).click();
  await expect(
    page.getByRole("button", { name: "Review my emails" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Use a starter email" }).click();
  await expect(
    page.getByLabel("Where are the email addresses?", { exact: false }),
  ).toHaveValue("Email");
  await expect(page.getByLabel("Live email preview")).toContainText("Hi Ada,");
  await page.getByRole("button", { name: "Review my emails" }).click();
  await expect(
    page.getByRole("button", { name: "Continue to sending setup" }),
  ).toBeEnabled();
});
