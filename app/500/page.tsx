import { ErrorStatus } from "@/components/error-status";

export default function ServerErrorRoutePage() {
  return <ErrorStatus status={500} />;
}
