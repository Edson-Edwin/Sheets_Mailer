# Contributing

Thank you for helping make AutoSheets Mailer easier to use. You can contribute code, fix a confusing instruction, improve accessibility, or report a reproducible bug. You do not need to be an experienced developer to improve the documentation.

## Before you start

Read the [README](README.md), [architecture](docs/ARCHITECTURE.md), and [community guidelines](CODE_OF_CONDUCT.md). Search existing issues before opening a new one. For a substantial feature or dependency change, describe the problem in an issue before spending time on an implementation.

Keep the core app frontend-only and usable as a static export. Preserve the browser-local file handling, plain-text previews, required dry run, and send-log safeguards. Real contact data and credentials do not belong in fixtures, screenshots, or issues.

## Your first pull request

1. Select **Fork** on GitHub to create your own copy.
2. Clone your fork using the HTTPS URL under its **Code** button.
3. Open its folder in a terminal, then run:

```sh
npm ci
git switch -c docs/clearer-setup
npm run dev
```

Use a branch name that describes your change. If you use nvm, `nvm use` selects the tested Node.js version from `.nvmrc`. Read `AGENTS.md` and the relevant installed Next.js guide in `node_modules/next/dist/docs/` before framework changes.

4. Make a focused change. For worker/shared-engine edits, restart `npm run dev` to rebuild the worker.
5. Run the appropriate checks below. Describe anything you could not run.
6. Stage only the files you intend to contribute, commit them, and push your branch to your fork.
7. On GitHub, select **Compare & pull request** against this repository's `main` branch. Explain the problem, resulting behavior, and verification. Screenshots help for UI changes; use fictional data.

If you only want to fix wording, GitHub's file editor can create a branch and propose a pull request without local installation.

## Checks

For documentation-only changes, check local links, commands, and formatting:

```sh
npm run format:check
git diff --check
```

For code or dependency changes:

```sh
npm run lint
npm run typecheck
npm run format:check
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

On Linux, Playwright may need `npx playwright install --with-deps chromium` to install OS packages. Browser tests start their own static server on port 4179; keep it free. They use `out/`, so build after source changes. Run `npm run format` to apply formatting, then review the diff.

Add meaningful regression coverage for behavior changes, especially rendering/serialization, import validation, duplicates, and interrupted sends. Do not send real emails from automated tests. Google service mocks are in `tests/support/google-mocks.mjs`.

CI runs on pull requests from forks without project secrets. It checks lint, types, formatting, unit tests, dependency audit, the static build, and Chromium workflows. Hosting deployment checks are separate from CI.

## Dependencies and notices

Use npm and commit matching `package.json` and `package-lock.json` changes. Do not replace the pinned official SheetJS tarball with the outdated npm-registry release. Explain new dependencies and check their licenses. Keep license notices with redistributed source and built files; update [third-party notices](THIRD_PARTY_NOTICES.md) when relevant dependencies change.

`private: true` in `package.json` prevents accidental npm publication. It does not make this public GitHub repository private or restrict cloning, modification, or self-hosting.

Contributions you submit for inclusion are offered under this project's [MIT license](LICENSE). Submit only work you have the right to contribute; preserve attribution for third-party material.

## Reporting problems

Use the [issue forms](https://github.com/Edson-Edwin/Sheets_Mailer/issues/new/choose) for bugs, improvements, and questions. Include the smallest fictional spreadsheet that demonstrates the issue. Report security vulnerabilities privately as described in [SECURITY.md](SECURITY.md). Reviews and support are best-effort; no response deadline is promised.
