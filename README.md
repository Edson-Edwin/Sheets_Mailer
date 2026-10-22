# AutoSheets Mailer

**Turn spreadsheet rows into personal emails — free, open source, and yours to host.**

[![Frontend checks](https://github.com/Edson-Edwin/Sheets_Mailer/actions/workflows/ci.yml/badge.svg)](https://github.com/Edson-Edwin/Sheets_Mailer/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Import an Excel or CSV file, choose your contacts, write one message, and preview the personalized emails. When you are ready, export a script and run it in your own Google account to send.

**The website is entirely frontend-only.** No database, app backend, API keys, paid email service, or environment variables are required. Your spreadsheet is processed in your browser. Sending happens separately in Google Apps Script.

## Use the app now

**Open [sheets-mailer.vercel.app](https://sheets-mailer.vercel.app)** — no installation or hosting setup needed.

1. Select **Try sample data** to explore the guided workflow, or upload your own Excel or CSV file.
2. Write your message and preview the personalized emails.
3. For real contacts, follow **Set up sending** to paste the generated code into **Extensions → Apps Script** inside your Google Sheet. No spreadsheet link is required.

Sample mode is for practice and cannot send or export emails. For a full walkthrough, [read the user guide](docs/USER_GUIDE.md), or [get help](docs/TROUBLESHOOTING.md).

## Choose how to start

| I want to…                                | Start here                                                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Try it without installing anything        | Open the [live app](https://sheets-mailer.vercel.app) and select **Try sample data**. Sample mode cannot send or export emails. |
| Host my own copy without using a terminal | Use **Deploy with Vercel** below, or follow the [hosting guide](docs/SELF_HOSTING.md).                                          |
| Run it on my computer                     | Follow the quick start below or the [beginner setup guide](docs/GETTING_STARTED.md).                                            |
| Send my first real email                  | Follow the [step-by-step user guide](docs/USER_GUIDE.md), starting with one address you control.                                |
| Improve the project                       | Read [Contributing](CONTRIBUTING.md). Documentation fixes are welcome.                                                          |

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FEdson-Edwin%2FSheets_Mailer)

The button creates a copy in your Git account and a deployment in your Vercel account. Keep the included configuration: **Other** framework preset, `npm run build`, output directory `out`. No secrets are needed. See [hosting details and costs](docs/SELF_HOSTING.md).

## Run locally

Install [Node.js 22](https://nodejs.org/en/download) or a newer supported LTS version and [Git](https://git-scm.com/downloads). Node.js includes npm. Then open Terminal, PowerShell, or your editor's terminal:

```sh
git clone https://github.com/Edson-Edwin/Sheets_Mailer.git
cd Sheets_Mailer
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), then select **Try sample data**. Leave the terminal running while you use the app; press **Ctrl+C** to stop it. If the terminal shows a different port, open that address instead.

No `.env` file is needed. Prefer downloading a ZIP? See [the setup guide](docs/GETTING_STARTED.md#download-without-git).

## What you can do

- Import `.xlsx`, `.xls`, and `.csv` files and choose a worksheet.
- Filter contacts with optional rules and inspect the included rows.
- Select an email column, use a starter message, and insert details such as `{{Name}}` with a click.
- Preview plain-text messages before exporting anything.
- Save a draft in your current browser and resume it later.
- Include Google Drive attachments and export a script with a required dry run, quota checks, and a send log.
- Use the guided interface on mobile or desktop, with keyboard navigation and light/dark themes.

The app does **not** send from the browser, track opens, schedule campaigns, sync drafts across devices, or create HTML emails. Imported contacts disappear when you reload; saved drafts keep the template and settings, not the spreadsheet rows.

## Your first campaign

1. **Add contacts:** use the [example CSV](public/sample-contacts.csv) to understand the format. Each person needs their own row; the first row contains column names.
2. **Write email:** select the email column, add a subject and message, and check the live preview.
3. **Review:** inspect recipients and personalized messages. Resolve any errors.
4. **Set up sending:** put the same data in Google Sheets and prepare the script. Open **Extensions → Apps Script** from that sheet and paste the code there; no sheet link or ID is needed. Follow the guide to run `dryRunEmails` first, then `sendEmails` when you are ready.

Preparing or copying a script sends nothing. **Running `sendEmails` in Google sends real emails.** See the [full walkthrough](docs/USER_GUIDE.md) for testing, permissions, attachments, and resuming a paused campaign.

## Free software, independent hosting

AutoSheets Mailer is licensed under [MIT](LICENSE). You can use, modify, redistribute, and host it, including for commercial use, subject to the license notice requirements. There is no project subscription or license fee.

Hosting providers and Google have their own terms and limits. For example, [Vercel Hobby](https://vercel.com/docs/plans/hobby) is for personal, non-commercial use; choose an appropriate plan or another static host for other uses. Google imposes [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas). Free software does not mean unlimited free hosting or email delivery.

## Privacy and limits

The app does not upload your spreadsheet, send its contents to an API, or use analytics. Saved drafts are stored only in the browser where you save them. Google handles your sheet, attachments, and outgoing email when you run the exported script. A hosting provider may keep ordinary website access logs.

Files are limited to **10 MB**, with at most **50,000 data rows**, **200 columns**, and **1 million cells** per worksheet. The parser runs in a browser worker with a 20-second timeout. Actual capacity also depends on your device. See [privacy and architecture](docs/ARCHITECTURE.md) and [security reporting](SECURITY.md).

## Documentation

- [Beginner setup](docs/GETTING_STARTED.md) — install, clone or download, run, and update.
- [User guide](docs/USER_GUIDE.md) — the complete spreadsheet-to-email workflow.
- [Self-hosting](docs/SELF_HOSTING.md) — your own Vercel deployment or another static host.
- [Troubleshooting](docs/TROUBLESHOOTING.md) — common installation, import, deployment, and sending problems.
- [Architecture](docs/ARCHITECTURE.md) — data flow, code map, and design limits.
- [Contributing](CONTRIBUTING.md) — development checks and your first pull request.
- [Security](SECURITY.md), [community guidelines](CODE_OF_CONDUCT.md), and [dependency notices](THIRD_PARTY_NOTICES.md).

## Development checks

```sh
npm run lint
npm run typecheck
npm run format:check
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

CI runs the frontend checks on pushes and pull requests. Browser tests use the production static build; sending tests use mocked Google services and never send real email.

## Help and contributions

Found a bug or an unclear instruction? [Open an issue](https://github.com/Edson-Edwin/Sheets_Mailer/issues/new/choose) with a small example using fictional data. Do not post real contact lists, private sheet links, or generated scripts containing personal information. Report vulnerabilities privately using [Security](SECURITY.md).

Maintained by [Edson-Edwin](https://github.com/Edson-Edwin) and contributors. Community support is best-effort. See [LICENSE](LICENSE) for the software's terms and warranty disclaimer.
