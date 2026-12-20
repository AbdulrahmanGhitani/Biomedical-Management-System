"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  Cylinder as CylinderIcon,
  RotateCcw,
  Search,
  ShieldAlert,
  Truck,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { GasCylinderGauge } from "@/components/gas-cylinder-gauge";
import { EmptyState, ErrorState, PageLoading } from "@/components/api-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAppLanguage } from "@/lib/api/hooks";
import { apiQueryKeys } from "@/lib/api/query-keys";
import {
  useDebouncedValue,
  useFeatureMutation,
  useFeatureQuery,
  useUrlSearchParam,
} from "@/lib/api/query-hooks";
import { cylinderLedgerApi, cylinderRecordsApi } from "@/lib/api/modules";
import { ApiError } from "@/lib/api/contracts";
import { createTranslator, type TranslationKey } from "@/lib/i18n";
import type { Cylinder } from "@/lib/types";

const pageSize = 8;
const gasKeys = ["Oxygen", "Nitrous oxide", "Carbon dioxide", "Medical air", "Nitrogen"] as const;
const statusKeys: Record<Cylinder["status"], TranslationKey> = {
  full: "cylinderFull",
  in_use: "cylinderInUse",
  empty: "cylinderEmpty",
  awaiting_refill: "cylinderAwaitingRefill",
  at_supplier: "cylinderAtSupplier",
  out_of_service: "cylinderOutOfService",
};
const statusTone: Record<Cylinder["status"], "default" | "secondary" | "destructive" | "outline"> =
  {
    full: "default",
    in_use: "secondary",
    empty: "destructive",
    awaiting_refill: "outline",
    at_supplier: "outline",
    out_of_service: "destructive",
  };
const noCylinders: Cylinder[] = [];

function apiMessage(error: unknown, t: (key: TranslationKey) => string) {
  if (!(error instanceof ApiError)) return t("apiFailed");
  const message =
    error.status === 403
      ? t("apiForbidden")
      : error.status === 404
        ? t("apiNotFound")
        : error.message;
  return error.requestId ? `${message} · ${t("apiRequestId")}: ${error.requestId}` : message;
}

export default function CylindersPage() {
  const { language } = useAppLanguage();
  const t = useMemo(() => createTranslator(language), [language]);
  const [gasParam, setGasParam] = useUrlSearchParam("gas", "Oxygen");
  const [statusParam, setStatusParam] = useUrlSearchParam("status", "all");
  const [search, setSearch] = useUrlSearchParam("q");
  const [pageParam, setPageParam] = useUrlSearchParam("page", "1");
  const gas =
    gasParam === "all" || gasKeys.includes(gasParam as (typeof gasKeys)[number])
      ? gasParam
      : "Oxygen";
  const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);
  const debouncedSearch = useDebouncedValue(search, 300);
  const today = new Date().toISOString().slice(0, 10);
  const filters = {
    ...(gas !== "all" ? { gasType: gas } : {}),
    ...(statusParam !== "all" && statusParam !== "test" ? { status: statusParam } : {}),
  };
  const listQuery = useFeatureQuery(
    apiQueryKeys.cylinders.list({
      page,
      perPage: pageSize,
      search: debouncedSearch,
      sortBy: "cylinderId",
      sortDirection: "asc",
      filters,
    }),
    () =>
      cylinderRecordsApi.list({
        page,
        perPage: pageSize,
        search: debouncedSearch,
        sortBy: "cylinderId",
        sortDirection: "asc",
        filters,
      }),
  );
  const ledgerQuery = useFeatureQuery(["cylinders", "ledger", { page: 1, perPage: 20, gas }], () =>
    cylinderLedgerApi.list({ page: 1, perPage: 20, sortBy: "date", sortDirection: "desc" }),
  );
  const snapshotQuery = useFeatureQuery(["cylinders", "snapshot"], () =>
    cylinderLedgerApi.snapshot(),
  );
  const invalidations = [["notifications"] as const];
  const issueMutation = useFeatureMutation(
    "cylinders",
    (input: { cylinderId?: string; gasType?: string; destination?: string }) =>
      cylinderLedgerApi.issue(input),
    invalidations,
  );
  const receiveMutation = useFeatureMutation(
    "cylinders",
    (input: { cylinderId: string }) => cylinderLedgerApi.receive(input),
    invalidations,
  );
  const refillMutation = useFeatureMutation(
    "cylinders",
    (input: { cylinderId: string }) => cylinderLedgerApi.sendForRefill(input),
    invalidations,
  );
  const returnMutation = useFeatureMutation(
    "cylinders",
    (input: { cylinderId: string }) => cylinderLedgerApi.returnEmpty(input),
    invalidations,
  );
  const outOfServiceMutation = useFeatureMutation(
    "cylinders",
    (input: { cylinderId: string }) => cylinderLedgerApi.markOutOfService(input),
    invalidations,
  );
  const undoMutation = useFeatureMutation(
    "cylinders",
    (id: string) => cylinderLedgerApi.undo(id),
    invalidations,
  );
  const [dialog, setDialog] = useState<"issue" | "receive" | null>(null);
  const [destination, setDestination] = useState("ICU");
  const [selectedId, setSelectedId] = useState("");
  const [notice, setNotice] = useState("");
  const cylinders = listQuery.data?.data ?? noCylinders;
  const snapshot = snapshotQuery.data?.data;
  const events = (ledgerQuery.data?.data ?? []).filter(
    (event) => gas === "all" || event.gasType === gas,
  );
  const lastEvent = events[0];
  const visible =
    statusParam === "test" ? cylinders.filter((item) => item.testDue <= today) : cylinders;
  const busy =
    issueMutation.isPending ||
    receiveMutation.isPending ||
    refillMutation.isPending ||
    returnMutation.isPending ||
    outOfServiceMutation.isPending ||
    undoMutation.isPending;
  const loadError = listQuery.error ?? ledgerQuery.error ?? snapshotQuery.error;
  const selectedStats = gas === "all" ? snapshot : snapshot?.byGas[gas];
  const full = selectedStats?.full ?? 0;
  const total = selectedStats?.total ?? 0;
  const moveError = [
    issueMutation.error,
    receiveMutation.error,
    refillMutation.error,
    returnMutation.error,
    outOfServiceMutation.error,
    undoMutation.error,
  ].find(Boolean);

  const refreshModule = () => {
    void listQuery.refetch();
    void ledgerQuery.refetch();
    void snapshotQuery.refetch();
  };
  const beginMovement = (kind: "issue" | "receive", cylinder?: Cylinder) => {
    setSelectedId(cylinder?.cylinderId ?? "");
    setDialog(kind);
  };
  const confirmMovement = async () => {
    if (!dialog || busy) return;
    try {
      if (dialog === "issue") {
        await issueMutation.mutateAsync({
          cylinderId: selectedId || undefined,
          gasType: gas === "all" ? undefined : gas,
          destination,
        });
      } else if (selectedId) {
        await receiveMutation.mutateAsync({ cylinderId: selectedId });
      }
      setNotice(t("cylinderMovementSaved"));
      setDialog(null);
    } catch {
      setNotice("");
    }
  };
  const runAction = async (action: () => Promise<unknown>) => {
    try {
      await action();
      setNotice(t("cylinderMovementSaved"));
    } catch {
      setNotice("");
    }
  };
  const gasLabel = (value: string) =>
    value === "Oxygen"
      ? t("cylinderOxygen")
      : value === "Nitrous oxide"
        ? t("cylinderNitrousOxide")
        : value === "Carbon dioxide"
          ? t("cylinderCarbonDioxide")
          : value === "Medical air"
            ? t("cylinderMedicalAir")
            : value === "Nitrogen"
              ? t("cylinderNitrogen")
              : t("cylinderAllGases");

  if (listQuery.isLoading || ledgerQuery.isLoading || snapshotQuery.isLoading)
    return (
      <AppShell>
        <PageLoading label={t("cylinders")} />
      </AppShell>
    );
  if (loadError instanceof ApiError && loadError.status === 403)
    return (
      <AppShell>
        <EmptyState title={t("apiForbidden")} description={apiMessage(loadError, t)} />
      </AppShell>
    );
  if (loadError)
    return (
      <AppShell>
        <ErrorState
          title={t("cylinderLoadError")}
          description={apiMessage(loadError, t)}
          onRetry={refreshModule}
        />
      </AppShell>
    );

  return (
    <AppShell>
      <main
        className="mx-auto flex w-full max-w-[1440px] flex-col gap-6"
        aria-busy={listQuery.isFetching || ledgerQuery.isFetching || snapshotQuery.isFetching}
      >
        <header className="flex min-h-14 flex-col justify-between gap-4 rounded-md border bg-card px-5 py-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <CylinderIcon aria-hidden="true" className="text-muted-foreground" size={26} />
            <div>
              <p className="text-xs text-muted-foreground">{t("cylinders")}</p>
              <h1 className="text-xl font-semibold">{t("cylinderRegister")}</h1>
              <p className="text-sm text-muted-foreground">{t("cylinderPageDescription")}</p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={refreshModule}
            disabled={listQuery.isFetching || ledgerQuery.isFetching || snapshotQuery.isFetching}
          >
            {t("apiRetry")}
          </Button>
        </header>

        <div className="flex flex-wrap gap-2" role="group" aria-label={t("cylinders")}>
          <Button
            type="button"
            variant={gas === "all" ? "default" : "outline"}
            aria-pressed={gas === "all"}
            onClick={() => {
              setGasParam("all");
              setPageParam("1");
              setStatusParam("all");
            }}
          >
            {t("cylinderAllGases")}
          </Button>
          {gasKeys.map((value) => (
            <Button
              key={value}
              type="button"
              variant={gas === value ? "default" : "outline"}
              aria-pressed={gas === value}
              onClick={() => {
                setGasParam(value);
                setPageParam("1");
                setStatusParam("all");
              }}
            >
              {gasLabel(value)}
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {(
            [
              ["cylinderFull", full, "full"],
              ["cylinderInUse", selectedStats?.inUse ?? 0, "in_use"],
              [
                "cylinderAwaitingRefill",
                (selectedStats?.empty ?? 0) +
                  (selectedStats?.awaitingRefill ?? 0) +
                  (selectedStats?.atSupplier ?? 0),
                "empty",
              ],
              ["cylinderTestAlerts", selectedStats?.testAlerts ?? 0, "test"],
            ] as const
          ).map(([key, value, filterKey]) => (
            <button
              key={key}
              type="button"
              aria-pressed={statusParam === filterKey}
              onClick={() => {
                setStatusParam(statusParam === filterKey ? "all" : filterKey);
                setPageParam("1");
              }}
              className={`rounded-md border bg-card p-4 text-start ${statusParam === filterKey ? "border-primary" : ""}`}
            >
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>{t(key)}</span>
                <ShieldAlert aria-hidden="true" size={17} />
              </div>
              <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
            </button>
          ))}
        </div>

        <section className="grid gap-4 lg:grid-cols-[1.35fr_.65fr]">
          <GasCylinderGauge
            full={full}
            total={total}
            gas={gas === "all" ? t("cylinderAllGases") : gasLabel(gas)}
          />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("cylinderMovementControls")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Button
                variant="outline"
                disabled={busy || total === 0 || full === 0}
                onClick={() => beginMovement("issue")}
              >
                <ArrowDownToLine data-icon="inline-start" />
                {t("cylinderIssueOne")}
              </Button>
              <Button
                variant="outline"
                disabled={
                  busy ||
                  cylinders.every(
                    (item) => !["empty", "awaiting_refill", "at_supplier"].includes(item.status),
                  )
                }
                onClick={() =>
                  beginMovement(
                    "receive",
                    cylinders.find((item) =>
                      ["empty", "awaiting_refill", "at_supplier"].includes(item.status),
                    ),
                  )
                }
              >
                <ArrowUpFromLine data-icon="inline-start" />
                {t("cylinderReceiveOne")}
              </Button>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                {(
                  [
                    "full",
                    "in_use",
                    "empty",
                    "awaiting_refill",
                    "at_supplier",
                    "out_of_service",
                  ] as Cylinder["status"][]
                ).map((status) => (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={statusParam === status}
                    className="flex items-center justify-between rounded border px-3 py-2 text-start"
                    onClick={() => {
                      setStatusParam(statusParam === status ? "all" : status);
                      setPageParam("1");
                    }}
                  >
                    <span>{t(statusKeys[status])}</span>
                    <bdi>
                      {status === "full"
                        ? (selectedStats?.full ?? 0)
                        : status === "in_use"
                          ? (selectedStats?.inUse ?? 0)
                          : status === "empty"
                            ? (selectedStats?.empty ?? 0)
                            : status === "awaiting_refill"
                              ? (selectedStats?.awaitingRefill ?? 0)
                              : status === "at_supplier"
                                ? (selectedStats?.atSupplier ?? 0)
                                : (selectedStats?.outOfService ?? 0)}
                    </bdi>
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {lastEvent
                  ? `${t(lastEvent.type === "issued" ? "cylinderEventIssued" : lastEvent.type === "returned_empty" ? "cylinderEventReturned" : lastEvent.type === "sent_supplier" ? "cylinderEventRefill" : lastEvent.type === "received_full" ? "cylinderEventReceived" : lastEvent.type === "out_of_service" ? "cylinderEventOutOfService" : "cylinderEventReversal")} · ${lastEvent.cylinderId} · ${lastEvent.to}`
                  : t("cylinderNoEvents")}
              </p>
            </CardContent>
          </Card>
        </section>

        {moveError && (
          <ErrorState
            title={t("apiFailed")}
            description={apiMessage(moveError, t)}
            onRetry={refreshModule}
          />
        )}
        {notice && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-md border bg-card px-4 py-3 text-sm"
          >
            <span>{notice}</span>
            {lastEvent && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void runAction(() => undoMutation.mutateAsync(lastEvent.id))}
              >
                <RotateCcw data-icon="inline-start" />
                {t("cylinderUndo")}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setNotice("")}>
              {t("cylinderCancel")}
            </Button>
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">{t("cylinderRecentMovements")}</CardTitle>
            <div className="text-sm text-muted-foreground">{events.length}</div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-sm">
                <thead className="text-start text-muted-foreground">
                  <tr>
                    <th className="pb-2 text-start">{t("cylinderTime")}</th>
                    <th className="pb-2 text-start">{t("cylinderRegister")}</th>
                    <th className="pb-2 text-start">{t("statuses")}</th>
                    <th className="pb-2 text-start">{t("cylinderFromTo")}</th>
                    <th className="pb-2 text-start">{t("cylinderBy")}</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((event) => (
                    <tr key={event.id} className="border-t">
                      <td className="py-3 text-muted-foreground">
                        {new Date(event.date).toLocaleString(language)}
                      </td>
                      <td className="py-3 font-mono">{event.cylinderId}</td>
                      <td className="py-3">
                        {t(
                          event.type === "issued"
                            ? "cylinderEventIssued"
                            : event.type === "returned_empty"
                              ? "cylinderEventReturned"
                              : event.type === "sent_supplier"
                                ? "cylinderEventRefill"
                                : event.type === "received_full"
                                  ? "cylinderEventReceived"
                                  : event.type === "out_of_service"
                                    ? "cylinderEventOutOfService"
                                    : "cylinderEventReversal",
                        )}
                      </td>
                      <td className="py-3">
                        {event.from} → {event.to}
                      </td>
                      <td className="py-3">{event.actor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {events.length === 0 && <EmptyState title={t("cylinderNoEvents")} />}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">
              {t("cylinderRegister")}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                ({listQuery.data?.meta?.total ?? visible.length})
              </span>
            </CardTitle>
            <div className="relative w-full sm:w-80">
              <Search
                aria-hidden="true"
                className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                size={17}
              />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPageParam("1");
                }}
                placeholder={t("cylinderSearch")}
                aria-label={t("cylinderSearch")}
                className="ps-9"
              />
            </div>
          </CardHeader>
          <CardContent>
            {visible.length === 0 ? (
              <EmptyState title={t("cylinderNoItems")} />
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {visible.map((item) => (
                  <article key={item.id} className="rounded-md border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-mono font-semibold">{item.cylinderId}</h2>
                        <p className="text-sm text-muted-foreground">
                          {gasLabel(item.gasType)} · {item.size} L
                        </p>
                      </div>
                      <Badge variant={statusTone[item.status]}>
                        {item.status === "in_use" ? (
                          <Truck data-icon="inline-start" />
                        ) : item.status === "full" ? (
                          <Check data-icon="inline-start" />
                        ) : (
                          <ShieldAlert data-icon="inline-start" />
                        )}
                        {t(statusKeys[item.status])}
                      </Badge>
                    </div>
                    <dl className="mt-4 flex flex-col gap-1 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-muted-foreground">{t("cylinderLocation")}</dt>
                        <dd className="text-end">{item.location}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-muted-foreground">{t("cylinderTestDue")}</dt>
                        <dd className={item.testDue <= today ? "font-medium text-destructive" : ""}>
                          {item.testDue}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {item.status === "full" && item.testDue > today && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => beginMovement("issue", item)}
                        >
                          {t("cylinderIssueOne")}
                        </Button>
                      )}
                      {item.status === "in_use" && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runAction(() =>
                              returnMutation.mutateAsync({ cylinderId: item.cylinderId }),
                            )
                          }
                        >
                          {t("cylinderReturnEmpty")}
                        </Button>
                      )}
                      {["empty", "awaiting_refill"].includes(item.status) && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runAction(() =>
                              refillMutation.mutateAsync({ cylinderId: item.cylinderId }),
                            )
                          }
                        >
                          {t("cylinderSendRefill")}
                        </Button>
                      )}
                      {item.status !== "out_of_service" && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runAction(() =>
                              outOfServiceMutation.mutateAsync({ cylinderId: item.cylinderId }),
                            )
                          }
                        >
                          {t("cylinderMarkOutOfService")}
                        </Button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
            <div className="mt-5 flex items-center justify-between">
              <Button
                variant="outline"
                disabled={page <= 1 || listQuery.isFetching}
                onClick={() => setPageParam(String(page - 1))}
              >
                {t("previous")}
              </Button>
              <span className="text-sm text-muted-foreground">
                {page} / {listQuery.data?.meta?.lastPage ?? 1}
              </span>
              <Button
                variant="outline"
                disabled={page >= (listQuery.data?.meta?.lastPage ?? 1) || listQuery.isFetching}
                onClick={() => setPageParam(String(page + 1))}
              >
                {t("next")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
      {dialog && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-foreground/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="movement-title"
        >
          <div className="w-full max-w-md rounded-md border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 id="movement-title" className="text-lg font-semibold">
                {dialog === "issue" ? t("cylinderIssueTitle") : t("cylinderReceiveTitle")}
              </h2>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setDialog(null)}
                aria-label={t("cylinderCancel")}
              >
                ×
              </Button>
            </div>
            <label className="mt-5 flex flex-col gap-2 text-sm">
              {t("cylinderRegister")}
              <select
                value={selectedId}
                onChange={(event) => setSelectedId(event.target.value)}
                className="h-10 rounded-md border bg-background px-3"
              >
                <option value="">{t("cylinderAllGases")}</option>
                {cylinders
                  .filter((item) =>
                    dialog === "issue"
                      ? item.status === "full" && item.testDue > today
                      : ["empty", "awaiting_refill", "at_supplier"].includes(item.status),
                  )
                  .map((item) => (
                    <option key={item.id} value={item.cylinderId}>
                      {item.cylinderId} · {t(statusKeys[item.status])}
                    </option>
                  ))}
              </select>
            </label>
            {dialog === "issue" && (
              <label className="mt-4 flex flex-col gap-2 text-sm">
                {t("cylinderDestination")}
                <select
                  value={destination}
                  onChange={(event) => setDestination(event.target.value)}
                  className="h-10 rounded-md border bg-background px-3"
                >
                  <option>{t("cylinderDestinationICU")}</option>
                  <option>{t("cylinderDestinationEmergency")}</option>
                  <option>{t("cylinderDestinationOR")}</option>
                  <option>{t("cylinderDestinationAmbulance")}</option>
                </select>
              </label>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDialog(null)}>
                {t("cylinderCancel")}
              </Button>
              <Button
                disabled={busy || (dialog === "receive" && !selectedId)}
                onClick={() => void confirmMovement()}
              >
                {busy ? t("pending") : t("cylinderConfirm")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
