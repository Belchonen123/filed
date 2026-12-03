"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useQuery } from "convex/react";
import { use, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, FileText, RefreshCw } from "lucide-react";
import { api } from "../../../../../../convex/_generated/api";
import { Id } from "../../../../../../convex/_generated/dataModel";
import { formatCurrency } from "@/lib/utils";
import {
  Button,
  Notice,
  PageHeader,
  Surface,
} from "@/components/ui/app-primitives";

export default function FilePage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = use(params);
  const id = caseId as Id<"cases">;
  const c = useQuery(api.cases.get, { caseId: id });
  const docs = useQuery(api.documents.listByCase, { caseId: id });
  const [drafting, setDrafting] = useState(false);
  const [filing, setFiling] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const [error, setError] = useState<string>("");
  const [attestFiling, setAttestFiling] = useState(false);

  const dc84 = docs?.find((d) => d.kind === "dc84");
  const cover = docs?.find((d) => d.kind === "civil_cover");
  const dc84Url = useQuery(
    api.documents.getUrl,
    dc84?.pdfStorageId ? { storageId: dc84.pdfStorageId } : "skip",
  );
  const coverUrl = useQuery(
    api.documents.getUrl,
    cover?.pdfStorageId ? { storageId: cover.pdfStorageId } : "skip",
  );
  const packetReady = Boolean(dc84?.pdfStorageId && cover?.pdfStorageId);

  async function draftComplaint() {
    setError("");
    setDrafting(true);
    try {
      const r = await fetch("/api/draft/complaint", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: id }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(
          /overload/i.test(data.error ?? "")
            ? "Claude is overloaded right now. Try again in a few seconds."
            : `Draft failed (${data.error ?? r.status}). Try again.`,
        );
      }
    } catch (e: any) {
      setError(`Network: ${e?.message ?? e}`);
    } finally {
      setDrafting(false);
    }
  }

  async function fileWithCourt() {
    setFiling(true);
    try {
      const r = await fetch("/api/file", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: id }),
      });
      setReceipt(await r.json());
    } finally {
      setFiling(false);
    }
  }

  if (!c) return <div className="text-sm text-muted-foreground">Loading...</div>;

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        backHref={`/app/cases/${id}`}
        backLabel={c.title}
        eyebrow="Court filing"
        title="File with the court"
        description={`${c.jurisdiction?.court ?? "Court"} - ${
          c.jurisdiction?.county ?? "selected"
        } County. Amount claimed: ${
          c.damages ? formatCurrency(c.damages.totalCents) : "not calculated yet"
        }.`}
      />

      {!dc84 && (
        <Surface className="space-y-3">
          <div className="font-semibold">Draft the filing packet</div>
          <p className="text-sm text-muted-foreground">
            Filed will generate the DC-84 Statement of Claim and civil cover
            sheet for review.
          </p>
          <Button onClick={draftComplaint} disabled={drafting} loading={drafting}>
            Draft DC-84 and civil cover
          </Button>
          {drafting && (
            <div className="text-xs text-muted-foreground">
              Drafting the Statement of Claim and generating both PDFs...
            </div>
          )}
        </Surface>
      )}

      {error && (
        <Notice tone="danger">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <Button
              onClick={draftComplaint}
              disabled={drafting}
              className="h-8 px-3 text-xs"
            >
              Retry
            </Button>
          </div>
        </Notice>
      )}

      {dc84 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold">Review your filing packet</div>
            <Button
              variant="secondary"
              onClick={draftComplaint}
              disabled={drafting}
              loading={drafting}
              className="h-9 px-3 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Re-draft
            </Button>
          </div>
          <PacketReadiness dc84={dc84} cover={cover} dc84Url={dc84Url} coverUrl={coverUrl} />
          <PdfPreview title="DC-84 Statement of Claim" doc={dc84} url={dc84Url ?? null} />
          <PdfPreview title="Civil cover sheet" doc={cover} url={coverUrl ?? null} />
        </div>
      )}

      {dc84 && !receipt && c.status !== "filed" && (
        <Surface className="space-y-3">
          <div className="text-sm font-semibold">Sign and file</div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Review both PDFs above. By checking the box you certify everything
            is true to your knowledge, the same standard as signing in front of
            the clerk.
          </p>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={attestFiling}
              onChange={(e) => setAttestFiling(e.target.checked)}
              className="mt-1"
            />
            <span>
              I have read both PDFs. Every factual statement is true to my
              knowledge. I am the plaintiff and I am self-represented.
            </span>
          </label>
          <Button
            onClick={fileWithCourt}
            disabled={filing || !attestFiling || !packetReady}
            loading={filing}
          >
            Sign and file with court
          </Button>
        </Surface>
      )}

      {receipt?.stub && (
        <Notice tone="warning">
          <div className="space-y-2 text-sm">
            <div className="font-semibold text-foreground">
              Demo submission only - not filed with a court
            </div>
            <div>
              Local development generated a stub MiFILE receipt so the workflow
              can be tested. No real Tyler MiFILE envelope was submitted, no
              filing fee was paid, and no court case was opened.
            </div>
            <div>Stub envelope: {receipt.envelopeId}</div>
            <div>Fake case number: {receipt.caseNumber}</div>
            {receipt.warning && <div>{receipt.warning}</div>}
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={dc84Url ?? "#"}
                target="_blank"
                className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent"
              >
                Download DC-84
              </a>
              <a
                href={coverUrl ?? "#"}
                target="_blank"
                className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent"
              >
                Download cover sheet
              </a>
            </div>
          </div>
        </Notice>
      )}

      {!receipt && c.fileNumber && (
        <Notice tone="warning">
          <div className="space-y-2 text-sm">
            <div className="font-semibold text-foreground">
              Local filing record - verify before treating as filed
            </div>
            <div>
              This local database has case number {c.fileNumber}, but the
              current MiFILE adapter is a development stub unless real Tyler EFM
              credentials are configured. Confirm in the court portal before
              relying on this as an actual filing.
            </div>
          </div>
        </Notice>
      )}

      {receipt && !receipt.stub && (
        <Notice tone="success">
          <div className="space-y-1 text-sm">
            <div className="font-semibold text-foreground">Filed</div>
            <div>Case number: {receipt?.caseNumber ?? c.fileNumber}</div>
            {receipt?.channel && <div>Channel: {receipt.channel}</div>}
            {receipt?.instructions && (
              <div className="mt-2 whitespace-pre-wrap">{receipt.instructions}</div>
            )}
            <Link
              href={`/app/cases/${id}`}
              className="mt-2 inline-block font-medium text-primary hover:underline"
            >
              Back to case
            </Link>
          </div>
        </Notice>
      )}
    </div>
  );
}

function PacketReadiness({
  dc84,
  cover,
  dc84Url,
  coverUrl,
}: {
  dc84: any;
  cover: any;
  dc84Url: string | null | undefined;
  coverUrl: string | null | undefined;
}) {
  const items = [
    { label: "DC-84 generated", ok: Boolean(dc84?.pdfStorageId) },
    { label: "Civil cover generated", ok: Boolean(cover?.pdfStorageId) },
    { label: "DC-84 download ready", ok: Boolean(dc84Url) },
    { label: "Civil cover download ready", ok: Boolean(coverUrl) },
  ];

  return (
    <Surface>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="text-sm font-semibold">Packet status</div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            The embedded PDF viewer can be blank in some browsers. Use the
            readable previews below and open the full-size PDFs before signing.
          </p>
        </div>
        <div className="grid gap-1 text-xs">
          {items.map((item) => (
            <div key={item.label} className="flex items-center gap-2">
              {item.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 text-warning" />
              )}
              {item.label}
            </div>
          ))}
        </div>
      </div>
    </Surface>
  );
}

function PdfPreview({
  title,
  doc,
  url,
}: {
  title: string;
  doc: any;
  url: string | null;
}) {
  return (
    <Surface className="overflow-hidden p-0">
      <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-2">
        <span className="text-sm font-medium">{title}</span>
        {url && (
          <a
            href={url}
            target="_blank"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            <FileText className="h-3.5 w-3.5" />
            Open full-size
          </a>
        )}
      </div>
      <DocumentSummary title={title} doc={doc} url={url} />
      {!url && (
        <div className="flex h-[120px] items-center justify-center text-xs text-muted-foreground">
          PDF storage URL is still loading. Re-draft if this does not resolve.
        </div>
      )}
    </Surface>
  );
}

function DocumentSummary({
  title,
  doc,
  url,
}: {
  title: string;
  doc: any;
  url: string | null;
}) {
  const data = doc?.formData ?? {};

  if (title.startsWith("DC-84")) {
    return (
      <div className="grid gap-4 p-4 text-sm md:grid-cols-2">
        <SummaryBlock label="Court" value={`${data.court ?? "Court"} - ${data.county ?? "County"} County`} />
        <SummaryBlock label="Amount claimed" value={formatMoney(data.amountClaimedCents)} />
        <SummaryBlock label="Plaintiff" value={joinLines([data.plaintiffName, ...(data.plaintiffAddress ?? [])])} />
        <SummaryBlock label="Defendant" value={joinLines([data.defendantName, ...(data.defendantAddress ?? [])])} />
        <div className="md:col-span-2">
          <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Statement of claim
          </div>
          <p className="mt-2 whitespace-pre-wrap rounded-md border bg-background p-3 text-sm leading-relaxed">
            {data.statementOfClaim ?? "No statement stored. Re-draft the filing packet."}
          </p>
        </div>
        <div className="md:col-span-2">
          <DownloadPrompt url={url} />
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 p-4 text-sm md:grid-cols-2">
      <SummaryBlock label="Nature of claim" value={data.natureOfClaim ?? "Not stored"} />
      <SummaryBlock label="Status" value={doc?.reviewStatus ?? doc?.status ?? "Draft"} />
      <SummaryBlock label="Generated" value={doc?.generatedAt ? new Date(doc.generatedAt).toLocaleString() : "Pending"} />
      <SummaryBlock label="PDF" value={doc?.pdfStorageId ? "Generated and stored" : "Missing"} />
      <div className="md:col-span-2">
        <DownloadPrompt url={url} />
      </div>
    </div>
  );
}

function DownloadPrompt({ url }: { url: string | null }) {
  return (
    <div className="rounded-md border border-dashed bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
      Embedded PDF preview is disabled because the browser viewer can render
      black in this environment. Use the full-size PDF link above to inspect or
      print the court-ready document.
      {url && (
        <a
          href={url}
          target="_blank"
          className="ml-1 font-medium text-primary underline"
        >
          Open PDF
        </a>
      )}
    </div>
  );
}

function SummaryBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-background p-3">
      <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </div>
      <div className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{value}</div>
    </div>
  );
}

function joinLines(lines: Array<string | undefined>) {
  const clean = lines.filter(Boolean) as string[];
  return clean.length ? clean.join("\n") : "Missing";
}

function formatMoney(cents: number | undefined) {
  return typeof cents === "number" ? formatCurrency(cents) : "Not calculated";
}
