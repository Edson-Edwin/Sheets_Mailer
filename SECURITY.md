# Security policy

## Report a vulnerability privately

Use GitHub's **Security → Report a vulnerability** for the upstream repository:

[Submit a private report](https://github.com/Edson-Edwin/Sheets_Mailer/security/advisories/new)

Include the affected commit/version, impact, reproduction steps, and a minimal example using fictional data. Do not open a public issue containing an exploit, real contacts, credentials, or private generated scripts. Ordinary installation questions and bugs without security impact belong in [Issues](https://github.com/Edson-Edwin/Sheets_Mailer/issues/new/choose).

Fork maintainers should enable their own private vulnerability reporting and update this link to their repository. If the private form is unavailable, open a minimal issue asking for a private reporting channel without disclosing vulnerability details.

## Supported code

Security fixes target the latest `main` branch. Older commits and customized forks do not have a guaranteed backport policy. Self-hosters are responsible for reviewing updates and redeploying their copies. Reports are handled on a best-effort basis; no response-time guarantee or bounty is offered.

## Data and trust

- Imported contact rows stay in browser memory in the unmodified app. Drafts are saved explicitly in local storage and can include personal text and Drive references.
- Browser storage is not encrypted secret storage. Avoid saved private drafts in shared browser profiles.
- Generated scripts can include private template text and sheet identifiers. Treat them as private when sharing logs or reports.
- Google Apps Script runs only when the user installs and executes the exported code in their own Google account. Review that code and Google's permission request before authorizing it.
- Static hosting does not make every fork trustworthy. The person serving the JavaScript can modify its behavior. Host a reviewed copy if that is part of your threat model.
- Never put credentials in the frontend, source repository, or `NEXT_PUBLIC_*` variables. There are no required app secrets.

See [architecture](docs/ARCHITECTURE.md) for the data flow, validation, worker limits, and send-log failure handling.
