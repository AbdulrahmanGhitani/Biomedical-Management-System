"use client";

import { useState } from "react";
import { ArrowLeft, Save, Wrench } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { workOrdersApi } from "@/lib/api";
import { useFeatureMutation } from "@/lib/api/query-hooks";
import { ApiError } from "@/lib/api/contracts";
import type { WorkOrder } from "@/lib/types";

export default function NewWorkOrderPage() {
  const [title, setTitle] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, readonly string[]>>({});
  const [error, setError] = useState("");
  const createMutation = useFeatureMutation("workOrders", (input: Omit<WorkOrder, "id">) =>
    workOrdersApi.create(input),
  );
  const submit = async () => {
    if (createMutation.isPending || !title.trim()) return;
    setError("");
    setValidationErrors({});
    try {
      await createMutation.mutateAsync({
        number: `WO-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
        title: title.trim(),
        priority: "medium",
        status: "submitted",
        dueDate: new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString().slice(0, 10),
        source: "Command center",
      });
      setSubmitted(true);
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "validation")
        setValidationErrors(cause.fieldErrors);
      setError(cause instanceof Error ? cause.message : "Unable to create work order");
    }
  };
  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft />
          Back to command center
        </Link>
        <section className="rounded-md border bg-card p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-md bg-muted p-2">
              <Wrench />
            </div>
            <div>
              <h1 className="text-2xl font-semibold">New work order</h1>
              <p className="text-sm text-muted-foreground">
                Create a request for the biomedical service team.
              </p>
            </div>
          </div>
          {submitted ? (
            <div className="rounded-md border border-emerald-600/40 p-4 text-sm text-emerald-600">
              Work order created successfully.{" "}
              <Link href="/workOrders" className="font-medium underline">
                View work orders
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <label className="grid gap-2 text-sm font-medium" htmlFor="title">
                Issue summary
                <input
                  id="title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Describe the equipment issue"
                  className="h-11 rounded-md border border-border bg-background px-3 font-normal outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              {Object.entries(validationErrors).map(([field, messages]) => (
                <p key={field} role="alert" className="text-sm text-destructive">
                  {field}: {messages.join(", ")}
                </p>
              ))}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <Button onClick={submit} disabled={!title.trim() || createMutation.isPending}>
                <Save data-icon="inline-start" />
                {createMutation.isPending ? "Creating…" : "Create work order"}
              </Button>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
