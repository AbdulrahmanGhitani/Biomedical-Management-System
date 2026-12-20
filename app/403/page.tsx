import { ErrorStatus } from "@/components/error-status";

export default function ForbiddenPage() {
  return <ErrorStatus status={403} />;
}
