"use client";

import { use } from "react";
import Link from "next/link";

export default function ArchivePage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = use(params);
  return (
    <div className="max-w-xl space-y-4">
      <Link href={`/app/cases/${caseId}`} className="text-xs text-muted-foreground hover:underline">
        ← Back
      </Link>
      <h1 className="text-2xl font-semibold">Case archive</h1>
      <p className="text-sm text-muted-foreground">
        One PDF containing the cover page, every document, and the full filing history. Keep a copy for your records.
      </p>
      <a
        href={`/api/archive?caseId=${caseId}`}
        className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
      >
        Download archive PDF
      </a>
    </div>
  );
}
