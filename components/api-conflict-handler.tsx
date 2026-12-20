"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConflictDialog } from "@/components/api-states";
import { createTranslator } from "@/lib/i18n";
import { useAppLanguage } from "@/lib/api/hooks";

type ConflictDetail = { requestId?: string };

export function ApiConflictHandler() {
  const { language } = useAppLanguage();
  const t = createTranslator(language);
  const [requestId, setRequestId] = useState<string>();

  useEffect(() => {
    const onConflict = (event: Event) => {
      const detail = (event as CustomEvent<ConflictDetail>).detail;
      setRequestId(detail?.requestId);
    };
    window.addEventListener("app:conflict", onConflict);
    return () => window.removeEventListener("app:conflict", onConflict);
  }, []);

  if (!requestId) return null;

  return (
    <ConflictDialog title={t("apiConflictTitle")} description={t("apiConflictDescription")}>
      <p className="w-full text-xs text-muted-foreground">
        {t("apiRequestId")}: <code>{requestId}</code>
      </p>
      <Button type="button" variant="outline" autoFocus onClick={() => setRequestId(undefined)}>
        {t("apiConflictClose")}
      </Button>
    </ConflictDialog>
  );
}
