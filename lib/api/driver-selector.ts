import { apiMode, assertHttpApiConfigured, type ApiMode } from "./mode";

export type ApiDriverPair<T> = Readonly<{ mock: T; http: T }>;

export function selectApiDriver<T>(drivers: ApiDriverPair<T>, mode: ApiMode = apiMode): T {
  if (mode === "http") assertHttpApiConfigured();
  return drivers[mode];
}
