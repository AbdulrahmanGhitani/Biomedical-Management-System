"use client";

import { AlertTriangle, Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type GaugeSize = "sm" | "md" | "lg";

type GasCylinderGaugeProps = {
  full: number;
  total: number;
  gas: string;
  minimum?: number;
  size?: GaugeSize;
  compact?: boolean;
};

const dimensions: Record<GaugeSize, { svg: string; view: string; scale: number }> = {
  sm: { svg: "h-[88px] w-10", view: "0 0 100 220", scale: 0.72 },
  md: { svg: "h-48 w-28", view: "0 0 100 220", scale: 0.95 },
  lg: { svg: "h-64 w-40", view: "0 0 180 300", scale: 1 },
};

export function GasCylinderGauge({
  full,
  total,
  gas,
  minimum = 4,
  size = "lg",
  compact = false,
}: GasCylinderGaugeProps) {
  const percentage = total ? Math.round((full / total) * 100) : 0;
  const status = full === 0 ? "out" : full <= minimum ? "minimum" : "above";
  const fill =
    status === "out" ? "var(--danger)" : status === "minimum" ? "var(--warning)" : "var(--success)";
  const labels = { above: "Above minimum", minimum: "At minimum level", out: "Out of stock" };
  const Icon = status === "above" ? Check : status === "minimum" ? AlertTriangle : X;
  const geometry = dimensions[size];
  const tankTop = size === "lg" ? 80 : 52;
  const tankBottom = size === "lg" ? 253 : 202;
  const tankHeight = tankBottom - tankTop;
  const markerY = tankBottom - Math.min(minimum / Math.max(total, 1), 1) * tankHeight;
  const fillY = tankBottom - (percentage / 100) * tankHeight;
  const gauge = (
    <svg viewBox={geometry.view} className={geometry.svg} aria-hidden="true" focusable="false">
      <path
        d={
          size === "lg"
            ? "M61 35V22c0-8 6-14 14-14h30c8 0 14 6 14 14v13c18 8 28 25 28 44v174c0 18-14 32-32 32H65c-18 0-32-14-32-32V79c0-19 10-36 28-44Z"
            : "M34 30V18c0-6 5-11 11-11h10c6 0 11 5 11 11v12c10 5 16 14 16 27v132c0 10-8 18-18 18H36c-10 0-18-8-18-18V57c0-13 6-22 16-27Z"
        }
        fill="var(--surface-muted)"
        stroke="var(--border-strong)"
        strokeWidth="3"
      />
      <path
        d={size === "lg" ? "M54 49h72M68 8h44v18H68z" : "M27 40h46M40 7h20v15H40z"}
        fill="var(--surface)"
        stroke="var(--border-strong)"
        strokeWidth="3"
      />
      <clipPath id={`cylinder-tank-${size}-${gas.replace(/\W/g, "")}`}>
        <rect
          x={size === "lg" ? 36 : 18}
          y={tankTop}
          width={size === "lg" ? 108 : 64}
          height={tankHeight}
          rx={size === "lg" ? 20 : 14}
        />
      </clipPath>
      <rect
        x={size === "lg" ? 36 : 18}
        y={fillY}
        width={size === "lg" ? 108 : 64}
        height={tankBottom - fillY}
        fill={fill}
        clipPath={`url(#cylinder-tank-${size}-${gas.replace(/\W/g, "")})`}
        style={{ transition: "y 150ms ease, height 150ms ease" }}
      />
      <line
        x1={size === "lg" ? 42 : 23}
        x2={size === "lg" ? 138 : 77}
        y1={markerY}
        y2={markerY}
        stroke="var(--text-muted)"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
      {size !== "sm" && (
        <text x={size === "lg" ? 54 : 31} y={markerY - 5} fill="var(--text-muted)" fontSize="12">
          min {minimum}
        </text>
      )}
    </svg>
  );
  if (compact || size === "sm")
    return (
      <div
        className="flex shrink-0 items-center"
        role="img"
        aria-live="polite"
        aria-label={`${full} of ${total} ${gas} cylinders full, ${labels[status].toLowerCase()}`}
      >
        {gauge}
      </div>
    );
  return (
    <div
      className="flex min-h-[280px] flex-col items-center justify-center gap-5 rounded-md border bg-card p-6 md:flex-row md:justify-start md:gap-10"
      role="img"
      aria-live="polite"
      aria-label={`${full} of ${total} ${gas} cylinders full, ${labels[status].toLowerCase()}`}
    >
      {gauge}
      <div className="min-w-0">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: fill }} />
          {gas}
        </div>
        <div className="mt-2 text-5xl font-semibold tabular-nums">
          <bdi dir="ltr">
            {full} / {total}
          </bdi>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          full cylinders of {gas} (total in service)
        </p>
        <div className="mt-4">
          <Badge
            variant={
              status === "out" ? "destructive" : status === "minimum" ? "outline" : "default"
            }
          >
            <Icon data-icon="inline-start" />
            {labels[status]}
          </Badge>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Fill level <bdi dir="ltr">{percentage}%</bdi> · minimum stock {minimum}
        </p>
      </div>
    </div>
  );
}
