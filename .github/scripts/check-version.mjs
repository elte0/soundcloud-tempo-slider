// Verifies that the release tag (e.g. v0.3.4) matches the version in all five places
// listed in CLAUDE.md's release process. Exits non-zero on any mismatch.
//
// Usage: node .github/scripts/check-version.mjs v0.3.4

import { readFileSync } from "node:fs";

const tag = process.argv[2];
if (!tag || !/^v\d+\.\d+\.\d+$/.test(tag)) {
    console.error(`Expected a tag like v1.2.3, got "${tag}".`);
    process.exit(1);
}
const expected = tag.slice(1);

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const packageLock = readJson("package-lock.json");
const uiSource = readFileSync("core/ui/UIService.ts", "utf8");
const creditsMatch = uiSource.match(/SC TEMPO (\d+\.\d+\.\d+)/);

const found = {
    "package.json": readJson("package.json").version,
    "package-lock.json (version)": packageLock.version,
    'package-lock.json (packages[""].version)': packageLock.packages?.[""]?.version,
    "chrome/manifest.json": readJson("chrome/manifest.json").version,
    "firefox/manifest.json": readJson("firefox/manifest.json").version,
    "core/ui/UIService.ts (credits)": creditsMatch ? creditsMatch[1] : undefined,
};

let ok = true;
for (const [place, version] of Object.entries(found)) {
    const matches = version === expected;
    ok &&= matches;
    console.log(`${matches ? "ok  " : "FAIL"} ${place}: ${version ?? "(not found)"}`);
}

if (!ok) {
    console.error(`\nVersion mismatch: tag ${tag} expects ${expected} everywhere. Bump all five places, then re-tag.`);
    process.exit(1);
}
console.log(`\nAll versions match ${expected}.`);
