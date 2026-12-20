"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { authCopy, localizedRoleLabels } from "@/lib/auth/copy";
import { useAppLanguage } from "@/lib/api/hooks";
import { Button } from "@/components/ui/button";
import type { Role } from "@/lib/types";
import { demoCredentialsPassword } from "@/lib/auth/demo-credentials";

const demoAccounts: Array<{ email: string; role: Role }> = [
  { email: "admin@bms.suez.local", role: "admin" },
  { email: "supervisor@bms.suez.local", role: "supervisor" },
  { email: "engineer@bms.suez.local", role: "engineer" },
  { email: "technician@bms.suez.local", role: "technician" },
  { email: "icu.staff@bms.suez.local", role: "department_user" },
  { email: "icu.head@bms.suez.local", role: "department_head" },
  { email: "er.staff@bms.suez.local", role: "department_user" },
  { email: "er.head@bms.suez.local", role: "department_head" },
  { email: "ambulance@bms.suez.local", role: "ambulance" },
  { email: "storekeeper@bms.suez.local", role: "storekeeper" },
  { email: "management@bms.suez.local", role: "management" },
];

export function DemoCredentials() {
  const [open, setOpen] = useState(false);
  const { language } = useAppLanguage();
  const text = authCopy(language);
  const roleNames = localizedRoleLabels(language);
  if (process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS !== "true") return null;

  return (
    <section className="rounded-lg border border-dashed border-border bg-muted/40 p-4">
      <Button
        type="button"
        variant="ghost"
        className="w-full justify-between"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {text.demoAccounts}
        {open ? <ChevronUp /> : <ChevronDown />}
      </Button>
      {open && (
        <div className="mt-3 flex flex-col gap-3">
          <div className="rounded-md bg-primary/10 px-3 py-2 text-sm">
            <span className="font-medium">{text.demoPasswordLabel}:</span>{" "}
            <code className="font-mono">{demoCredentialsPassword}</code>
          </div>
          <ul className="grid gap-2 text-xs sm:grid-cols-2">
            {demoAccounts.map((account) => (
              <li key={account.email} className="rounded-md border bg-card px-3 py-2">
                <span className="font-medium">{roleNames[account.role]}</span>
                <br />
                <code>{account.email}</code>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{text.demoNote}</p>
        </div>
      )}
    </section>
  );
}
