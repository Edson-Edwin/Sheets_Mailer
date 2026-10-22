# Run AutoSheets Mailer on your computer

[Back to README](../README.md)

You do not need a hosting account to run the app locally. You only need a Google account when you choose to send real emails through Google Apps Script.

## 1. Install the tools

Install [Node.js](https://nodejs.org/en/download), using version 22 or a newer supported LTS version. npm is included. Node 22 is the version used by CI and the project's `.nvmrc` file. If you already use nvm, run `nvm install` and `nvm use` from the project folder.

Install [Git](https://git-scm.com/downloads) if you want to clone the repository and easily get updates. You can also download a ZIP without Git.

Open **Terminal** on macOS/Linux, **PowerShell** on Windows, or **Terminal → New Terminal** in VS Code. Type these commands one at a time:

```sh
node --version
npm --version
git --version
```

Each should print a version. If a command is not recognized, restart your terminal after installing the tool. On Windows, if PowerShell blocks `npm.ps1`, use Command Prompt or `npm.cmd` in place of `npm`; you do not need to change your machine's script policy.

## 2. Get a copy

### Clone with Git

```sh
git clone https://github.com/Edson-Edwin/Sheets_Mailer.git
cd Sheets_Mailer
```

Cloning downloads the source code to a folder on your computer. It does not give you permission to push to the original repository. To keep your own changes online, first use GitHub's **Fork** button and clone the HTTPS URL shown under **Code** in your fork.

### Download without Git

1. Open the [repository](https://github.com/Edson-Edwin/Sheets_Mailer).
2. Select **Code → Download ZIP**.
3. Extract the ZIP; do not run commands inside the compressed archive.
4. Open the extracted folder in your terminal. It must contain `package.json`.

The following steps work for both approaches.

## 3. Install and start

```sh
npm ci
npm run dev
```

`npm ci` installs the exact dependency versions in `package-lock.json`. It needs an internet connection and may take a few minutes. Do not delete the lockfile or install a different `xlsx` package to work around a download problem.

`npm run dev` builds the spreadsheet worker and starts the development preview. Open the **Local** address printed in the terminal, normally [http://localhost:3000](http://localhost:3000). Keep the terminal open. Press **Ctrl+C** to stop the app when finished.

There is no `.env` file to create and no API key to obtain. The app never needs your Google password.

## 4. Try it safely

1. Select **Try sample data**.
2. Continue through **Write email**, **Review**, and **Set up sending**.
3. Read the live preview and try changing the message.
4. The final step explains that sample contacts cannot be exported for sending.

Then follow the [user guide](USER_GUIDE.md) with your own spreadsheet. Start any real sending test with one address you control.

## Preview the production version

Stop the development server, then run:

```sh
npm run build
npm start
```

The build writes static files into `out/`. `npm start` serves them at [http://127.0.0.1:3000](http://127.0.0.1:3000). This local preview serves files only; it is not an email backend. Rebuild after code changes to update this preview.

For an occupied port, stop the other server or use another port. For development:

```sh
npm run dev -- --port 3001
```

For the production preview, use `PORT=3001 npm start` on macOS/Linux, `$env:PORT=3001; npm start` in PowerShell, or `set PORT=3001&& npm start` in Command Prompt.

## Get updates

If you cloned the original repository and have no local changes:

```sh
git pull --ff-only
npm ci
npm run dev
```

If Git reports local changes or diverged branches, stop and save your work before resolving it. Do not reset or overwrite your files just to get an update. ZIP downloads need a new ZIP; keep your customized copy separately.

For forks, use GitHub's **Sync fork** and review the incoming changes, then pull your fork locally. See [updating a hosted copy](SELF_HOSTING.md#keep-your-copy-up-to-date).

## Next steps

- [Send your first campaign](USER_GUIDE.md)
- [Host your own copy](SELF_HOSTING.md)
- [Fix a setup problem](TROUBLESHOOTING.md)
- [Contribute a change](../CONTRIBUTING.md)
