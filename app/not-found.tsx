import { ErrorStatus } from "@/components/error-status";

export default function NotFound() {
  return <ErrorStatus status={404} />;
}
