# Your first email campaign

[Back to README](../README.md)

An email campaign here means a set of personalized messages built from spreadsheet rows. You write one template, and each row fills in its personal details. The website prepares the messages; Google sends them only when you run the exported script.

## Before you begin

- Open the [live app](https://sheets-mailer.vercel.app), your own hosted copy, or your local preview.
- For practice, select **Try sample data**. No Google account is needed and exporting is disabled.
- For real sending, use a Google account with access to Google Sheets and Apps Script. Workplace or school administrators may restrict script permissions.
- Start with a separate, one-row spreadsheet containing an email address you control. Verify that test before preparing a larger campaign. Use the tool for messages your recipients expect.

## 1. Add contacts

Prepare a file like this:

| Name | Email            | Project           | Status |
| ---- | ---------------- | ----------------- | ------ |
| Maya | maya@example.com | Website launch    | Ready  |
| Alex | alex@example.com | Newsletter        | Ready  |
| Sam  | sam@example.com  | Customer check-in | Later  |

These example addresses are placeholders, not real recipients. Download the [example CSV](../public/sample-contacts.csv) or use the in-app download link. Replace the sample addresses with your own intended contacts before real use.

The first row must contain unique column names. Avoid title rows, merged headers, or blank column names. Put one person in each following row. Blank rows are skipped. Preserve important formatting, such as leading zeros in reference numbers, and review the displayed values after import.

1. Choose your `.xlsx`, `.xls`, or `.csv` file, or drop it onto the upload area.
2. If it has multiple worksheets, select the one containing your contacts.
3. Check the included-contact count. Open **View your contacts** to inspect rows.
4. Optionally expand **Choose who to include** and add a condition. For this example, select `Status`, `equals`, and `Ready` to include Maya and Alex.
5. Select **Continue to writing**.

All filter conditions must match. Text comparisons ignore case and surrounding spaces. Numeric comparisons require plain numbers: `1200.50` works; `$12`, `1,200`, and `12abc` do not. Use the explicit empty/not-empty operators for blanks. No matches? Remove or adjust a condition.

Changing files or worksheets clears filters, except when restoring the saved worksheet of a draft. Check your template's column names after any change.

## 2. Write your email

Select **Email** under **Where are the email addresses?** This tells the app where to find each recipient. Then write a subject and message or select **Use a starter email**.

Example subject:

```text
A quick update on {{Project}}
```

Example message:

```text
Hi {{Name}},

I wanted to share an update on {{Project}}.
Please let me know if you have any questions.

Thank you,
Your name
```

`{{Name}}` is a placeholder: the app replaces it with the current row's `Name`. You do not have to type the braces yourself. Click inside the message or subject, then click a column chip under **Add a personal detail**. The helper text tells you which field will receive it.

Column names must match, including letter case. Spaces inside the braces are accepted. Zero and false values are preserved. The live preview shows the first valid email; review all messages in the next step.

**Custom recipients:** the dropdown also allows a fixed address or a custom template. A fixed address is used for every matching row; different messages to the same address will be flagged as conflicts. Normally, choose your email column. Comma-separated addresses in one recipient field share a single message and can see each other in its To line; use separate rows for individual messages.

### Optional attachments

Expand **Add an attachment**. Use a Google Drive file link or file ID, or insert a column such as `{{Attachment}}` if rows have different files. Separate multiple files with commas. Supported links include `/file/d/...`, `open?id=...`, and `uc?id=...` on `drive.google.com`.

The Google account running the script must be able to read each file. The browser does not fetch attachments. The Google dry run checks file access, trash status, and total attachment size (25,000,000 bytes per message). Google-native documents use the blob representation returned by Drive. Verify the resulting attachment in your one-recipient test.

Select **Review my emails** when the recipient, subject, and message fields are complete.

## 3. Review every message

Check the recipient, subject, personal details, body, and attachments. The review shows five messages per page; use the page controls for the rest.

Exact duplicate messages are skipped. Invalid addresses, missing columns, empty rendered subjects/messages, and different messages addressed to the same recipient block sending setup. The errors identify the affected rows. Fix your spreadsheet or template and review again.

Everything is plain text. HTML such as `<b>Hello</b>` stays literal text; there is no HTML-email editor.

Select **Continue to sending setup** when ready. You can always go back. Editing the draft invalidates a previously prepared script in the app, so prepare a new script after edits and replace the old copy in Google too.

## 4. Set up Google and send

### Put the same contacts in Google Sheets

1. Open [Google Sheets](https://sheets.google.com) and create a spreadsheet.
2. Use **File → Import → Upload** to import your Excel or CSV file.
3. Check the worksheet tab name. It must exactly match the name shown in the app's sending guide. Rename it if needed.
4. Keep that Google Sheet open. You do not need to copy its link or enter an ID in the app.

The column headers and rendered message content must match the browser review. Importing Excel into Google can change displayed dates or numbers. The most reliable path is to finalize the Google Sheet first, download it as Excel (`.xlsx`), and import that download into the app. If you already wrote a template, save its draft before changing the file.

### Prepare the script

1. Check **I checked the recipients and messages in step 3.**
2. Select **Prepare my sending script**.
3. Select **Copy script**. If clipboard access fails, use the selected script under **View script (advanced)** or download it and open it in a text editor.
4. In the destination Google Sheet, open **Extensions → Apps Script**. The script automatically uses that spreadsheet through `SpreadsheetApp.getActiveSpreadsheet()`; do not create an unrelated standalone script.
5. In a new script project, replace the starter code with your copied script and save. Do not overwrite unrelated automation in an existing project; use a separate spreadsheet for your first test.

### Run the check first

In the Apps Script function dropdown, select **dryRunEmails**, then **Run**. Google may ask you to choose an account and authorize spreadsheet, email-sending, and Drive access. These permissions are used by the script in your Google account; they are not granted to this website. Review Google's prompt before granting access. If an organization blocks authorization, ask its administrator; the frontend cannot override that policy.

Wait for the execution log to report `DRY RUN` and that the messages are verified. A dry run sends no email. It verifies the sheet, reviewed content, and attachment access. An error means you must fix the issue before proceeding; see [troubleshooting](TROUBLESHOOTING.md#google-sending).

### Send when ready

Select **sendEmails** in the same dropdown and click **Run**. **This sends real emails from the account running the script.** There is no undo-send feature here. For your first test, check your inbox and Sent folder before creating the larger campaign.

Each execution sends at most 50 messages and pauses after about four minutes or when the remaining recipient quota is insufficient. There is no background scheduler. Run `sendEmails` again to resume; if quota is exhausted, wait for Google's quota reset. See the [current Google quotas](https://developers.google.com/apps-script/guides/services/quotas), which depend on the account and can change.

## Save and resume

Select **Save draft** to save your template, filters, sheet name, attachments field, and campaign ID in this browser. This is explicit saving, not autosave. The spreadsheet rows are not saved. Keep the original file separately.

When you return, choose **Draft options → Resume saved draft**, then import the spreadsheet again. The saved worksheet is selected if it exists. Drafts do not move to another device, browser, domain, or private browsing session. Saving on a shared computer can leave personal text available to other users of that browser.

**Start over** clears the workspace but keeps the saved draft. **Delete saved draft** removes the saved copy while leaving the current workspace open. These actions ask for confirmation.

## Resume sending without accidental duplicates

The Google Sheet's `_AutoSheets_SendLog` records campaign IDs, message fingerprints, recipients, timestamps, and status. Keep this sheet and the original campaign ID. Already-sent recipients are skipped within that campaign, even if your template changes. Starting over creates a new campaign and does not reuse the previous campaign's duplicate history. Send history also belongs to the bound spreadsheet: running the same script in another spreadsheet with identical data can send again because it has a separate log.

Before sending, the script writes `PENDING`; afterward it writes `SENT`. If execution stops between those steps, the outcome can be uncertain. The next run stops for manual review. Check each affected recipient in your Sent folder. Mark a log row `SENT` only if delivered; delete that pending row only after confirming it was not sent. **Never delete the entire log to retry.**

Email delivery and log updates cannot be a single atomic operation. This design reduces accidental duplicates but does not guarantee exactly-once delivery or inbox placement.
