import type { Language } from "./types";

export type Digits = "latn" | "arab";
export type DateMode = "gregory" | "islamic";

const localeFor = (language: Language, digits: Digits = "latn") =>
  language === "ar" ? `ar-EG-u-nu-${digits}` : `en-US-u-nu-${digits}`;

export function formatNumber(
  value: number,
  language: Language = "en",
  digits: Digits = "latn",
  options?: Intl.NumberFormatOptions,
) {
  return new Intl.NumberFormat(localeFor(language, digits), options).format(value);
}

export function formatDate(
  value: string | Date,
  language: Language = "en",
  digits: Digits = language === "ar" ? "arab" : "latn",
  mode: DateMode = "gregory",
) {
  return new Intl.DateTimeFormat(localeFor(language, digits), {
    dateStyle: language === "ar" ? "long" : "medium",
    calendar: mode === "islamic" ? "islamic" : "gregory",
  }).format(new Date(value));
}

export function formatRelative(
  value: number,
  unit: Intl.RelativeTimeFormatUnit,
  language: Language = "en",
  digits: Digits = "latn",
) {
  return new Intl.RelativeTimeFormat(localeFor(language, digits), { numeric: "auto" }).format(
    value,
    unit,
  );
}

export function formatCurrency(value: number, language: Language = "en", digits: Digits = "latn") {
  return new Intl.NumberFormat(localeFor(language, digits), {
    style: "currency",
    currency: "EGP",
  }).format(value);
}

export function formatUnit(
  value: number,
  unit: string,
  language: Language = "en",
  digits: Digits = "latn",
) {
  return `${formatNumber(value, language, digits)} ${unit}`;
}
