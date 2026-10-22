# AutoSheets Mailer

A frontend-only spreadsheet mail-merge builder. Import XLSX, XLS, or CSV, filter rows, compose plain-text personalized messages, inspect every message, and export Google Apps Script.

The Vercel deployment contains **static HTML, CSS, JavaScript, and a browser worker only**. There are no API routes, Server Actions, database, authentication service, email credentials, or hosted application backend. Sending happens only when you separately run the exported script in your own Google account.

## Development

Use Node.js 22+ and npm.

```sh
npm ci
npm run dev
```

`predev` and `prebuild` bundle the spreadsheet worker. After changing worker or shared engine code during development, restart `npm run dev` to rebuild the worker.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

`npm run build` produces `out/`. `npm start` is a local-only static file preview, not a deployment backend. No remote fonts are fetched during build.

Browser regression tests run against the static production build:

```sh
npx playwright install chromium
npm run build
npm run test:e2e
```

## Deploy on Vercel

1. Import this Git repository into Vercel.
2. Use the **Other** framework preset, install command `npm ci`, build command `npm run build`, and output directory `out`. The checked-in `vercel.json` sets `framework: null` to select static hosting and overrides the framework preset for this deployment.
3. Deploy. No environment variables or backend services are needed.

Next.js still builds the frontend with `output: 'export'`. Vercel serves the resulting files directly, without its Next.js server adapter. Do not combine the Next.js framework preset with `outputDirectory: 'out'`: the adapter expects build manifests in `.next`, and this combination fails with `NEXT_NO_ROUTES_MANIFEST`.

The build must be allowed to download dependencies, including the official SheetJS tarball. The deployed site makes no external API requests. Vercel response headers restrict connections, framing, forms, and browser permissions. Inline scripts are permitted for Next.js static hydration; dynamic code evaluation is not permitted. Email content is never inserted as HTML.

## Campaign workflow

The workspace guides users through four steps. The numbered navigation supports returning to earlier steps; each next action explains what is required before continuing.

1. **Add contacts.** Import a spreadsheet and select a worksheet. Its first row must contain unique, nonempty headers. Headers are trimmed; missing headers and duplicates are rejected. Empty rows are skipped. Optional filters and a paginated contact table are available below the upload. Changing worksheets or files clears filters, except when resuming a saved draft.
2. **Write email.** Select the column containing email addresses, then write a subject and message or use the starter email. Click a column chip to insert `{{Column}}` into the last focused field. The live preview shows the first valid personalized message. Custom recipient values and Drive attachments remain available when needed.
3. **Review.** Inspect matching messages, five per page. Exact duplicate messages are removed. Conflicting messages to the same recipient, invalid addresses, unknown placeholders, and empty rendered subjects/bodies block sending setup.
4. **Set up sending.** Paste the destination Google Sheet link, confirm the review, and select **Prepare my sending script**. Copy or download the result and follow the numbered guide. In the destination sheet, open **Extensions → Apps Script**, paste and save the script, then run `dryRunEmails`. Authorize the required Google permissions. This checks data and attachment access without sending. Run `sendEmails` only after the check succeeds; run it again to resume after a batch or quota pause. Any edit invalidates the previous confirmation and script.

**Try sample data** provides a complete practice journey with fictional contacts and a prefilled email. Script export is disabled in practice mode. Uploading your own file clears the sample message. A downloadable CSV example explains the expected spreadsheet structure.

All filter conditions must match. Text comparisons ignore case and outer spaces. Numeric comparisons require complete plain numbers: `1200.50` works; `1,200`, `$12`, and `12abc` do not. Blank checks are explicit operators. Spaces inside placeholders are supported; zero and false values are preserved.

### Data fidelity

The importer uses displayed spreadsheet strings; the script uses Google Sheets `getDisplayValues()`. Formatting, date locale, and numeric conversion can differ when Excel/CSV is imported into Google Sheets. A SHA-256 fingerprint of all reviewed messages prevents sending changed content. If the check fails, download the destination Google Sheet as XLSX, import it here, and regenerate. Changing the fingerprint by hand bypasses this protection.

Attachments accept Drive file IDs or `https://drive.google.com/file/d/...`, `open?id=...`, and `uc?id=...` links. Google checks permissions, trashed files, and total blob size. A missing or oversized attachment stops sending; it is never silently omitted. Native Google files use the blob representation returned by Drive.

## Sending and recovery

The script requires the exact spreadsheet ID and worksheet name and validates every matching row before sending. A successful dry run is required. It acquires a document lock, sends at most 50 messages per execution, checks remaining recipient quota, and pauses after four minutes to leave headroom below Google's execution limit. No automatic triggers are created.

`_AutoSheets_SendLog` records campaign IDs, message digests, recipient addresses, timestamps, and status in your Google Sheet. Keep the log and save your draft to preserve the campaign ID. Repeated runs skip recipients already sent in that campaign, even if templates change. Resetting starts a new campaign; it does not reuse previous deduplication history.

Before a send, the script durably writes `PENDING`; afterward it writes `SENT`. Email delivery and a spreadsheet write cannot be one atomic operation. If sending fails or execution stops between those writes, reruns stop for manual reconciliation rather than risking an automatic duplicate. Inspect the corresponding recipients in your Sent folder. Mark the row `SENT` if delivered; delete the pending row only after confirming it was not sent. Never remove the entire log to retry. This is conservative duplicate prevention, not an exactly-once delivery guarantee.

Google's daily quotas and authorization rules still apply. Real Google delivery was not exercised by automated tests; the tests use mocked Google services.

## Privacy and limits

- Spreadsheet files and parsed rows stay in browser memory; nothing is uploaded by the app.
- Draft saving is explicit. Templates, filters, destination ID, worksheet name, and campaign ID are saved in this browser's local storage. Templates can contain personal information. Imported rows are not persisted.
- Choose **Draft options → Resume saved draft**, then add the original spreadsheet again. The saved worksheet is selected automatically when present. **Delete saved draft** deletes the saved copy; **Start over** clears the current workspace, including attachments, but leaves saved drafts intact. Both destructive actions ask for confirmation.
- Limits: 10 MB per file; 50,000 data rows, 200 columns, and 1 million cells per worksheet. Parsing runs in a worker with a 20-second timeout and cancellation. It is still bounded by available browser memory; compressed workbooks can consume more memory than their file size.
- Table and JSON views render at most 50 rows per page. Preview renders at most five messages per page.
- The editable JavaScript simulator has been replaced with deterministic, plain-text review. The browser never executes pasted/generated code.
- Plain text is deliberate: HTML in templates or cells remains text. HTML email editing is not supported.

## Structure

- `src/lib/mail-engine.mjs`: dependency-free shared normalization, filters, template rendering, validation, and message planning.
- `src/lib/apps-script.mjs`: JSON-safe code export and resumable Google execution logic.
- `src/workers/spreadsheet.worker.ts`: patched SheetJS parser, isolated from the UI thread.
- `src/hooks/use-spreadsheet.ts`: import lifecycle, cancellation, timeout, and stale-response protection.
- `src/components/`: upload/filter controls, paginated data inspection, composer, review, and export.
- `tests/`: core regression tests, mocked script execution, and production browser workflows.

SheetJS is pinned to the official 0.20.3 tarball because the npm-registry `xlsx` package is outdated. Do not replace it with `xlsx@0.18.5`. See the [official installation guide](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/).
