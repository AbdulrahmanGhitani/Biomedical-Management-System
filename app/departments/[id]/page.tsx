import { DepartmentWorkspace } from "@/components/department-workspace";

export default async function DepartmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DepartmentWorkspace id={id} />;
}
