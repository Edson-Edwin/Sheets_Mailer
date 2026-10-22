# Troubleshooting

[Back to README](../README.md)

Start with the exact error text. Do not post real contact lists, private Google Sheet links, access tokens, or unredacted generated scripts in an issue.

## Installation and local preview

| Problem                                             | What to do                                                                                                                                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `node`, `npm`, or `git` is not recognized           | Install the missing tool, then reopen your terminal. Use Node.js 22 or a newer supported LTS version.                                                                                                  |
| PowerShell blocks `npm.ps1`                         | Use Command Prompt or run `npm.cmd` instead of `npm`. No system policy change is required.                                                                                                             |
| npm cannot find `package.json`                      | Change into the extracted or cloned project folder first.                                                                                                                                              |
| `npm ci` fails with a network or certificate error  | Check your connection, proxy, and access to the npm registry and `cdn.sheetjs.com`. Keep certificate verification enabled. Retry after fixing connectivity.                                            |
| `npm ci` says the lockfile is out of sync           | If you did not edit dependencies, use the matching `package.json` and `package-lock.json` from the same commit. Contributors changing dependencies should regenerate and commit the lockfile with npm. |
| Port 3000 is in use                                 | Open the port shown by the dev server, or run `npm run dev -- --port 3001`. See [preview port examples](GETTING_STARTED.md#preview-the-production-version).                                            |
| `npm start` returns 404                             | Run `npm run build` first, then start the static preview from the project root.                                                                                                                        |
| Worker changes do not appear                        | Restart `npm run dev` to rebuild the worker. Production previews need a new `npm run build`.                                                                                                           |
| The browser is blank after opening `out/index.html` | Use `npm start` or an HTTPS static host; opening files with `file://` is not supported.                                                                                                                |
| Browser tests cannot start                          | Run `npm run build`, install Chromium with `npx playwright install chromium`, and ensure port 4179 is free. Linux may need `npx playwright install --with-deps chromium`.                              |

## Importing and writing

| Problem                             | What to do                                                                                                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Duplicate or blank header           | Make every first-row column name unique and nonempty. Remove title rows or unused columns, then save and reimport. Header names are trimmed.                                         |
| Empty worksheet                     | Choose the worksheet with your table. The sheet needs a header row and at least one contact to continue.                                                                             |
| File too large or parsing timed out | Use a smaller workbook, split the contacts, or export only the needed sheet as CSV. Limits are 10 MB, 50,000 data rows, 200 columns, 1 million cells, and a 20-second parse timeout. |
| Worker failed or never loads        | On a hosted copy, check that `/spreadsheet-worker.js` is deployed and served as JavaScript. Preserve the security headers and avoid a catch-all HTML rewrite.                        |
| No contacts match                   | Remove or adjust filters. All conditions must match. Use plain numbers for numeric comparisons.                                                                                      |
| Unknown placeholder                 | Check the exact column name and case. Reinsert it using a column chip. Changing worksheets can invalidate old placeholders.                                                          |
| Invalid recipient                   | Correct the row's address. Select the actual email column rather than a name column.                                                                                                 |
| Duplicate/conflicting recipient     | Exact duplicate messages are skipped. Different messages to the same recipient must be resolved in the data or filtered into an intentional campaign before export.                  |
| Review or setup button is disabled  | Read the explanation next to it. Add required fields or resolve the row errors. Practice mode intentionally cannot export.                                                           |
| Saved draft seems missing           | Use the same browser profile and website address. Saving is manual. Private browsing or clearing site data can remove the saved copy. Imported rows are never persisted.             |

## Deployment

### `NEXT_NO_ROUTES_MANIFEST`

Keep the checked-in `vercel.json`: framework **Other** (`null`), build `npm run build`, output `out`. Do not use the Next.js preset with `out`. The preset expects Next.js manifests rather than the standalone exported site. Redeploy after correcting the settings.

### A build works locally but fails on the host

Open the host's build logs and find the first failing command. Check Node.js, install command, root directory, and internet access for dependency downloads against the [hosting guide](SELF_HOSTING.md). A completed GitHub check does not by itself prove that the hosting deployment succeeded.

### Missing styles, sample file, or worker

Publish all of `out/`, including `_next/` and `spreadsheet-worker.js`. Serve at the domain root with HTTPS. Subdirectory hosting needs additional path configuration and is not supported by the default build. Do not replace asset responses with your homepage.

### Cannot prepare or copy the script

Script preparation needs Web Crypto on HTTPS or localhost. Use a current browser. Clipboard access may be blocked by browser policy; the app provides manual selection and download as fallbacks. No password or API key is needed to prepare a script.

## Google sending

### No bound spreadsheet or missing worksheet

Open the Google Sheet containing the contacts you reviewed, then choose **Extensions → Apps Script** and paste the generated code there. No sheet link or ID needs to be entered. A standalone script has no bound spreadsheet and will fail with setup instructions. Match the worksheet tab name exactly; the dry run also checks the message content against your browser review. Older exports that included a specific spreadsheet ID still require that original spreadsheet; generate a new script to use the current flow.

### Headers changed or messages differ from the browser review

The script intentionally stops when Google data differs from the reviewed messages. Check names, dates, displayed numbers, and any edits made after export. Download the final Google Sheet as `.xlsx`, reimport it, restore/check your template and filters, review, and generate a replacement script. Run its dry run again. Do not edit the fingerprint to bypass the check.

### Authorization is denied or blocked

Confirm you are using the intended Google account and have access to the spreadsheet and Drive files. Review the permissions requested by your own bound script. Organization policies may prohibit Apps Script or email sending; contact the administrator. Do not enter Google credentials into AutoSheets Mailer or bypass an organization's restrictions.

### Attachment cannot be read

Confirm the file is accessible to the Google account running the script, is not in Trash, and uses a supported Drive link or ID. Keep attachments below the app's 25,000,000-byte per-message limit and Google's current limits. Run `dryRunEmails` again after correcting the problem. Failed attachments are not silently omitted.

### Quota or batch pause

The script sends at most 50 messages per execution, stops after roughly four minutes, and checks remaining recipient quota. Run `sendEmails` again to resume. If daily quota is exhausted, wait for Google's reset; repeating immediately will not increase quota. [Google's quota documentation](https://developers.google.com/apps-script/guides/services/quotas) is the source for current account limits.

### Previous send has an uncertain outcome

Do not start a new campaign or delete the whole log to retry. Follow [send-log recovery](USER_GUIDE.md#resume-sending-without-accidental-duplicates): compare the `PENDING` row with your Sent folder and reconcile it only when you know what happened.

### The log says sent, but the recipient cannot find it

Check the address, your Sent folder, delivery-failure notices, and the recipient's spam folder. A successful mail-service call does not guarantee inbox placement. Do not clear the log and resend automatically; investigate first.

## Still stuck?

[Open an issue](https://github.com/Edson-Edwin/Sheets_Mailer/issues/new/choose) with the step, exact error, browser/OS, and minimal fictional input that reproduces it. Include whether you use the demo, localhost, or your own host. For deployment issues, include the relevant redacted build-log lines. For security vulnerabilities, use [private reporting](../SECURITY.md).
