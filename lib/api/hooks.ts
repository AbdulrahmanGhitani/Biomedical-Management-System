"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { getMockData, getServerMockData } from "./index";
import type { Language } from "../types";

export function useAppLanguage() {
  const { data, mutate } = useSWR<Language>(
    "bms.suez-language",
    () => {
      if (typeof window === "undefined") return "en";
      try {
        const saved = window.localStorage.getItem("bms.suez-language");
        return saved === "ar" || saved === "en" ? saved : "en";
      } catch {
        return "en";
      }
    },
    { fallbackData: "en", revalidateOnFocus: false },
  );

  const setLanguage = async (language: Language) => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem("bms.suez-language", language);
      } catch {
        // Keep the in-memory preference usable when browser storage is unavailable.
      }
      document.documentElement.lang = language;
      document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
      document.cookie = `bms.suez-language=${language}; Path=/; Max-Age=31536000; SameSite=Lax`;
    }
    await mutate(language, { revalidate: false });
  };

  return { language: data ?? "en", setLanguage };
}

export function useAppTheme() {
  const { data, mutate } = useSWR<boolean>(
    "bms.suez-theme-state",
    () => {
      if (typeof document === "undefined") return true;
      return document.documentElement.classList.contains("dark");
    },
    { fallbackData: true, revalidateOnFocus: false },
  );

  const setDark = async (dark: boolean) => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", dark);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
      try {
        window.localStorage.setItem("bms.suez-theme", dark ? "dark" : "light");
      } catch {
        // The cookie remains available if browser storage is restricted.
      }
      document.cookie = `bms.suez-theme=${dark ? "dark" : "light"}; Path=/; Max-Age=31536000; SameSite=Lax`;
    }
    await mutate(dark, { revalidate: false });
  };

  return { dark: data ?? true, setDark };
}

export function useOnlineStatus() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

export function useAppData() {
  const { data } = useSWR("biomed-data", () => getMockData(), {
    fallbackData: getServerMockData(),
    revalidateOnFocus: true,
  });
  return data ?? getServerMockData();
}
