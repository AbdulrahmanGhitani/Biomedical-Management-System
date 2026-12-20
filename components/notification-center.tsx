"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, Check, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/api-states";
import { createTranslator } from "@/lib/i18n";
import { useAppLanguage } from "@/lib/api/hooks";
import { notificationsApi, type AppNotification } from "@/lib/api/modules";
import { ApiError } from "@/lib/api/contracts";
import { useFeatureMutation, useFeatureQuery } from "@/lib/api/query-hooks";
import { apiQueryKeys } from "@/lib/api/query-keys";

const notificationCountQueryKey = ["notifications", "unread-count"] as const;
const notificationPaths: Record<AppNotification["source"], string> = {
  contract_expiry: "/contracts",
  cylinder_test_due: "/cylinders",
  low_stock: "/inventory",
  calibration_due: "/maintenance",
};
const notificationTextKeys: Record<
  AppNotification["source"],
  | "notificationContractExpiry"
  | "notificationCylinderTestDue"
  | "notificationLowStock"
  | "notificationMaintenanceDue"
> = {
  contract_expiry: "notificationContractExpiry",
  cylinder_test_due: "notificationCylinderTestDue",
  low_stock: "notificationLowStock",
  calibration_due: "notificationMaintenanceDue",
};

export function NotificationCenter() {
  const { language } = useAppLanguage();
  const t = createTranslator(language);
  const [open, setOpen] = useState(false);
  const notificationsQuery = useFeatureQuery(
    apiQueryKeys.notifications.list({ page: 1, perPage: 25 }),
    async () => (await notificationsApi.list({ page: 1, perPage: 25 })).data,
    open,
  );
  const countQuery = useFeatureQuery(
    notificationCountQueryKey,
    async () => (await notificationsApi.unreadCount()).data.count,
    true,
  );
  const markRead = useFeatureMutation<string, unknown>("notifications", (id) =>
    notificationsApi.markRead(id),
  );
  const markAllRead = useFeatureMutation<void, unknown>("notifications", () =>
    notificationsApi.markAllRead(),
  );
  const unreadCount =
    countQuery.data ?? notificationsQuery.data?.filter((item) => !item.readAt).length ?? 0;

  return (
    <div className="relative">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={t("notifications")}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 ? (
          <span
            className="absolute -end-1 -top-1 flex min-w-5 justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-5 text-primary-foreground tabular-nums"
            aria-label={`${unreadCount} ${t("unreadNotifications")}`}
          >
            {unreadCount}
          </span>
        ) : null}
      </Button>
      {open ? (
        <section
          aria-label={t("notifications")}
          className="absolute end-0 top-full z-50 mt-2 flex max-h-[min(32rem,calc(100dvh-6rem))] w-[min(22rem,calc(100vw-2rem))] flex-col gap-3 overflow-hidden rounded-lg border border-border bg-card p-3 text-card-foreground shadow-lg"
        >
          <header className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">{t("notifications")}</h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!unreadCount || markAllRead.isPending}
              onClick={() => markAllRead.mutate()}
            >
              <CheckCheck data-icon="inline-start" />
              {t("markAllRead")}
            </Button>
          </header>
          {notificationsQuery.isLoading ? (
            <p role="status" className="py-6 text-center text-sm text-muted-foreground">
              {t("notificationsLoading")}
            </p>
          ) : null}
          {!notificationsQuery.isLoading && notificationsQuery.error ? (
            <ErrorState
              title={t("notificationsLoadError")}
              description={t("apiFailed")}
              requestId={
                notificationsQuery.error instanceof ApiError
                  ? notificationsQuery.error.requestId
                  : undefined
              }
              onRetry={() => void notificationsQuery.refetch()}
            />
          ) : null}
          {!notificationsQuery.isLoading &&
          !notificationsQuery.error &&
          !notificationsQuery.data?.length ? (
            <EmptyState title={t("notificationsEmpty")} />
          ) : null}
          {notificationsQuery.data?.length ? (
            <ul className="flex flex-col gap-2 overflow-y-auto">
              {notificationsQuery.data.map((item) => (
                <li
                  key={item.id}
                  className={`rounded-md border p-3 ${item.readAt ? "bg-background" : "bg-muted/60"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={notificationPaths[item.source]}
                      onClick={() => setOpen(false)}
                      className="text-sm font-medium leading-relaxed hover:underline"
                    >
                      {t(notificationTextKeys[item.source])}
                    </Link>
                    {!item.readAt ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("markRead")}
                        disabled={markRead.isPending}
                        onClick={() => markRead.mutate(item.id)}
                      >
                        <Check aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                  <time
                    className="mt-1 block text-xs text-muted-foreground"
                    dateTime={item.createdAt}
                  >
                    {new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(item.createdAt))}
                  </time>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
