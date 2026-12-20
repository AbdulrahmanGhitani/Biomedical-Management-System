import { notFound } from "next/navigation";
import { LogHistoryPage } from "@/components/log-history-page";
import { AppShell } from "@/components/app-shell";
import { getRecordLog, getRecordRows } from "@/lib/records-catalog";

export default async function RecordHistoryRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const definition = getRecordLog(slug);
  if (!definition) notFound();
  const rows = getRecordRows(slug);
  const runs = rows.map((row) => ({
    id: row.id,
    templateId: slug,
    templateVersion: 1,
    subjectType: "custom" as const,
    subjectId: row.subject,
    scheduledDate: row.date,
    shift: "All day",
    status: row.status as "Completed" | "Late" | "Missed",
    performedBy: row.performer,
    overallResult: row.result as "Passed" | "Ready with notes" | "Failed",
    notes: row.detail,
    linkedWorkOrderIds: row.result === "Failed" ? ["WO-2026-0142"] : [],
  }));
  return (
    <AppShell>
      <LogHistoryPage title={definition.title} runs={runs} />
    </AppShell>
  );
}
