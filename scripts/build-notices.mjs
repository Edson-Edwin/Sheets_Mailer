import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const files = [
  "next/license.md",
  "react/LICENSE",
  "react-dom/LICENSE",
  "lucide-react/LICENSE",
  "xlsx/LICENSE",
];

// Next ships bundled dependencies with their own notices. Include the complete
// set, even for build-only components, so static redistributions retain them.
async function collect(directory) {
  const entries = await readdir(join("node_modules", directory), {
    withFileTypes: true,
  });
  for (const entry of entries) {
    const path = directory + "/" + entry.name;
    if (entry.isDirectory()) await collect(path);
    else if (/^(licen[cs]e|notice)(\..*)?$/i.test(entry.name)) files.push(path);
  }
}
await collect("next/dist/compiled");

const sections = await Promise.all(
  [...new Set(files)].sort().map(async (path) => {
    const license = await readFile(join("node_modules", path), "utf8");
    const text = license
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+$/gm, "")
      .trim();
    return `===== ${path} =====\n\n${text}\n`;
  }),
);
await writeFile(
  "public/THIRD_PARTY_NOTICES.txt",
  "AutoSheets Mailer — third-party license notices\n\n" +
    "Generated from installed dependencies by npm run licenses.\n" +
    "Original license texts follow; dependencies retain their own terms.\n\n" +
    sections.join("\n"),
);
await writeFile("public/LICENSE.txt", await readFile("LICENSE", "utf8"));
console.log(
  `Distributed ${sections.length} dependency notices and MIT license.`,
);
