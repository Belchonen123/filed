import { redirect } from "next/navigation";

export default async function LegacyIntakeRedirect({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = await params;
  redirect(`/app/cases/${caseId}/workshop`);
}
