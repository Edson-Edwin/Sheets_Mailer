# Host your own copy

[Back to README](../README.md)

Your deployment is independent of the maintainer's website. Each visitor processes their own file in their own browser. Drafts are local to that browser and website address; there is no shared contact database or server login.

## What you need

For Vercel, you need a GitHub account and a Vercel account. You do not need to install Node.js locally if you deploy through the website. No environment variables, Google OAuth app, API keys, database, or email-service credentials are required.

The source code is free under [MIT](../LICENSE). Hosting and Google usage are subject to their own terms. [Vercel Hobby](https://vercel.com/docs/plans/hobby) allows personal, non-commercial use; choose a suitable plan or another host for business use. A custom domain is optional and may cost money. Google sending quotas still apply regardless of where the frontend is hosted.

## Option A: Deploy button

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FEdson-Edwin%2FSheets_Mailer)

1. Select **Deploy with Vercel** and sign in to your own Vercel account.
2. Choose the Git account and name for your new repository. Vercel's [Deploy Button flow](https://vercel.com/docs/deploy-button) creates a copy for you.
3. Review the build settings below. Keep the repository root as the root directory.
4. Deploy and wait for **Ready**.
5. Open your new HTTPS address and select **Try sample data**. You should be able to reach the practice-mode final step.

You now own the new repository and hosting project. The original maintainer does not receive your contacts or credentials.

## Option B: Fork and import

This is useful if you want GitHub's **Sync fork** feature for updates.

1. Open [Sheets_Mailer](https://github.com/Edson-Edwin/Sheets_Mailer) on GitHub and select **Fork → Create fork**.
2. In Vercel, choose **Add New → Project** and import **your fork**.
3. Keep the root directory at the repository root; do not choose `src` or `out` as the root.
4. Review the settings, then deploy.

### Build settings

| Setting               | Value                   |
| --------------------- | ----------------------- |
| Framework preset      | **Other**               |
| Node.js version       | **22.x** (tested in CI) |
| Install command       | `npm ci`                |
| Build command         | `npm run build`         |
| Output directory      | `out`                   |
| Environment variables | None                    |

The checked-in [vercel.json](../vercel.json) sets `framework: null`, the build command, output directory, and security headers. `null` is Vercel's documented way to select [Other](https://vercel.com/docs/project-configuration/vercel-json#framework). It overrides a detected framework preset for the deployment.

Next.js still builds the app with `output: 'export'`. Vercel hosts the exported HTML, CSS, JavaScript, and worker directly. Do not switch the preset to Next.js while keeping `out` as the output directory: the Next.js adapter looks for manifests in the wrong directory and fails with `NEXT_NO_ROUTES_MANIFEST`.

After deploying, check the app, `/spreadsheet-worker.js`, and `/sample-contacts.csv` on your own domain. The latter two should return a JavaScript file and a CSV download, respectively.

## Option C: Another static host

Build locally with Node.js and npm:

```sh
npm ci
npm run build
```

Publish the **contents of `out/`** to a static host that serves HTTPS. You do not need a running Node.js process on the host. Configure a host that builds from Git with the same install/build/output settings above.

- Serve the app at the root of a domain or subdomain, such as `https://mail.example.com/`.
- Keep the `_next/` directory, `spreadsheet-worker.js`, `sample-contacts.csv`, and license files with the exported HTML.
- Serve JavaScript with a JavaScript MIME type. Do not rewrite missing worker/asset requests to `index.html`.
- Use `404.html` for missing pages if your host supports a custom error page.
- Copy the security headers in [vercel.json](../vercel.json) into your host's equivalent configuration. Other hosts do not automatically read that file.
- Use HTTPS. Script generation uses Web Crypto; opening `index.html` directly with `file://` is not supported.

**Subdirectory hosting is not configured.** A URL such as `https://example.com/my-project/` needs code/configuration changes for the Next.js base path and the root-relative worker and sample links. A domain root is the supported option; simply uploading the existing build to a GitHub Pages project subpath will not work correctly.

Do not upload `.env` files, `.vercel/`, your source contact lists, or local saved data. Only `out/` is the deployable site.

## Keep your copy up to date

For a GitHub fork, use **Sync fork** to review and merge upstream updates. Your connected Vercel project will normally build after changes reach its configured production branch. Check both CI and the deployment result before using the new version.

A repository created by the Deploy button is a copy, not necessarily a GitHub fork. To receive upstream changes with Git, first commit your own work, then:

```sh
git remote add upstream https://github.com/Edson-Edwin/Sheets_Mailer.git
git fetch upstream
git merge upstream/main
npm ci
npm run build
git push origin main
```

Add the `upstream` remote only once. If there are conflicts, resolve and test them before pushing; do not force-push to discard changes. Updating a copied repository may need Git experience, so choose the fork workflow if you want easier updates.

Changing domains does not move browser drafts. Finish or record your templates and settings on the old domain before moving. Keep Google send logs and campaign IDs when resuming previously started campaigns.

## Customize your copy

Change branding in `src/app/page.tsx`, page metadata in `src/app/layout.tsx`, styles in `src/app/globals.css`, and the icon in `src/app/icon.svg`. Read the installed Next.js documentation before changing framework behavior. Keep the license and third-party notices when redistributing.

Need help? See [deployment troubleshooting](TROUBLESHOOTING.md#deployment).
