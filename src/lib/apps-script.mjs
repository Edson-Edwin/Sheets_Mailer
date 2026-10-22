import { createMailEngine } from "./mail-engine.mjs";

// This function is serialized, so it must not reference module-level variables.
export function runCampaign(config, engine, services, dryRun) {
  const {
    SpreadsheetApp,
    MailApp,
    DriveApp,
    Utilities,
    LockService,
    PropertiesService,
    Logger,
  } = services;
  const started = Date.now();
  const timedOut = () => Date.now() - started > 240000;
  const digest = (value) =>
    Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256,
      value,
      Utilities.Charset.UTF_8,
    )
      .map((byte) => ((byte + 256) % 256).toString(16).padStart(2, "0"))
      .join("");
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book)
    throw new Error(
      "No bound spreadsheet. Open your Google Sheet, then Extensions > Apps Script, and run the script there.",
    );
  // Older exported configurations may explicitly restrict the spreadsheet.
  // New campaigns use the sheet this script is bound to without asking for an ID.
  if (config.spreadsheetId && book.getId() !== config.spreadsheetId)
    throw new Error(
      "Wrong spreadsheet. Open Apps Script from the Google Sheet specified in the export.",
    );
  const lock = LockService.getDocumentLock();
  if (!lock || !lock.tryLock(1000))
    throw new Error("Another run is active. Try again after it finishes.");
  try {
    const sheet = book.getSheetByName(config.sheetName);
    if (!sheet)
      throw new Error("Selected worksheet is missing: " + config.sheetName);
    const height = sheet.getLastRow();
    const width = sheet.getLastColumn();
    if (
      !height ||
      !width ||
      height > 50001 ||
      width > 200 ||
      height * width > 1000000
    )
      throw new Error("Worksheet is empty or exceeds the supported size.");
    const data = engine.normalize(
      sheet.getRange(1, 1, height, width).getDisplayValues(),
    );
    if (JSON.stringify(data.headers) !== JSON.stringify(config.headers))
      throw new Error(
        "Worksheet headers changed. Import the current spreadsheet and export again.",
      );
    const plan = engine.plan(data, config);
    if (plan.errors.length)
      throw new Error(
        "Preflight failed: " +
          plan.errors
            .map((error) => "Row " + error.rowNumber + ": " + error.message)
            .join("; "),
      );
    if (!plan.emails.length) throw new Error("No messages match your filters.");
    const planHash = digest(engine.canonical(plan.emails));
    if (planHash !== config.expectedDigest)
      throw new Error(
        "Google Sheet messages differ from the browser review. Check formatting and data, then download the Google Sheet and import it again.",
      );
    const properties = PropertiesService.getDocumentProperties();
    const approvalKey = "AutoSheets_review_" + config.campaignId;
    const loadAttachments = (email) => {
      let size = 0;
      return email.attachmentIds.map((id) => {
        const file = DriveApp.getFileById(id);
        if (file.isTrashed())
          throw new Error("Attachment is in the trash: " + id);
        const blob = file.getBlob();
        size += blob.getBytes().length;
        if (size > 25000000)
          throw new Error(
            "Attachments exceed 25 MB for row " + email.rowNumber,
          );
        return blob;
      });
    };
    if (dryRun) {
      // Clear a previous approval first: a failed attachment check must revoke it.
      properties.deleteProperty(approvalKey);
      for (const email of plan.emails) {
        if (timedOut())
          throw new Error(
            "Preflight exceeded four minutes. Narrow your filters and export a smaller campaign.",
          );
        loadAttachments(email);
      }
      properties.setProperty(approvalKey, planHash);
      Logger.log(
        "DRY RUN: " +
          plan.emails.length +
          " unique messages verified; " +
          plan.duplicates +
          " exact duplicates removed. No emails sent. Remaining recipient quota: " +
          MailApp.getRemainingDailyQuota() +
          ". Run sendEmails to send or resume.",
      );
      return;
    }
    if (properties.getProperty(approvalKey) !== planHash)
      throw new Error("Run dryRunEmails successfully before sending.");
    const logName = "_AutoSheets_SendLog";
    const logHeaders = [
      "Campaign",
      "Message",
      "Status",
      "Updated",
      "Recipients",
    ];
    let ledger = book.getSheetByName(logName);
    if (!ledger) {
      ledger = book.insertSheet(logName);
      ledger.appendRow(logHeaders);
      SpreadsheetApp.flush();
    }
    const history = ledger.getDataRange().getValues();
    if (JSON.stringify(history[0]) !== JSON.stringify(logHeaders))
      throw new Error(
        "Send log has unexpected headers. Restore the original log before sending.",
      );
    const delivered = new Set();
    for (const record of history.slice(1)) {
      if (record[0] !== config.campaignId) continue;
      if (record[2] !== "SENT")
        throw new Error(
          "A previous send has an uncertain outcome. Inspect the PENDING log row and your Sent folder before continuing. Mark it SENT if delivered; delete it only if you confirm it was not sent.",
        );
      const recipients = JSON.parse(record[4]);
      recipients.forEach((address) => delivered.add(address));
    }
    let remaining = MailApp.getRemainingDailyQuota();
    let sent = 0;
    let skipped = 0;
    for (const email of plan.emails) {
      const recipients = email.to.split(",");
      if (recipients.some((address) => delivered.has(address))) {
        skipped++;
        continue;
      }
      if (timedOut() || sent >= 50 || recipients.length > remaining) {
        Logger.log(
          "Paused safely. Run sendEmails again to resume; wait for quota reset if needed.",
        );
        break;
      }
      // Attachment failures occur before the pending marker, so nothing is sent.
      const attachments = loadAttachments(email);
      if (timedOut()) {
        Logger.log("Paused safely before sending. Run sendEmails again.");
        break;
      }
      const messageKey = digest(engine.canonical([email]));
      const logRow = ledger.getLastRow() + 1;
      ledger
        .getRange(logRow, 1, 1, 5)
        .setValues([
          [
            config.campaignId,
            messageKey,
            "PENDING",
            new Date().toISOString(),
            JSON.stringify(recipients),
          ],
        ]);
      SpreadsheetApp.flush();
      // An exception or interruption after PENDING deliberately requires manual
      // reconciliation. Mail delivery and spreadsheet writes are not atomic.
      MailApp.sendEmail({
        to: email.to,
        subject: email.subject,
        body: email.body,
        ...(attachments.length ? { attachments } : {}),
      });
      ledger
        .getRange(logRow, 3, 1, 2)
        .setValues([["SENT", new Date().toISOString()]]);
      SpreadsheetApp.flush();
      recipients.forEach((address) => delivered.add(address));
      remaining -= recipients.length;
      sent++;
    }
    Logger.log(
      "Batch complete. Sent: " +
        sent +
        ". Previously sent messages skipped: " +
        skipped +
        ". Keep this campaign ID and send log to resume safely.",
    );
  } finally {
    lock.releaseLock();
  }
}

/** @param {object} config */
export function generateAppsScript(config) {
  // JSON literals protect quotes, backslashes, backticks, and ${...} expressions.
  const json = JSON.stringify(config, null, 2)
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `// AutoSheets Mailer — run dryRunEmails first, then sendEmails.\n// Keep the campaign ID and _AutoSheets_SendLog to prevent duplicate sends.\nconst CAMPAIGN = ${json};\n\nconst createMailEngine = ${createMailEngine.toString()};\n\nconst runCampaign = ${runCampaign.toString()};\n\nfunction executeCampaign(dryRun) {\n  runCampaign(CAMPAIGN, createMailEngine(), { SpreadsheetApp, MailApp, DriveApp, Utilities, LockService, PropertiesService, Logger }, dryRun);\n}\nfunction dryRunEmails() { executeCampaign(true); }\nfunction sendEmails() { executeCampaign(false); }\n`;
}
