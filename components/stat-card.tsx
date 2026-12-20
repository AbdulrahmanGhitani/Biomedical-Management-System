import type { StatCardProps } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";

const toneClasses = {
  blue: "text-primary",
  green: "text-emerald-600",
  amber: "text-amber-600",
  red: "text-destructive",
  gray: "text-muted-foreground",
};
export function StatCard({ label, value, detail, tone = "blue", icon }: StatCardProps) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-4 !pt-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className={`mt-2 text-2xl font-semibold tracking-tight ${toneClasses[tone]}`}>
            {value}
          </p>
          {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
        </div>
        {icon && <div className={`rounded-lg bg-muted p-2 ${toneClasses[tone]}`}>{icon}</div>}
      </CardContent>
    </Card>
  );
}
