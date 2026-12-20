import type { ReactNode } from "react";
export function Badge({
  children,
  variant = "default",
}: {
  children: ReactNode;
  variant?: "default" | "secondary" | "destructive" | "outline";
}) {
  const styles = {
    default: "bg-primary-subtle text-primary",
    secondary: "bg-muted text-muted-foreground",
    destructive: "bg-destructive/15 text-destructive",
    outline: "border border-border bg-transparent text-foreground",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ${styles[variant]}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}
