import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { AppLocalizedContent } from "@/components/localized-content";
import { AuthProvider } from "@/components/auth-provider";
import { AuthGate } from "@/components/auth-gate";
import { QueryProvider } from "@/components/query-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Suez Military Hospital | Biomedical Management System",
  description:
    "Secure biomedical engineering management for hospital equipment, maintenance, and operational readiness.",
  generator: "ASG",
  icons: {
    icon: [
      {
        url: "/emblem_32_dark.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/emblem_32_dark.png",
        media: "(prefers-color-scheme: dark)",
      },
    ],
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "white" },
    { media: "(prefers-color-scheme: dark)", color: "black" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const savedCookies = await cookies();
  const savedTheme = savedCookies.get("bms.suez-theme")?.value;
  const savedLanguage = savedCookies.get("bms.suez-language")?.value;
  const theme = savedTheme === "light" ? "light" : "dark";
  const language = savedLanguage === "ar" ? "ar" : "en";
  return (
    <html
      lang={language}
      dir={language === "ar" ? "rtl" : "ltr"}
      className={theme === "dark" ? "dark" : undefined}
      data-theme={theme}
      suppressHydrationWarning
    >
      <body className="antialiased">
        <QueryProvider>
          <AuthProvider>
            <AppLocalizedContent>
              <AuthGate>{children}</AuthGate>
            </AppLocalizedContent>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
