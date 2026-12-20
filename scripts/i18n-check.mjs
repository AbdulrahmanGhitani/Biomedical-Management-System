import fs from "node:fs";
import path from "node:path";

const file = path.resolve("lib/i18n/namespaces.ts");
const source = fs.readFileSync(file, "utf8");
const pairs = [...source.matchAll(/\{ en: '([^']*)', ar: '([^']*)' \}/g)];
const missingArabic = pairs.filter(([, , ar]) => !ar.trim());
const missingEnglish = pairs.filter(([, en]) => !en.trim());
const jsxFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".next")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(tsx|jsx)$/.test(entry.name)) jsxFiles.push(full);
  }
}
walk(process.cwd());
const i18nSource = fs.readFileSync(path.resolve("lib/i18n.ts"), "utf8");
const arabicMap =
  i18nSource.match(/const arabicUiCopy: Record<string, string> = \{([\s\S]*?)\n\}/)?.[1] ?? "";
const arabicKeys = [...arabicMap.matchAll(/(?:'([^']+)'|"([^"]+)")\s*:/g)].map(
  ([, single, double]) => single ?? double,
);
const englishMap = i18nSource.match(/en: \{([\s\S]*?)\n\s*ar: \{/)?.[1] ?? "";
const englishValues = [...englishMap.matchAll(/\w+:\s*(?:'([^']*)'|"([^"]*)")/g)].map(
  ([, single, double]) => single ?? double,
);
const translatedCopy = new Set([...arabicKeys, ...englishValues]);
const literalPattern = />\s*([^<{]+?)\s*</g;
const plainTextPattern = /^[\p{L}\p{N}\s.,!?;:·—–/()&'’+-]+$/u;
const literals = jsxFiles.flatMap((fileName) => {
  const contents = fs.readFileSync(fileName, "utf8");
  return [...contents.matchAll(literalPattern)].flatMap((match) => {
    const text = match[1]
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, "&")
      .trim();
    if (
      !text ||
      !/[\p{L}]{2}/u.test(text) ||
      !plainTextPattern.test(text) ||
      translatedCopy.has(text) ||
      /\b(?:const|let|var|function|if|return|Promise)\b|&&|\|\||^[a-zA-Z_$][\w$]*\.[\w$]+\s*[-+*/]/.test(
        text,
      ) ||
      /^[A-Z]{2,}-\d+(?:-\d+)*$/.test(text) ||
      fileName.endsWith(`${path.sep}localized-content.tsx`)
    )
      return [];
    return [`${fileName}: ${text}`];
  });
});
console.log(`Checked ${pairs.length} bilingual keys and ${jsxFiles.length} JSX files.`);
if (missingArabic.length || missingEnglish.length) {
  console.error(`Missing translations: ${missingEnglish.length + missingArabic.length}`);
  process.exitCode = 1;
}
if (literals.length) {
  console.error(`Found ${literals.length} likely untranslated JSX literals.`);
  for (const literal of literals.slice(0, 25)) console.error(literal);
  process.exitCode = 1;
}
