"use client";

/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/set-state-in-effect */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  CircleHelp,
  FileText,
  Save,
  X,
} from "lucide-react";
import { api } from "../../../../../convex/_generated/api";
import { track } from "@/lib/posthogClient";
import {
  CLAIM_TYPE_LABELS,
  JURISDICTIONS,
  getJurisdiction,
} from "@/lib/jurisdictions";
import {
  Button,
  FieldLabel,
  Notice,
  PageHeader,
  SectionTitle,
  SelectInput,
  Surface,
  TextArea,
  TextInput,
} from "@/components/ui/app-primitives";
import { WorkflowGuide } from "@/components/workflow-guide";

const DRAFT_KEY = "filed:new-case-draft";

type Draft = {
  narrative: string;
  claimType: string;
  preferredState: string;
  county: string;
  opposingPartyName: string;
  targetDeadline: string;
};

const EMPTY_DRAFT: Draft = {
  narrative: "",
  claimType: "",
  preferredState: "MI",
  county: "",
  opposingPartyName: "",
  targetDeadline: "",
};

export default function NewCasePage() {
  const templates = useQuery(api.templates.list);
  const create = useMutation(api.cases.create);
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [busy, setBusy] = useState(false);
  const [classified, setClassified] = useState<any>(null);
  const [error, setError] = useState("");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [consented, setConsented] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(DRAFT_KEY);
    if (!stored) return;
    try {
      setDraft({ ...EMPTY_DRAFT, ...JSON.parse(stored) });
    } catch {
      window.localStorage.removeItem(DRAFT_KEY);
    }
  }, []);

  const jurisdiction = getJurisdiction(draft.preferredState);
  const unsupportedState = jurisdiction?.status === "waitlist";
  const availableTemplates = useMemo(() => {
    if (!templates) return templates;
    const supported = new Set(jurisdiction?.claimTypes ?? []);
    return templates.filter((template) => supported.has(template.claimType as never));
  }, [templates, jurisdiction]);

  const generatedTitle = useMemo(() => {
    if (!draft.claimType) return "";
    const label =
      CLAIM_TYPE_LABELS[draft.claimType as keyof typeof CLAIM_TYPE_LABELS] ??
      draft.claimType;
    return draft.opposingPartyName.trim()
      ? `${label} against ${draft.opposingPartyName.trim()}`
      : label;
  }, [draft.claimType, draft.opposingPartyName]);

  const narrativeTooShort =
    draft.narrative.trim().length > 0 && draft.narrative.trim().length < 40;
  function saveDraft() {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    setSavedAt(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }));
  }

  function clearDraft() {
    window.localStorage.removeItem(DRAFT_KEY);
    setDraft(EMPTY_DRAFT);
    setSavedAt(null);
    setError("");
    setClassified(null);
  }

  function validateBase() {
    if (unsupportedState) return `${jurisdiction?.name} is not configured yet.`;
    if (!draft.county) return "Select a county so Filed can route venue correctly.";
    if (!consented) return "Confirm the legal-data consent checkpoint before starting.";
    return "";
  }

  async function startFromNarrative() {
    const validation = validateBase();
    if (validation) {
      setError(validation);
      return;
    }
    if (draft.narrative.trim().length < 40 || busy) return;
    setError("");
    setBusy(true);
    try {
      const r = await fetch("/api/classify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ narrative: draft.narrative }),
      });
      const data = await r.json();
      if (!r.ok || data.error || !data.claimType) {
        setError(
          data.error === "Overloaded" || data.type === "overloaded_error"
            ? "The AI classifier is overloaded. Save this draft or pick a category below."
            : "Could not classify this yet. Add dates, amounts, opposing party, and evidence details, or pick a category below.",
        );
        return;
      }
      setClassified(data);
      if (data.claimType === "other") return;
      const id = await create({
        title: data.title || generatedTitle || draft.narrative.slice(0, 60),
        claimType: data.claimType as any,
        preferredState: draft.preferredState,
        county: draft.county,
        opposingPartyName: clean(draft.opposingPartyName),
        targetDeadline: clean(draft.targetDeadline),
      });
      window.localStorage.removeItem(DRAFT_KEY);
      track("case_created", { claimType: data.claimType, via: "narrative" });
      router.push(
        `/app/cases/${id}/workshop?seed=${encodeURIComponent(draft.narrative)}`,
      );
    } finally {
      setBusy(false);
    }
  }

  async function startFromPick() {
    const validation = validateBase();
    if (validation) {
      setError(validation);
      return;
    }
    if (!draft.claimType || !generatedTitle || busy) return;
    setBusy(true);
    try {
      const id = await create({
        title: generatedTitle,
        claimType: draft.claimType as any,
        preferredState: draft.preferredState,
        county: draft.county,
        opposingPartyName: clean(draft.opposingPartyName),
        targetDeadline: clean(draft.targetDeadline),
      });
      window.localStorage.removeItem(DRAFT_KEY);
      track("case_created", { claimType: draft.claimType, via: "manual_pick" });
      router.push(`/app/cases/${id}/workshop`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/app"
        backLabel="Cancel and return to cases"
        eyebrow="New case"
        title="Start a regulated case intake"
        description="Choose jurisdiction, describe the dispute, and confirm consent before Filed opens a private case workspace."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={saveDraft}>
              <Save className="h-4 w-4" />
              Save draft
            </Button>
            <Link
              href="/app"
              className="inline-flex h-10 items-center gap-2 rounded-md border bg-card px-4 text-sm font-medium hover:bg-accent"
            >
              <X className="h-4 w-4" />
              Cancel
            </Link>
          </div>
        }
      />

      <WorkflowGuide active="start" compact />

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Surface className="space-y-5">
          <SectionTitle description="Only configured jurisdictions can create live workflows. Other states route to support until forms, fees, and rules are loaded.">
            Jurisdiction and claim details
          </SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="State">
              <SelectInput
                value={draft.preferredState}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    preferredState: event.target.value,
                    county: "",
                  })
                }
              >
                {JURISDICTIONS.map((item) => (
                  <option key={item.state} value={item.state}>
                    {item.name}
                    {item.status === "waitlist" ? " (waitlist)" : ""}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="County">
              <SelectInput
                value={draft.county}
                onChange={(event) => setDraft({ ...draft, county: event.target.value })}
                disabled={!jurisdiction?.counties.length}
              >
                <option value="">Select county</option>
                {(jurisdiction?.counties ?? []).map((county) => (
                  <option key={county} value={county}>
                    {county}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Opposing party">
              <TextInput
                value={draft.opposingPartyName}
                onChange={(event) =>
                  setDraft({ ...draft, opposingPartyName: event.target.value })
                }
                placeholder="Landlord, buyer, contractor, borrower"
              />
            </Field>
            <div className="rounded-md border bg-muted/30 p-3 text-sm">
              <div className="font-medium">Damages are calculated in intake</div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                The chat will ask for refunds, repairs, fees, lost time, and
                evidence before setting the amount claimed.
              </p>
            </div>
            <Field
              label="Deadline or response date (optional)"
              description="Use this only if a lease, contract, court notice, refund promise, or filing cutoff gives you a real date. Leave it blank if there is no deadline yet."
            >
              <TextInput
                type="date"
                value={draft.targetDeadline}
                onChange={(event) =>
                  setDraft({ ...draft, targetDeadline: event.target.value })
                }
              />
            </Field>
            <div className="rounded-md border bg-muted/30 p-3 text-sm">
              <div className="font-medium">Case title is automatic</div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Filed names the case from the dispute type and opposing party,
                then the chat can refine it after facts are collected.
              </p>
            </div>
          </div>

          {unsupportedState && (
            <Notice tone="warning">
              {jurisdiction?.name} is not configured yet. Filed can save your
              interest, but it will not start a legal workflow for this state.
              <Link href="/app/help" className="ml-1 font-medium underline">
                Contact support
              </Link>
              .
            </Notice>
          )}

          <SectionTitle description="Write the story in your own words. No sample facts are prefilled.">
            Narrative intake
          </SectionTitle>
          <TextArea
            value={draft.narrative}
            onChange={(event) => setDraft({ ...draft, narrative: event.target.value })}
            placeholder="Include who is involved, what was promised, what went wrong, key dates, any money already paid or lost, and what evidence you have."
            rows={8}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{draft.narrative.trim().length} characters</span>
            <span>Recommended minimum: 40 characters</span>
          </div>
          {narrativeTooShort && (
            <Notice tone="warning">Add more detail before using AI classification.</Notice>
          )}

          <label className="flex gap-3 rounded-md border bg-background p-3 text-sm">
            <input
              type="checkbox"
              checked={consented}
              onChange={(event) => setConsented(event.target.checked)}
              className="mt-0.5 h-4 w-4"
            />
            <span>
              <span className="font-medium">Consent checkpoint</span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                I understand Filed stores my case facts and AI conversation to
                prepare documents and support the workflow. Filed is not a law
                firm and does not create an attorney-client relationship.
              </span>
            </span>
          </label>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              onClick={startFromNarrative}
              disabled={busy || draft.narrative.trim().length < 40}
              loading={busy}
            >
              {busy ? "Analyzing" : "Classify and start"}
              {!busy && <ArrowRight className="h-4 w-4" />}
            </Button>
            <Button variant="secondary" onClick={saveDraft}>
              <Save className="h-4 w-4" />
              Save draft
            </Button>
            {savedAt && <span className="text-xs text-muted-foreground">Saved {savedAt}</span>}
          </div>
          {error && <Notice tone="danger">{error}</Notice>}

          {classified && classified.claimType !== "other" && (
            <Notice tone="success" icon={<CheckCircle2 className="h-4 w-4" />}>
              Classified as {String(classified.claimType).replace(/_/g, " ")}.
            </Notice>
          )}
          {classified?.claimType === "other" && (
            <Notice tone="warning" icon={<CircleHelp className="h-4 w-4" />}>
              This does not look like a configured claim category.{" "}
              <Link
                href={`/app/referral?reason=${encodeURIComponent(
                  classified.reason ?? "Outside configured scope",
                )}&summary=${encodeURIComponent(draft.narrative)}`}
                className="font-medium underline"
              >
                Request an attorney referral
              </Link>
              .
            </Notice>
          )}
        </Surface>

        <div className="space-y-4">
          <Surface>
            <div className="flex items-start gap-3">
              <div className="rounded-md bg-accent p-2 text-primary">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold">Progress</h2>
                <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
                  <li>1. Jurisdiction selected</li>
                  <li>2. Consent confirmed</li>
                  <li>3. Facts collected</li>
                  <li>4. Guided chat opens</li>
                  <li>5. Documents move to review before use</li>
                </ol>
              </div>
            </div>
          </Surface>

          <Surface className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="rounded-md bg-accent p-2 text-primary">
                <Brain className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold">Pick manually instead</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  Use this if the classifier is unavailable or you already know
                  the dispute type.
                </p>
              </div>
            </div>
            <div className="grid gap-2">
              {availableTemplates === undefined
                ? [0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="h-16 animate-pulse rounded-md border bg-muted"
                    />
                  ))
                : availableTemplates.map((template) => (
                    <button
                      key={template._id}
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          claimType: template.claimType,
                        })
                      }
                      className={`rounded-md border p-3 text-left text-sm transition hover:bg-accent ${
                        draft.claimType === template.claimType
                          ? "border-primary bg-accent ring-2 ring-ring/30"
                          : "bg-background"
                      }`}
                    >
                      <div className="font-medium">{template.label}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {template.statuteOfLimitationsYears}-year limitations check
                      </div>
                    </button>
                  ))}
            </div>
            <div className="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
              Title preview: {generatedTitle || "Select a type and opposing party"}
            </div>
            <Button
              variant="secondary"
              disabled={!draft.claimType || !generatedTitle || busy}
              onClick={startFromPick}
              loading={busy}
            >
              Begin guided intake
            </Button>
          </Surface>

          <Surface tone="warning">
            <SectionTitle description="Production launch still requires legal review, Stripe webhooks, Clerk production auth, and configured court templates for each state.">
              Launch readiness
            </SectionTitle>
            <Button variant="ghost" onClick={clearDraft} className="mt-3">
              Clear local draft
            </Button>
          </Surface>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <FieldLabel>{label}</FieldLabel>
      {description && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      {children}
    </div>
  );
}

function clean(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}
