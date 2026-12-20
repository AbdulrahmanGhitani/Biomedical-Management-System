import { ErrorStatus } from "@/components/error-status";

export default function UnauthorizedPage() {
  return <ErrorStatus status={401} />;
}
