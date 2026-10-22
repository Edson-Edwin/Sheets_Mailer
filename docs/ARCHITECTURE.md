# Architecture and data handling

[Back to README](../README.md)

## What runs where

```mermaid
flowchart LR
    File[Local spreadsheet] --> Worker[Browser parsing worker]
    Worker --> UI[Filters, editor, and review]
    UI --> Script[Download or copy script]
    Script -->|User pastes and runs| Google[Google Apps Script]
    Sheet[User's Google Sheet] --> Google
    Drive[User's Drive attachments] --> Google
    Google --> Mail[Google email delivery]
    Google --> Log[Send log in Google Sheet]
```

The frontend has no application API or hosted backend. Next.js creates static files during the build. Vercel or another static host serves those files; a browser worker processes imported spreadsheets on the visitor's device. Google Apps Script is a separate execution environment controlled by the person sending emails. This project is frontend-only to host, but actual email delivery still depends on Google's services.

## Code map

| Path                                | Responsibility                                                                                |
| ----------------------------------- | --------------------------------------------------------------------------------------------- |
| `src/app/page.tsx`                  | Guided steps, current draft, filters, and validation state                                    |
| `src/components/`                   | Source controls, composer, live preview, review, and export guide                             |
| `src/lib/mail-engine.mjs`           | Shared normalization, filters, template rendering, recipient validation, and message planning |
| `src/lib/apps-script.mjs`           | Generated-script assembly and resumable Google execution logic                                |
| `src/lib/draft.ts`                  | Local draft format and validation                                                             |
| `src/workers/spreadsheet.worker.ts` | SheetJS parsing away from the UI thread                                                       |
| `src/hooks/use-spreadsheet.ts`      | Worker lifecycle, cancellation, timeout, worksheet selection, and stale-response protection   |
| `scripts/build-worker.mjs`          | Builds the browser worker before development and production builds                            |
| `scripts/serve.mjs`                 | Local static preview with the same security headers as Vercel                                 |
| `tests/`                            | Shared-engine tests, mocked Google services, and production browser workflows                 |

## Data boundaries

- Imported files and parsed rows live in browser memory. The app does not upload them or persist the rows.
- **Save draft** writes templates, filters, worksheet name, attachment references, and campaign ID to local storage under `autosheets-draft-v1`. Templates can contain personal information. Saving is explicit, and local storage is not a secure secret store.
- The generated script contains campaign configuration, template content, column names, worksheet name, and a fingerprint of reviewed messages. Treat it as potentially private. It does not embed a Google password or API key.
- Google receives data when the user separately imports a spreadsheet there or runs the script. The send log records recipients, fingerprints, campaign IDs, timestamps, and status in that Google Sheet.
- There is no app analytics or external font fetch. A hosting provider can still log ordinary HTTP requests. A modified fork can change these behaviors; evaluate the copy you run.

## Validation and consistency

The importer uses displayed spreadsheet strings. The Google runtime uses `getDisplayValues()`. Locale and Excel-to-Google conversion can change dates or numbers. A SHA-256 fingerprint of the reviewed emails prevents the exported script from sending different content. Finalize data in Google, download it as XLSX, and reimport if a mismatch occurs.

The engine is shared between browser review and script generation. User text is rendered as plain text, and script configuration is serialized as JSON. Literal `${...}`, HTML, quotes, and backslashes remain data. The browser never evaluates generated or pasted code.

The Google runtime uses the spreadsheet bound to the script via `SpreadsheetApp.getActiveSpreadsheet()` and validates the worksheet name, headers, and reviewed messages. No sheet URL or ID is needed for a new export. It fails with setup instructions if no spreadsheet is bound. Legacy configurations with an explicit spreadsheet ID still enforce that restriction. A successful dry run is required before sending. Send history is local to the bound spreadsheet; moving the script to a different spreadsheet does not transfer its log. It uses a document lock, checks quota, limits batches to 50 messages, and pauses after four minutes. No automatic triggers are created.

Each send writes `PENDING` before calling MailApp and `SENT` afterward. These operations are not atomic. Ambiguous results stop for manual reconciliation, reducing duplicate risk without promising exactly-once delivery. See [recovery](USER_GUIDE.md#resume-sending-without-accidental-duplicates).

## Performance limits

Maximums are 10 MB per file, 50,000 data rows, 200 columns, and 1 million cells per worksheet. Parsing has a 20-second timeout and can be cancelled. Compressed workbooks can consume much more memory than their file size. Browser/device memory remains a practical limit.

Data-table and raw-JSON views render at most 50 rows per page; email review renders five messages per page. A complete plan is still calculated for the matching data. Filtering and Web Worker isolation do not make browser resources unlimited.

## Deployment and development constraints

Keep `output: 'export'` in `next.config.ts`. Do not add API routes, Server Actions, server credentials, or a database to the core frontend. Do not put secrets in `NEXT_PUBLIC_*` variables: browser bundles are public.

The worker is generated into `public/spreadsheet-worker.js` by `predev` and `prebuild`; it is not committed. Restart the dev command after changing worker or shared engine code. The tested deployment is a domain root, not a subpath. Use HTTPS or localhost for Web Crypto and clipboard features.

Read the installed version's documentation in `node_modules/next/dist/docs/` before Next.js changes. SheetJS is pinned to its official 0.20.3 tarball; the npm-registry `xlsx@0.18.5` is not an equivalent replacement. See [SheetJS installation](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/).

Automated tests use mocked Google services; they do not verify real inbox delivery, Google's consent screens, or every supported file/browser combination.
