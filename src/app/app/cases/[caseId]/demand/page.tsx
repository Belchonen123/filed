"use client";

/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */

import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { use, useEffect, useState } from "react";
import { ArrowRight, CalendarClock, FileText, RefreshCw, Search } from "lucide-react";
import { api } from "../../../../../../convex/_generated/api";
import { Id } from "../../../../../../convex/_generated/dataModel";
import {
  Button,
  FieldLabel,
  Notice,
  PageHeader,
  Surface,
  TextInput,
} from "@/components/ui/app-primitives";

export default function DemandPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = use(params);
  const id = caseId as Id<"cases">;
  const c = useQuery(api.cases.get, { caseId: id });
  const me = useQuery(api.users.current);
  const docs = useQuery(api.documents.listByCase, { caseId: id });
  const approve = useMutation(api.documents.approve);
  const markSent = useMutation(api.documents.markSent);
  const setStatus = useMutation(api.cases.setStatus);
  const updateProfile = useMutation(api.users.updateProfile);
  const setDefendants = useMutation(api.cases.setDefendants);
  const [drafting, setDrafting] = useState(false);
  const [attested, setAttested] = useState(false);

  const demand = docs?.find((d) => d.kind === "demand_letter");
  const pdfUrl = useQuery(
    api.documents.getUrl,
    demand?.pdfStorageId ? { storageId: demand.pdfStorageId } : "skip",
  );

  async function draft() {
    setDrafting(true);
    try {
      await fetch("/api/draft/demand", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: id }),
      });
    } finally {
      setDrafting(false);
    }
  }

  if (!c) return <div className="text-sm text-muted-foreground">Loading...</div>;

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        backHref={`/app/cases/${id}/review`}
        backLabel="Review"
        eyebrow="Pre-filing"
        title="Demand letter"
        description="Sent before filing. You review every word, attest it is accurate, then sign."
      />

      <PartiesEditor
        me={me}
        defendant={c.defendants?.[0]}
        caseContext={{
          title: c.title,
          claimType: c.claimType,
          opposingPartyName: c.opposingPartyName,
          facts: c.facts,
          demand: demand?.formData,
        }}
        onSave={async (mePatch, defPatch) => {
          if (mePatch) await updateProfile(mePatch);
          if (defPatch) await setDefendants({ caseId: id, defendants: [defPatch] });
          await draft();
        }}
      />

      {!demand && (
        <Button onClick={draft} disabled={drafting} loading={drafting}>
          Draft demand letter
        </Button>
      )}

      {demand && (
        <>
          <Surface className="p-6 text-sm leading-relaxed">
            <div className="font-semibold">{demand.formData.fromName}</div>
            {demand.formData.fromAddress.map((l: string, i: number) => (
              <div key={i}>{l}</div>
            ))}
            <div className="mt-3">{demand.formData.date}</div>
            <div className="mt-3 font-semibold">{demand.formData.toName}</div>
            {demand.formData.toAddress.map((l: string, i: number) => (
              <div key={i}>{l}</div>
            ))}
            <div className="mt-4 font-semibold">Re: {demand.formData.re}</div>
            <div className="mt-4">Dear {demand.formData.toName},</div>
            {demand.formData.body.map((p: string, i: number) => (
              <p key={i} className="mt-3">
                {p}
              </p>
            ))}
            <p className="mt-3 font-semibold">{demand.formData.demandLine}</p>
            <p className="mt-3">
              I expect resolution {demand.formData.deadline}. If I do not hear
              from you by that date, I will file a small-claims action in
              district court without further notice.
            </p>
            <div className="mt-6">{demand.formData.closing}</div>
            <div className="mt-10">{demand.formData.signerName}</div>
          </Surface>

          <div className="flex flex-wrap gap-3">
            {pdfUrl && (
              <a
                href={pdfUrl}
                target="_blank"
                className="inline-flex h-10 items-center gap-2 rounded-md border bg-card px-4 text-sm font-medium hover:bg-accent"
              >
                <FileText className="h-4 w-4" />
                Download PDF
              </a>
            )}
            <Button variant="secondary" onClick={draft} disabled={drafting} loading={drafting}>
              <RefreshCw className="h-4 w-4" />
              Re-draft
            </Button>
          </div>

          {demand.status === "draft" && (
            <Surface className="space-y-3">
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={attested}
                  onChange={(e) => setAttested(e.target.checked)}
                  className="mt-1"
                />
                <span>
                  I have read this letter. Every factual statement is true to
                  my knowledge. I am the plaintiff and I am self-represented.
                </span>
              </label>
              <Button
                disabled={!attested}
                onClick={() => approve({ documentId: demand._id })}
              >
                Approve and sign
              </Button>
            </Surface>
          )}

          {demand.status === "user_approved" && (
            <Surface className="space-y-3">
              <p className="text-sm">
                Letter approved. In production, Filed sends this certified via
                Lob and tracks delivery. For now you can mark it sent manually.
              </p>
              <Button
                onClick={async () => {
                  await markSent({ documentId: demand._id });
                  await setStatus({ caseId: id, status: "demand_sent" });
                }}
              >
                Mark sent
              </Button>
            </Surface>
          )}

          {demand.status === "sent" && (
            <Surface tone="success" className="space-y-4">
              <div className="flex gap-3">
                <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                <div>
                  <div className="font-semibold">Next: wait for the demand deadline</div>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    The letter is marked sent. Track any response from HP Inc.
                    If they do not pay, refund, replace the laptop, or make a
                    written settlement commitment by the demand deadline, move
                    this case to court filing.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/app/cases/${id}/file`}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
                >
                  Prepare court filing
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href={`/app/cases/${id}`}
                  className="inline-flex h-10 items-center rounded-md border bg-card px-4 text-sm font-medium hover:bg-accent"
                >
                  Back to case timeline
                </Link>
              </div>
            </Surface>
          )}
        </>
      )}
    </div>
  );
}

function PartiesEditor({
  me,
  defendant,
  caseContext,
  onSave,
}: {
  me: any;
  defendant: any;
  caseContext: any;
  onSave: (mePatch: any | null, defPatch: any | null) => Promise<void> | void;
}) {
  const blank = { line1: "", line2: "", city: "", state: "MI", zip: "" };
  const [meAddr, setMeAddr] = useState(me?.address ?? blank);
  const [meName, setMeName] = useState(me?.fullLegalName ?? "");
  const [defName, setDefName] = useState(defendant?.name ?? "");
  const [defKind, setDefKind] = useState<"individual" | "business">(
    defendant?.kind ?? "business",
  );
  const [defAddr, setDefAddr] = useState(defendant?.address ?? blank);
  const [busy, setBusy] = useState(false);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupMsg, setLookupMsg] = useState("");
  const [lookupSources, setLookupSources] = useState<string[]>([]);
  const [autoLookedUp, setAutoLookedUp] = useState(false);

  useEffect(() => {
    if (me) {
      if (me.address) setMeAddr(me.address);
      if (me.fullLegalName) setMeName(me.fullLegalName);
    }
  }, [me?._id]);

  useEffect(() => {
    if (defendant) {
      setDefName(defendant.name ?? "");
      setDefKind(defendant.kind ?? "business");
      if (defendant.address) setDefAddr(defendant.address);
    }
  }, [defendant?.name]);

  useEffect(() => {
    if (autoLookedUp || lookupBusy) return;
    if (defName && defAddr.line1) return;
    const query = buildLookupQuery(caseContext, defName);
    if (query.length < 20) return;
    setAutoLookedUp(true);
    lookupDefendant(query);
  }, [caseContext?.title, caseContext?.demand?.re]);

  async function save() {
    setBusy(true);
    try {
      const mePatch =
        meName || meAddr.line1
          ? { fullLegalName: meName, address: meAddr.line1 ? meAddr : undefined }
          : null;
      const defPatch =
        defName || defAddr.line1
          ? {
              kind: defKind,
              name: defName,
              address: defAddr.line1 ? defAddr : undefined,
            }
          : null;
      await onSave(mePatch, defPatch);
    } finally {
      setBusy(false);
    }
  }

  async function lookupDefendant(query = buildLookupQuery(caseContext, defName)) {
    if (!query.trim() || lookupBusy) return;
    setLookupBusy(true);
    setLookupMsg("");
    setLookupSources([]);
    try {
      const r = await fetch("/api/lookup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "defendant", query }),
      });
      const data = await r.json();
      if (!r.ok || data.error) {
        setLookupMsg(data.error ?? "Perplexity lookup failed. Enter the defendant manually.");
        return;
      }
      const parsed = data.parsed;
      if (parsed?.name) setDefName(parsed.name);
      if (parsed?.kind) setDefKind(parsed.kind);
      if (parsed?.address?.line1) {
        setDefAddr({
          line1: parsed.address.line1 ?? "",
          line2: "",
          city: parsed.address.city ?? "",
          state: parsed.address.state ?? "MI",
          zip: parsed.address.zip ?? "",
        });
      }
      setLookupSources(data.citations ?? []);
      setLookupMsg(
        parsed?.address?.line1
          ? "Perplexity found a possible defendant mailing address. Review it, then save and re-draft."
          : "Perplexity returned notes but no complete address. Review the result and enter missing fields.",
      );
    } finally {
      setLookupBusy(false);
    }
  }

  return (
    <Surface className="space-y-4">
      <div>
        <div className="text-sm font-semibold">Parties on the letter</div>
        <p className="mt-1 text-sm text-muted-foreground">
          Keep names and mailing addresses accurate before drafting.
        </p>
      </div>

      <div className="space-y-2">
        <FieldLabel>From you</FieldLabel>
        <TextInput
          value={meName}
          onChange={(e) => setMeName(e.target.value)}
          placeholder="Your full legal name"
        />
        <AddressFields v={meAddr} set={setMeAddr} />
      </div>

      <div className="space-y-2">
        <FieldLabel>To defendant</FieldLabel>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
          <span>
            Filed can use Perplexity to infer the defendant and mailing address
            from the case facts. Review before saving.
          </span>
          <Button
            variant="secondary"
            onClick={() => lookupDefendant()}
            disabled={lookupBusy}
            loading={lookupBusy}
            className="h-8 px-3 text-xs"
          >
            <Search className="h-3.5 w-3.5" />
            Autofill with Perplexity
          </Button>
        </div>
        {lookupMsg && (
          <Notice tone={lookupMsg.includes("failed") ? "danger" : "primary"}>
            <div className="space-y-2">
              <div>{lookupMsg}</div>
              {lookupSources.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {lookupSources.slice(0, 3).map((source) => (
                    <a
                      key={source}
                      href={source}
                      target="_blank"
                      className="text-xs font-medium text-primary underline"
                    >
                      Source
                    </a>
                  ))}
                </div>
              )}
            </div>
          </Notice>
        )}
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <TextInput
            value={defName}
            onChange={(e) => setDefName(e.target.value)}
            placeholder="Defendant name"
          />
          <select
            value={defKind}
            onChange={(e) => setDefKind(e.target.value as any)}
            className="h-10 rounded-md border bg-background px-3 text-sm"
          >
            <option value="individual">Individual</option>
            <option value="business">Business</option>
          </select>
        </div>
        <AddressFields v={defAddr} set={setDefAddr} />
      </div>

      <Button onClick={save} disabled={busy} loading={busy}>
        Save and re-draft letter
      </Button>
    </Surface>
  );
}

function buildLookupQuery(caseContext: any, currentName: string) {
  const parts = [
    currentName && `Current defendant name: ${currentName}`,
    caseContext?.opposingPartyName && `Opposing party: ${caseContext.opposingPartyName}`,
    caseContext?.title && `Case title: ${caseContext.title}`,
    caseContext?.claimType && `Claim type: ${caseContext.claimType}`,
    caseContext?.demand?.re && `Demand subject: ${caseContext.demand.re}`,
    Array.isArray(caseContext?.demand?.body) &&
      `Demand body: ${caseContext.demand.body.slice(0, 2).join(" ")}`,
    caseContext?.facts?.narrative && `Narrative: ${caseContext.facts.narrative}`,
    caseContext?.facts?.fields &&
      `Structured facts: ${JSON.stringify(caseContext.facts.fields).slice(0, 1200)}`,
  ].filter(Boolean);

  return `${parts.join("\n")}\n\nFind the legal demand-letter recipient and best mailing address. If the defendant is a business, prefer the official company legal notice address or registered agent address.`;
}

function AddressFields({ v, set }: { v: any; set: (x: any) => void }) {
  return (
    <div className="grid gap-2">
      <TextInput
        value={v.line1 ?? ""}
        onChange={(e) => set({ ...v, line1: e.target.value })}
        placeholder="Street"
      />
      <TextInput
        value={v.line2 ?? ""}
        onChange={(e) => set({ ...v, line2: e.target.value })}
        placeholder="Apt / suite (optional)"
      />
      <div className="grid grid-cols-3 gap-2">
        <TextInput
          value={v.city ?? ""}
          onChange={(e) => set({ ...v, city: e.target.value })}
          placeholder="City"
        />
        <TextInput
          value={v.state ?? "MI"}
          onChange={(e) => set({ ...v, state: e.target.value })}
          placeholder="State"
        />
        <TextInput
          value={v.zip ?? ""}
          onChange={(e) => set({ ...v, zip: e.target.value })}
          placeholder="ZIP"
        />
      </div>
    </div>
  );
}
