import type { Language } from "./types";
import { formatDate } from "./format";

export function csvCell(value: unknown) {
  const rawText = String(value ?? "");
  const text = /^[\s]*[=+\-@]/.test(rawText) ? `'${rawText}` : rawText;
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function exportCsv(
  filename: string,
  headers: string[],
  rows: unknown[][],
  language: Language = "en",
) {
  const localizedDate = formatDate(new Date(), language);
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
  const payload = `\uFEFF${csv}\n${csvCell(language === "ar" ? "تاريخ التصدير" : "Export date")},${csvCell(localizedDate)}`;
  const url = URL.createObjectURL(new Blob([payload], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download =
    filename
      .replace(/[\\/\\?%*:|"<>\x00-\x1F]/g, "-")
      .replace(/^\.+/, "")
      .slice(0, 120) || "export.csv";
  link.click();
  URL.revokeObjectURL(url);
}
