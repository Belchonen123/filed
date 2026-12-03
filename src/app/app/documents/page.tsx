"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  Eye,
  FilePlus2,
  FileText,
  PackageOpen,
  Scale,
  Upload,
} from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import { formatDate } from "@/lib/utils";
import {
  Button,
  EmptyState,
  LoadingRows,
  Notice,
  PageHeader,
  PrimaryLink,
  SectionTitle,
  Surface,
} from "@/components/ui/app-primitives";
import { WorkflowGuide } from "@/components/workflow-guide";

const KIND_LABEL: Record<string, string> = {
  demand_letter: "Demand letter",
  dc84: "DC-84 statement of claim",
  civil_cover: "Civil cover sheet",
  summons: "Summons",
  service_affidavit: "Affidavit of service",
  exhibit: "Exhibit",
  judgment_motion: "Judgment motion",
};

export default function DocsPage() {
  const docs = useQuery(api.documentsAll.listMine);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Documents"
        title="Document review center"
        description="Generate, review, download, and export legal packets before anything is signed, served, or filed."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => alert("Choose a case first, then generate from the case workflow.")}>
              <FilePlus2 className="h-4 w-4" />
              Generate document
            </Button>
            <Button variant="secondary" onClick={() => alert("Use a case Evidence panel to upload files.")}>
              <Upload className="h-4 w-4" />
              Upload
            </Button>
          </div>
        }
      />

      <Notice tone="primary" icon={<FileText className="h-4 w-4" />}>
        This page shows the latest version of each generated document for a
        case, plus individual evidence uploads. Older re-drafts are hidden from
        this view to keep review clean.
      </Notice>

      <WorkflowGuide active="documents" compact />

      <Surface>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <SectionTitle description="Filed can draft the packet locally. Actual court submission requires a real filing channel, court portal confirmation, or paper filing instructions.">
              Court filings
            </SectionTitle>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <FilingStep
                title="1. Draft packet"
                body="Generate the DC-84 and civil cover sheet from a case after the demand window expires."
              />
              <FilingStep
                title="2. Review and sign"
                body="Read the packet, verify defendant address, amount, venue, and statement of claim before relying on it."
              />
              <FilingStep
                title="3. Submit for real"
                body="Use court paper filing or a production MiFILE integration. Local MiFILE receipts are demo-only."
              />
            </div>
          </div>
          <PrimaryLink href="/app">
            Open a case
            <ArrowRight className="h-4 w-4" />
          </PrimaryLink>
          <a
            href="https://mifile.courts.michigan.gov/"
            target="_blank"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border bg-card px-4 text-sm font-medium transition hover:bg-accent focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
          >
            Open MiFILE
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
        <Notice tone="warning" icon={<AlertTriangle className="h-4 w-4" />} className="mt-4">
          A case is not actually filed until the court or official filing portal
          accepts it and gives a real case number. Local development may show
          generated PDFs or stub receipts, but those do not open a court case.
          Use the PDF downloads below, then submit through MiFILE or the court&apos;s
          accepted paper-filing process.
        </Notice>
      </Surface>

      {docs === undefined ? (
        <LoadingRows rows={4} />
      ) : docs.length === 0 ? (
        <EmptyState
          icon={<PackageOpen className="h-5 w-5" />}
          title="No documents yet"
          description="Start or continue a case intake. Demand letters, court forms, exhibits, service packets, and judgment packets appear here once generated."
          action={
            <Link
              href="/app/cases/new"
              className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Start a case
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3">
          {docs.map((doc) => (
            <Surface key={doc._id} className="p-0">
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    <h2 className="font-semibold">
                      {KIND_LABEL[doc.kind] ?? doc.kind}
                    </h2>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                      {doc.reviewStatus ?? doc.status}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>{doc.caseTitle}</span>
                    <span>{formatDate(doc.generatedAt)}</span>
                    <span>{doc.status}</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/app/cases/${doc.caseId}/review`}
                    className="inline-flex h-9 items-center gap-2 rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent"
                  >
                    <Eye className="h-4 w-4" />
                    Preview
                  </Link>
                  {doc.downloadUrl ? (
                    <a
                      href={doc.downloadUrl}
                      target="_blank"
                      className="inline-flex h-9 items-center gap-2 rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent"
                    >
                      <Download className="h-4 w-4" />
                      Download PDF
                    </a>
                  ) : (
                    <Button variant="secondary" disabled className="h-9 px-3">
                      <Download className="h-4 w-4" />
                      PDF pending
                    </Button>
                  )}
                  <Link
                    href={`/app/cases/${doc.caseId}`}
                    className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent"
                  >
                    Open case
                  </Link>
                </div>
              </div>
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}

function FilingStep({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-md border bg-background p-3">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Scale className="h-4 w-4 text-primary" />
        {title}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
