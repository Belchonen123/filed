"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useQuery } from "convex/react";
import { use, useState } from "react";
import {
  ArrowRight,
  ClipboardCheck,
  FileText,
  FolderOpen,
  MessageSquareText,
  Scale,
} from "lucide-react";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { formatCurrency } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Stepper } from "@/components/stepper";
import { STATUS_META, CaseStatus } from "@/components/case-status";
import { WorkflowGuide } from "@/components/workflow-guide";
import {
  Button,
  EmptyState,
  Notice,
  PageHeader,
  PrimaryLink,
  SectionTitle,
  Surface,
  TextArea,
} from "@/components/ui/app-primitives";

const STAGE_NEXT: Record<string, { href: (id: string) => string; label: string }> = {
  intake: { href: (id) => `/app/cases/${id}/workshop`, label: "Continue intake" },
  triaged: { href: (id) => `/app/cases/${id}/demand`, label: "Draft demand letter" },
  demand_sent: { href: (id) => `/app/cases/${id}/file`, label: "Escalate to filing" },
  filing_drafted: { href: (id) => `/app/cases/${id}/file`, label: "File with court" },
  filed: { href: (id) => `/app/cases/${id}/service`, label: "Arrange service" },
  served: { href: (id) => `/app/cases/${id}/docket`, label: "Track docket" },
  hearing_set: { href: (id) => `/app/cases/${id}/prep`, label: "Rehearse for hearing" },
  judgment: { href: (id) => `/app/cases/${id}/outcome`, label: "Collect on judgment" },
};

export default function CaseDetail({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = use(params);
  const id = caseId as Id<"cases">;
  const c = useQuery(api.cases.get, { caseId: id });
  const docs = useQuery(api.documents.listByCase, { caseId: id });

  if (c === undefined) return <div className="text-sm text-muted-foreground">Loading...</div>;
  if (c === null) {
    return (
      <EmptyState
        icon={<FolderOpen className="h-5 w-5" />}
        title="Case not found"
        description="This case may have been deleted or you may not have access to it."
        action={<PrimaryLink href="/app">Back to cases</PrimaryLink>}
      />
    );
  }

  const next = STAGE_NEXT[c.status];
  const meta = STATUS_META[c.status as CaseStatus];
  const activeGuideStep =
    c.status === "intake"
      ? "facts"
      : c.status === "triaged"
        ? "demand"
        : c.status === "demand_sent" || c.status === "demand_responded"
          ? "file"
          : c.status === "filing_drafted"
            ? "file"
            : c.status === "filed" || c.status === "served" || c.status === "hearing_set"
              ? "serve"
              : "documents";

  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/app"
        backLabel="Cases"
        eyebrow={
          <span className="inline-flex items-center gap-2">
            <Badge tone={meta?.tone ?? "neutral"}>{meta?.label ?? c.status}</Badge>
            <span className="capitalize">{c.claimType.replace("_", " ")}</span>
          </span>
        }
        title={c.title}
        description={
          c.fileNumber
            ? `Court file number ${c.fileNumber}`
            : "Use this dashboard to review status, documents, damages, and the next step."
        }
        action={
          next && (
            <PrimaryLink href={next.href(id)}>
              {next.label} <ArrowRight className="h-4 w-4" />
            </PrimaryLink>
          )
        }
      />

      <Surface>
        <Stepper status={c.status as CaseStatus} />
      </Surface>

      <WorkflowGuide active={activeGuideStep} compact caseId={id} />

      <div className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
        <div className="space-y-4">
          {c.damages && (
            <Surface>
              <SectionTitle description="Estimated recovery from the current case facts.">
                Damages
              </SectionTitle>
              <div className="mt-4 text-3xl font-semibold tracking-tight">
                {formatCurrency(c.damages.totalCents)}
              </div>
              <ul className="mt-4 divide-y text-sm">
                {c.damages.breakdown.map((b: any, i: number) => (
                  <li key={`${b.label}-${i}`} className="flex justify-between gap-4 py-2">
                    <span>
                      {b.label}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {b.basis}
                      </span>
                    </span>
                    <span className="font-medium">{formatCurrency(b.amountCents)}</span>
                  </li>
                ))}
              </ul>
            </Surface>
          )}

          {c.causesOfAction && c.causesOfAction.length > 0 && (
            <Surface>
              <SectionTitle description="Claims Filed identified from your facts. You can adjust these in review.">
                Causes of action
              </SectionTitle>
              <ul className="mt-4 grid gap-2">
                {c.causesOfAction.map((coa: any) => (
                  <li key={coa.key} className="rounded-md border bg-background p-3">
                    <div className="flex items-center gap-2 font-medium">
                      <Scale className="h-4 w-4 text-primary" />
                      {coa.label}
                      {coa.selected && (
                        <span className="rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success">
                          selected
                        </span>
                      )}
                    </div>
                    {coa.statute && (
                      <div className="mt-1 text-xs text-muted-foreground">
                        {coa.statute}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </Surface>
          )}

          {(c.status === "demand_sent" || c.status === "demand_responded") && (
            <ResponseClassifier caseId={id} />
          )}
        </div>

        <div className="space-y-4">
          <Surface>
            <SectionTitle description="Generated PDFs, exhibits, and status updates attached to this case.">
              Documents
            </SectionTitle>
            {!docs || docs.length === 0 ? (
              <div className="mt-4 rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                None yet. Documents appear after intake and drafting steps.
              </div>
            ) : (
              <ul className="mt-4 divide-y rounded-md border">
                {docs.map((d) => (
                  <li key={d._id} className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-medium capitalize">
                        <FileText className="h-4 w-4 text-primary" />
                        {d.kind.replace("_", " ")}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {d.status}
                      </div>
                    </div>
                    {d.pdfUrl && (
                      <a
                        href={d.pdfUrl}
                        target="_blank"
                        className="shrink-0 text-sm font-medium text-primary hover:underline"
                      >
                        Open
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Surface>

          <Surface tone="primary">
            <div className="flex gap-3">
              <ClipboardCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <div className="font-semibold">You approve before action</div>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  Filed can draft and organize the workflow, but you review,
                  attest, and sign before anything is used.
                </p>
              </div>
            </div>
          </Surface>
        </div>
      </div>
    </div>
  );
}

function ResponseClassifier({ caseId }: { caseId: Id<"cases"> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);

  async function submit() {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/response/classify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId, text }),
      });
      setResult(await r.json());
    } finally {
      setBusy(false);
    }
  }

  return (
    <Surface>
      <SectionTitle description="Paste an email, letter, or summary. Filed will classify the response and suggest a next step.">
        Defendant response
      </SectionTitle>
      <div className="mt-4 space-y-3">
        <TextArea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="They emailed me back saying..."
        />
        <Button onClick={submit} disabled={busy || !text.trim()} loading={busy}>
          <MessageSquareText className="h-4 w-4" />
          Analyze response
        </Button>
        {result && (
          <Notice tone="primary" icon={<MessageSquareText className="h-4 w-4" />}>
            <div className="space-y-1">
              <div className="font-semibold capitalize text-foreground">
                {String(result.classification).replace(/_/g, " ")}
                {result.settlementAmountCents != null && (
                  <span>
                    {" "}
                    - offer ${(result.settlementAmountCents / 100).toFixed(2)}
                  </span>
                )}
              </div>
              <div>{result.summary}</div>
              {result.recommendedNextStep && (
                <div className="text-muted-foreground">
                  Next: {result.recommendedNextStep}
                </div>
              )}
            </div>
          </Notice>
        )}
      </div>
    </Surface>
  );
}
