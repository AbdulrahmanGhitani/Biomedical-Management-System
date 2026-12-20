"use client";

import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AmbulanceIcon } from "@/components/ambulance-icon";
import { Button } from "@/components/ui/button";
import { ambulancesApi } from "@/lib/api";
import { logRunsApi, logTemplatesApi } from "@/lib/api/logs";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { useFeatureMutation, useFeatureQuery } from "@/lib/api/query-hooks";
import { ErrorState, PageLoading } from "@/components/api-states";
import type { Ambulance, LogRun, LogRunItem, LogTemplate, User } from "@/lib/types";

const currentUser: User = {
  id: "user-supervisor",
  name: "Ahmed Hassan",
  email: "ahmed@bms.suez.local",
  role: "supervisor",
  departmentIds: [],
  active: true,
};
const emptyRunItems: LogRunItem[] = [];

export default function AmbulanceCheckPage({
  params,
}: {
  params: Promise<{ id: string; runId: string }>;
}) {
  const { id, runId } = use(params);
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [signature, setSignature] = useState(currentUser.name);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const ambulanceQuery = useFeatureQuery(
    apiQueryKeys.ambulances.detail(id),
    () => ambulancesApi.get(id),
    Boolean(id),
  );
  const runQuery = useFeatureQuery(
    apiQueryKeys.logs.detail(runId),
    () => logRunsApi.get(runId),
    Boolean(runId),
  );
  const templateQuery = useFeatureQuery(["logs", "templates"], () => logTemplatesApi.list());
  const answersQuery = useFeatureQuery(
    ["logs", "items", runId],
    () => logRunsApi.items(runId),
    Boolean(runQuery.data),
  );
  const ambulance = ambulanceQuery.data ?? undefined;
  const run = runQuery.data ?? undefined;
  const template = templateQuery.data?.find((item) => item.id === run?.templateId);
  const [localAnswers, setLocalAnswers] = useState<LogRunItem[]>();
  const answers = localAnswers ?? answersQuery.data ?? emptyRunItems;
  const updateMutation = useFeatureMutation(
    "logs",
    (input: { runId: string; itemId: string; changes: Partial<LogRunItem> }) =>
      logRunsApi.updateItem(input.runId, input.itemId, input.changes),
  );
  const submitMutation = useFeatureMutation(
    "logs",
    (input: {
      id: string;
      overallResult: "Ready" | "Ready with notes" | "Not ready";
      notes: string;
      signatureName: string;
    }) => logRunsApi.submit(input.id, input),
  );
  const answered = answers.every(
    (item) =>
      item.result !== "Not checked" && (item.result !== "Fail" || Boolean(item.comment?.trim())),
  );
  const failed = answers.filter((item) => item.result === "Fail");
  const counts = useMemo(
    () => ({
      pass: answers.filter((i) => i.result === "Pass").length,
      fail: failed.length,
      na: answers.filter((i) => i.result === "N/A").length,
    }),
    [answers, failed.length],
  );
  const saveAnswer = async (item: LogRunItem, next: LogRunItem) => {
    setLocalAnswers((current) =>
      (current ?? answersQuery.data ?? []).map((entry) =>
        entry.itemId === item.itemId ? next : entry,
      ),
    );
    try {
      await updateMutation.mutateAsync({ runId: item.runId, itemId: item.itemId, changes: next });
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save checklist item");
    }
  };
  const update = async (item: LogRunItem, result: LogRunItem["result"]) => {
    if (updateMutation.isPending) return;
    await saveAnswer(item, { ...item, result });
  };
  const submit = async () => {
    if (submitMutation.isPending) return;
    if (!answered) {
      setError("Answer every item and add a note for each failed item before submitting.");
      return;
    }
    const result = failed.some(
      (item) => template?.items.find((t) => t.id === item.itemId)?.isCritical,
    )
      ? "Not ready"
      : failed.length
        ? "Ready with notes"
        : "Ready";
    try {
      await submitMutation.mutateAsync({
        id: run!.id,
        overallResult: result,
        notes,
        signatureName: signature,
      });
      setSubmitted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to submit checklist");
    }
  };
  if (
    ambulanceQuery.isLoading ||
    runQuery.isLoading ||
    templateQuery.isLoading ||
    answersQuery.isLoading
  )
    return (
      <main className="min-h-screen p-6">
        <PageLoading label="Loading ambulance check" />
      </main>
    );
  const loadError =
    ambulanceQuery.error ?? runQuery.error ?? templateQuery.error ?? answersQuery.error;
  if (loadError)
    return (
      <main className="min-h-screen p-6">
        <ErrorState
          title="Unable to load ambulance check"
          description={loadError instanceof Error ? loadError.message : undefined}
          onRetry={() => {
            void ambulanceQuery.refetch();
            void runQuery.refetch();
            void templateQuery.refetch();
            void answersQuery.refetch();
          }}
        />
      </main>
    );
  if (!ambulance || !template || !run)
    return (
      <main className="min-h-screen p-6">
        <ErrorState
          title="Check not found"
          description="The ambulance check may have been removed or is unavailable to your account."
        />
      </main>
    );
  if (submitted)
    return (
      <main className="min-h-screen bg-background p-4 md:p-10">
        <div className="mx-auto max-w-3xl rounded-lg border bg-card p-6 md:p-10">
          <p className="text-sm text-muted-foreground">Check saved to history</p>
          <h1 className="mt-2 text-3xl font-semibold">{run.overallResult ?? "Ready"}</h1>
          <p className="mt-3 text-muted-foreground">
            {ambulance.identifier} · {counts.pass} working · {counts.fail} not working · {counts.na}{" "}
            not applicable
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button onClick={() => router.push(`/logs/${run.id}`)}>View this record</Button>
            <Button variant="outline" onClick={() => router.push("/ambulances")}>
              Back to ambulances
            </Button>
          </div>
        </div>
      </main>
    );
  return (
    <main className="min-h-screen bg-background p-4 md:p-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="flex items-center gap-3 border-b pb-5">
          <div className="flex size-14 items-center justify-center rounded-md bg-[var(--surface-muted)]">
            <AmbulanceIcon size={42} />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Ambulance daily readiness check</p>
            <h1 className="text-2xl font-semibold">{ambulance.identifier}</h1>
            <p className="text-sm text-muted-foreground">
              {ambulance.plate} · {run.shift} · {run.scheduledDate} · {run.performedBy}
            </p>
          </div>
        </header>
        <div className="rounded-md border bg-card p-4">
          <div className="flex justify-between text-sm">
            <span>Check progress</span>
            <span>
              {answers.filter((i) => i.result !== "Not checked").length} of {answers.length}
            </span>
          </div>
          <div className="mt-3 h-2 rounded-full bg-[var(--surface-muted)]">
            <div
              className="h-full rounded-full bg-[var(--primary)]"
              style={{
                width: `${answers.length ? (answers.filter((i) => i.result !== "Not checked").length / answers.length) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
        {template.items.map((def) => {
          const item = answers.find((entry) => entry.itemId === def.id);
          if (!item) return null;
          return (
            <section key={def.id} className="rounded-md border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {def.category}
                    {def.isCritical ? " · Critical" : ""}
                  </p>
                  <h2 className="mt-1 text-lg font-medium">{def.label.en}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{def.label.ar}</p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {item.result === "Not checked" ? "Not checked" : item.result}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                <Button
                  className="min-h-12"
                  variant={item.result === "Pass" ? "default" : "outline"}
                  onClick={() => void update(item, "Pass")}
                >
                  Working
                </Button>
                <Button
                  className="min-h-12"
                  variant={item.result === "Fail" ? "destructive" : "outline"}
                  onClick={() => void update(item, "Fail")}
                >
                  Not working
                </Button>
                <Button
                  className="min-h-12"
                  variant={item.result === "N/A" ? "secondary" : "outline"}
                  onClick={() => void update(item, "N/A")}
                >
                  N/A
                </Button>
              </div>
              {def.inputType === "number" && (
                <label className="mt-3 block text-sm">
                  Value ({def.unit})
                  <input
                    type="number"
                    min={def.minValue}
                    max={def.maxValue}
                    value={item.numericValue ?? ""}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      const outOfRange =
                        value < (def.minValue ?? -Infinity) || value > (def.maxValue ?? Infinity);
                      const next = {
                        ...item,
                        numericValue: value,
                        result: outOfRange ? ("Fail" as const) : ("Pass" as const),
                        comment: outOfRange
                          ? `Value must be between ${def.minValue} and ${def.maxValue} ${def.unit ?? ""}`
                          : item.comment,
                      };
                      void saveAnswer(item, next);
                    }}
                    className="mt-2 h-11 w-full rounded-md border bg-background px-3"
                  />
                </label>
              )}
              {item.result === "Fail" && (
                <textarea
                  value={item.comment ?? ""}
                  onChange={(event) => {
                    const next = { ...item, comment: event.target.value };
                    void saveAnswer(item, next);
                  }}
                  placeholder="Required note for this failure"
                  className="mt-3 min-h-20 w-full rounded-md border bg-background p-3 text-sm"
                  dir="auto"
                />
              )}
            </section>
          );
        })}
        <section className="rounded-md border bg-card p-5">
          <label className="text-sm font-medium">
            General notes
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="mt-2 min-h-24 w-full rounded-md border bg-background p-3"
              dir="auto"
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Typed signature
            <input
              value={signature}
              onChange={(event) => setSignature(event.target.value)}
              className="mt-2 h-11 w-full rounded-md border bg-background px-3"
            />
          </label>
        </section>
        {error && (
          <p
            role="alert"
            className="rounded-md border border-[var(--danger)]/40 bg-[var(--danger-bg)] p-3 text-sm text-[var(--danger)]"
          >
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-between gap-3">
          <Button variant="outline" onClick={() => router.push("/ambulances")}>
            Save and continue later
          </Button>
          <Button
            onClick={() => void submit()}
            disabled={run.status === "Completed" || submitMutation.isPending}
          >
            {submitMutation.isPending ? "Submitting…" : "Submit check"}
          </Button>
        </div>
      </div>
    </main>
  );
}
