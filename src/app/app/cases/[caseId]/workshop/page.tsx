"use client";

/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/exhaustive-deps */

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { use, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Bot,
  Edit3,
  FileText,
  PauseCircle,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  SkipForward,
} from "lucide-react";
import { api } from "../../../../../../convex/_generated/api";
import { Id } from "../../../../../../convex/_generated/dataModel";
import { EvidenceUploader } from "@/components/evidence-uploader";
import { Stepper } from "@/components/stepper";
import { formatCurrency } from "@/lib/utils";
import {
  Button,
  EmptyState,
  Notice,
  PageHeader,
  SectionTitle,
  Surface,
  TextInput,
} from "@/components/ui/app-primitives";

export default function Workshop({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = use(params);
  const id = caseId as Id<"cases">;
  const seed = useSearchParams().get("seed");
  const c = useQuery(api.cases.get, { caseId: id });
  const transcript = useQuery(api.intake.get, { caseId: id });
  const docs = useQuery(api.documents.listByCase, { caseId: id });
  const approve = useMutation(api.documents.approve);
  const markSent = useMutation(api.documents.markSent);
  const setStatus = useMutation(api.cases.setStatus);
  const removeCase = useMutation(api.cases.remove);

  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<"intake" | "ready">("intake");
  const [attested, setAttested] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{ msg: string; retry?: () => void } | null>(null);
  const [recomputing, setRecomputing] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const bootstrapped = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const demand = docs?.find((d) => d.kind === "demand_letter");
  const pdfUrl = useQuery(
    api.documents.getUrl,
    demand?.pdfStorageId ? { storageId: demand.pdfStorageId } : "skip",
  );

  useEffect(() => {
    if (!transcript || bootstrapped.current) return;
    if (!c || c.claimType === "other") return;
    bootstrapped.current = true;
    if (transcript.turns.length === 0) step(seed ?? undefined);
  }, [transcript, c]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [transcript?.turns.length, transcript?._id, stage, busy]);

  async function reanalyze() {
    setRecomputing(true);
    try {
      await fetch("/api/triage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: id }),
      });
      await fetch("/api/draft/demand", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: id }),
      });
    } finally {
      setRecomputing(false);
    }
  }

  async function step(userMessage?: string) {
    setBusy(true);
    try {
      const r = await fetch("/api/workshop/step", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: id, userMessage }),
      });
      const data = await r.json();
      if (data.stage === "ready") setStage("ready");
      const errPayload = data.stage === "error" ? data.error : null;
      if (errPayload) {
        const msgStr =
          typeof errPayload === "string"
            ? errPayload
            : errPayload.error ?? JSON.stringify(errPayload);
        const overloaded = /overload/i.test(msgStr);
        setErrorBanner({
          msg: overloaded
            ? "Claude is overloaded right now. Retry usually clears in a few seconds."
            : `Backend error: ${msgStr.slice(0, 200)}`,
          retry: () => {
            setErrorBanner(null);
            step(userMessage);
          },
        });
      } else {
        setErrorBanner(null);
      }
    } finally {
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || busy) return;
    const msg = input;
    setInput("");
    step(msg);
  }

  function saveDraft() {
    window.localStorage.setItem(
      `filed:intake-draft:${id}`,
      JSON.stringify({ input, savedAt: Date.now() }),
    );
    setSavedAt(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
  }

  if (!c) return <div className="text-sm text-muted-foreground">Loading...</div>;

  if (c.claimType === "other") {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-5 w-5" />}
        title="This case is outside Filed v1"
        description="Filed currently drafts Michigan small-claims paperwork for deposit recovery, unpaid work, undelivered goods, personal loans, and mini-tort auto damage."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link
              href={`/app/referral?reason=${encodeURIComponent(
                "Outside Filed v1 scope - " + c.title,
              )}&summary=${encodeURIComponent(
                (c.facts?.narrative as string) || c.title,
              )}`}
              className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
            >
              Request referral
            </Link>
            <Button
              variant="danger"
              onClick={async () => {
                if (!confirm("Delete this case and all its data?")) return;
                await removeCase({ caseId: id });
                window.location.href = "/app";
              }}
            >
              Delete case
            </Button>
          </div>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/app"
        backLabel="Cases"
        eyebrow={stage === "ready" ? "Ready for review" : "Guided intake"}
        title={c.title}
        description="Answer questions on the left. Save, skip, pause, or review earlier answers without losing the case workspace."
        action={
          <Link
            href={`/app/cases/${id}/review`}
            className="inline-flex h-10 items-center gap-2 rounded-md border bg-card px-4 text-sm font-medium hover:bg-accent"
          >
            Full review <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <Surface>
        <Stepper status={c.status as any} />
      </Surface>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="flex min-h-0 flex-col">
          <Surface className="flex min-h-[62vh] flex-col p-0">
            <div className="border-b px-4 py-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Bot className="h-4 w-4 text-primary" />
                  Intake conversation
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    onClick={saveDraft}
                    className="h-8 px-3 text-xs"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save draft
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => step("Skip this question for now.")}
                    disabled={busy}
                    className="h-8 px-3 text-xs"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    Skip
                  </Button>
                  <Link
                    href={`/app/cases/${id}/review`}
                    className="inline-flex h-8 items-center gap-2 rounded-md border bg-card px-3 text-xs font-medium hover:bg-accent"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit answers
                  </Link>
                  <Link
                    href={`/app/cases/${id}`}
                    className="inline-flex h-8 items-center gap-2 rounded-md border bg-card px-3 text-xs font-medium hover:bg-accent"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    Stop intake
                  </Link>
                </div>
              </div>
              {savedAt && (
                <div className="mt-2 text-xs text-muted-foreground">
                  Draft saved locally at {savedAt}
                </div>
              )}
            </div>
            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
              {transcript?.turns.map((t, i) => {
                const isSearch = t.text.startsWith("[Web search result");
                if (isSearch) {
                  return (
                    <details
                      key={i}
                      className="rounded-md border border-dashed bg-muted/30 px-3 py-2 text-xs"
                    >
                      <summary className="flex cursor-pointer items-center gap-2 text-muted-foreground">
                        <Search className="h-3.5 w-3.5" />
                        Web research used
                      </summary>
                      <pre className="mt-2 whitespace-pre-wrap break-words text-[11px] leading-relaxed">
                        {t.text.replace(/^\[Web search result for [^\]]+\]\s*/, "")}
                      </pre>
                    </details>
                  );
                }
                return (
                  <div key={i} className={t.role === "user" ? "flex justify-end" : ""}>
                    <div
                      className={`max-w-[85%] rounded-lg px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                        t.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                    >
                      {t.text}
                    </div>
                  </div>
                );
              })}
              {busy && (
                <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <Bot className="h-3.5 w-3.5" />
                  Thinking...
                </div>
              )}
            </div>
            <form onSubmit={submit} className="flex gap-2 border-t p-3">
              <TextInput
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  stage === "ready"
                    ? "Ask a question, or refine details..."
                    : "Type your answer..."
                }
                disabled={busy}
              />
              <Button type="submit" disabled={busy || !input.trim()}>
                <Send className="h-4 w-4" />
                Send
              </Button>
            </form>
          </Surface>

          {errorBanner && (
            <Notice tone="danger" className="mt-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span>{errorBanner.msg}</span>
                {errorBanner.retry && (
                  <Button
                    variant="secondary"
                    onClick={errorBanner.retry}
                    disabled={busy}
                    className="h-8 px-3 text-xs"
                  >
                    Retry
                  </Button>
                )}
              </div>
            </Notice>
          )}
        </div>

        <div className="space-y-4">
          <Surface>
            <div className="mb-3 flex items-center justify-between gap-3">
              <SectionTitle description="Updated from the conversation and analysis.">
                Case summary
              </SectionTitle>
              {c.causesOfAction && (
                <Button
                  variant="secondary"
                  onClick={reanalyze}
                  disabled={recomputing}
                  loading={recomputing}
                  className="h-8 px-3 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Re-analyze
                </Button>
              )}
            </div>
            {!c.causesOfAction ? (
              <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                Filed will fill this in as it identifies claims, damages, and venue.
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                {c.damages && (
                  <div className="flex justify-between border-b pb-3">
                    <span className="font-medium">Estimated recovery</span>
                    <span className="font-semibold">
                      {formatCurrency(c.damages.totalCents)}
                    </span>
                  </div>
                )}
                {c.jurisdiction && (
                  <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
                    Venue: {c.jurisdiction.court} ({c.jurisdiction.county} County)
                  </div>
                )}
                <ul className="space-y-2">
                  {c.causesOfAction.map((coa: any) => (
                    <li key={coa.key} className="flex gap-2 text-xs">
                      <span
                        className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                          coa.selected ? "bg-success" : "bg-muted-foreground/30"
                        }`}
                      />
                      <span>
                        {coa.label}
                        {coa.statute && (
                          <span className="text-muted-foreground"> - {coa.statute}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Surface>

          <Surface>
            <SectionTitle>Demand letter</SectionTitle>
            {!demand ? (
              <div className="mt-3 rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                Drafted automatically when intake is complete.
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <div className="max-h-72 overflow-y-auto rounded-md border bg-background p-3 text-xs leading-relaxed">
                  <div className="font-semibold">{demand.formData.fromName}</div>
                  {demand.formData.fromAddress.map((l: string, i: number) => (
                    <div key={i}>{l}</div>
                  ))}
                  <div className="mt-2">{demand.formData.date}</div>
                  <div className="mt-2 font-semibold">{demand.formData.toName}</div>
                  {demand.formData.toAddress.map((l: string, i: number) => (
                    <div key={i}>{l}</div>
                  ))}
                  <div className="mt-2 font-semibold">Re: {demand.formData.re}</div>
                  <p className="mt-2">Dear {demand.formData.toName},</p>
                  {demand.formData.body.map((p: string, i: number) => (
                    <p key={i} className="mt-2">
                      {p}
                    </p>
                  ))}
                  <p className="mt-2 font-semibold">{demand.formData.demandLine}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {pdfUrl && (
                    <a
                      href={pdfUrl}
                      target="_blank"
                      className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-medium hover:bg-accent"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Open PDF
                    </a>
                  )}
                  {demand.status === "draft" && (
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={attested}
                        onChange={(e) => setAttested(e.target.checked)}
                      />
                      I attest this is accurate.
                    </label>
                  )}
                  {demand.status === "draft" && (
                    <Button
                      disabled={!attested}
                      onClick={() => approve({ documentId: demand._id })}
                      className="h-9 px-3 text-xs"
                    >
                      Approve and sign
                    </Button>
                  )}
                  {demand.status === "user_approved" && (
                    <Button
                      onClick={async () => {
                        await markSent({ documentId: demand._id });
                        await setStatus({ caseId: id, status: "demand_sent" });
                      }}
                      className="h-9 px-3 text-xs"
                    >
                      Mark sent
                    </Button>
                  )}
                  {demand.status === "sent" && (
                    <span className="text-xs font-medium text-success">Sent</span>
                  )}
                </div>
              </div>
            )}
          </Surface>

          <Surface>
            <SectionTitle>Evidence</SectionTitle>
            <div className="mt-3">
              <EvidenceUploader caseId={id} />
            </div>
          </Surface>
        </div>
      </div>
    </div>
  );
}
