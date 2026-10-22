# Third-party notices

AutoSheets Mailer's original code and documentation are under [MIT](LICENSE). Dependencies keep their own licenses; the project license does not replace them.

| Direct runtime dependency | License                                         | Source                                                                                                |
| ------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Next.js                   | MIT                                             | [vercel/next.js](https://github.com/vercel/next.js)                                                   |
| React and React DOM       | MIT                                             | [facebook/react](https://github.com/facebook/react)                                                   |
| Lucide React              | ISC, with MIT notices for Feather-derived icons | [lucide-icons/lucide](https://github.com/lucide-icons/lucide)                                         |
| SheetJS Community Edition | Apache-2.0                                      | [SheetJS installation and source](https://docs.sheetjs.com/docs/getting-started/installation/nodejs/) |

Installed versions are recorded in `package-lock.json`. License texts for these direct runtime dependencies and bundled Next.js components are included in [public/THIRD_PARTY_NOTICES.txt](public/THIRD_PARTY_NOTICES.txt), which is copied into the static export. The project's own license is also included as [public/LICENSE.txt](public/LICENSE.txt). Keep these files and generated bundle license comments when redistributing the built frontend.

The worker build preserves legal comments with esbuild's `legalComments: 'eof'`. Development/build tools and transitive packages may have additional licenses in their installed package directories. This document is an attribution guide, not a claim that all dependencies use MIT.

When updating dependencies, run `npm run licenses` after installation and commit the updated files in `public/`. Production builds also regenerate them automatically. The notice file includes all license/notice files under Next.js's compiled dependencies as a conservative superset; some of those components are used only during builds. If you add a runtime dependency, add its license path to `scripts/build-notices.mjs` as well.
