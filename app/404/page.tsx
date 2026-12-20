import { ErrorStatus } from "@/components/error-status";

export default function NotFoundRoutePage() {
  return <ErrorStatus status={404} />;
}
