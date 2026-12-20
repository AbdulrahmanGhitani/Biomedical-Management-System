import type { HTMLAttributes } from "react";
function part(classes: string) {
  return function Part({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
    return <div className={`${classes} ${className}`} {...props} />;
  };
}
export const Card = part("rounded-md border bg-card text-card-foreground");
export const CardHeader = part("flex flex-col gap-1.5 p-4");
export const CardTitle = part("text-base font-semibold leading-tight");
export const CardDescription = part("text-sm text-muted-foreground");
export const CardContent = part("p-4 pt-0");
