"use client";

/* eslint-disable react-hooks/set-state-in-effect */

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  CircleHelp,
  History,
  Save,
  X,
} from "lucide-react";
import { JURISDICTIONS, getJurisdiction } from "@/lib/jurisdictions";
import {
  buildIntakeChecklist,
  clearIntakeDraft,
  draftsEqual,
  EMPTY_INTAKE_DRAFT,
  formatSavedAt,
  generatedCaseTitle,
  INTAKE_FIELD_IDS,
  isDraftEmpty,
  loadIntakeDraft,
  NARRATIVE_MIN,
  saveIntakeDraft,
  type ChecklistItem,
  type IntakeDraft,
  type StorageLike,
} from "@/lib/intake-draft";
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
import { IntakeChecklistCard } from "@/components/intake-checklist";

export type ClaimTemplateOption = {
  id: string;
  claimType: string;
  label: string;
  statuteOfLimitationsYears?: number;
};

export type StartResult = {
  /** The case was created; the saved draft is no longer needed. */
  started?: boolean;
  error?: string;
  /** A neutral message to show instead of starting (used by the local sample). */
  notice?: string;
  classified?: { claimType: string; reason?: string };
};

function browserStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * The new-case form: jurisdiction, the story, consent, and a live checklist of
 * what still needs attention. It saves and reopens a draft on this device and
 * leaves creating the case to the page that renders it.
 */
export function NewCaseForm({
  templates,
  onClassifyAndStart,
  onPickAndStart,
  guide,
  initialDraft,
  cancelHref = "/app",
  storage,
  onDraftChange,
}: {
  /** undefined while loading. */
  templates: ClaimTemplateOption[] | undefined;
  onClassifyAndStart: (draft: IntakeDraft, title: string) => Promise<StartResult>;
  onPickAndStart: (draft: IntakeDraft, title: string) => Promise<StartResult>;
  guide?: ReactNode;
  /** Used when nothing is saved on this device. */
  initialDraft?: IntakeDraft;
  /** null hides the links that leave the page. */
  cancelHref?: string | null;
  storage?: StorageLike;
  /** Called after the saved copy is written or removed. */
  onDraftChange?: () => void;
}) {
  const [draft, setDraft] = useState<IntakeDraft>(initialDraft ?? EMPTY_INTAKE_DRAFT);
  const [consented, setConsented] = useState(false);
  const [busy, setBusy] = useState(false);
  const [classified, setClassified] = useState<StartResult["classified"] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState<{ at: number | null; snapshot: IntakeDraft } | null>(null);
  const [restored, setRestored] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const store = storage ?? browserStorage();
    const found = store ? loadIntakeDraft(store) : null;
    if (found) {
      setDraft(found.draft);
      setSaved({ at: found.savedAt, snapshot: found.draft });
      setRestored(true);
    }
    setReady(true);
  }, [storage]);

  const jurisdiction = getJurisdiction(draft.preferredState);
  const unsupportedState = jurisdiction?.status === "waitlist";
  const availableTemplates = useMemo(() => {
    if (!templates) return templates;
    const supported = new Set<string>(jurisdiction?.claimTypes ?? []);
    return templates.filter((template) => supported.has(template.claimType));
  }, [templates, jurisdiction]);

  const generatedTitle = useMemo(() => generatedCaseTitle(draft), [draft]);
  const checklist = useMemo(
    () => buildIntakeChecklist(draft, { consented }),
    [draft, consented],
  );

  const storyLength = draft.narrative.trim().length;
  const narrativeTooShort = storyLength > 0 && storyLength < NARRATIVE_MIN;
  const dirty = saved ? !draftsEqual(draft, saved.snapshot) : !isDraftEmpty(draft);

  const draftStatus = !ready
    ? undefined
    : saved
      ? dirty
        ? "You have changes that are not saved yet."
        : `Draft saved ${formatSavedAt(saved.at)}. It is kept on this device only.`
      : dirty
        ? "This draft is not saved yet."
        : "No draft is saved on this device.";

  function update(patch: Partial<IntakeDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
    setSaveMessage("");
    setNotice("");
  }

  function goTo(item: Pick<ChecklistItem, "fieldId">) {
    const field = document.getElementById(item.fieldId);
    if (!field) return;
    field.scrollIntoView({ block: "center" });
    field.focus();
  }

  function saveDraft() {
    const store = storage ?? browserStorage();
    const at = store ? saveIntakeDraft(store, draft) : null;
    if (at === null) {
      setSaveMessage(
        isDraftEmpty(draft)
          ? "There is nothing to save yet."
          : "This browser would not save the draft. Keep this page open, or copy your description somewhere safe.",
      );
      if (isDraftEmpty(draft)) setSaved(null);
    } else {
      setSaved({ at, snapshot: draft });
      setSaveMessage("");
    }
    onDraftChange?.();
  }

  function clearDraft() {
    const store = storage ?? browserStorage();
    if (store) clearIntakeDraft(store);
    setDraft(EMPTY_INTAKE_DRAFT);
    setConsented(false);
    setSaved(null);
    setRestored(false);
    setSaveMessage("");
    setError("");
    setNotice("");
    setClassified(null);
    onDraftChange?.();
  }

  function validateBase() {
    if (unsupportedState) {
      goTo({ fieldId: INTAKE_FIELD_IDS.state });
      return `${jurisdiction?.name} is not configured yet.`;
    }
    if (!draft.county) {
      goTo({ fieldId: INTAKE_FIELD_IDS.county });
      return "Select a county so Filed can route venue correctly.";
    }
    if (!consented) {
      goTo({ fieldId: INTAKE_FIELD_IDS.consent });
      return "Confirm the legal-data consent checkpoint before starting.";
    }
    return "";
  }

  async function start(run: () => Promise<StartResult>) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const result = await run();
      if (result.classified) setClassified(result.classified);
      if (result.error) setError(result.error);
      if (result.notice) setNotice(result.notice);
      if (result.started) {
        const store = storage ?? browserStorage();
        if (store) clearIntakeDraft(store);
        onDraftChange?.();
      }
    } catch {
      setError(
        "Filed could not be reached, so the case was not started. Save this draft and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function startFromNarrative() {
    const validation = validateBase();
    if (validation) {
      setError(validation);
      return;
    }
    if (storyLength < NARRATIVE_MIN || busy) return;
    await start(() => onClassifyAndStart(draft, generatedTitle));
  }

  async function startFromPick() {
    const validation = validateBase();
    if (validation) {
      setError(validation);
      return;
    }
    if (!draft.claimType || !generatedTitle || busy) return;
    await start(() => onPickAndStart(draft, generatedTitle));
  }

  return (
    <div className="space-y-6" data-testid="new-case-form" data-ready={ready ? "true" : "false"}>
      <PageHeader
        backHref={cancelHref ?? undefined}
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
            {cancelHref && (
              <Link
                href={cancelHref}
                className="inline-flex h-10 items-center gap-2 rounded-md border bg-card px-4 text-sm font-medium hover:bg-accent"
              >
                <X className="h-4 w-4" />
                Cancel
              </Link>
            )}
          </div>
        }
      />

      {guide}

      {restored && saved && (
        <Notice tone="primary" icon={<History className="h-4 w-4" />}>
          <div data-testid="intake-restored" role="status">
            <span className="font-medium">
              Your draft from {formatSavedAt(saved.at)} is back.
            </span>{" "}
            {checklist.ready
              ? "Everything needed to start is filled in."
              : `Still needs attention: ${checklist.attention.map((item) => item.label).join(", ")}.`}
            {!checklist.ready && (
              <button
                type="button"
                onClick={() => goTo(checklist.attention[0])}
                className="ml-1 font-medium underline"
              >
                Go to {checklist.attention[0].label}
              </button>
            )}
          </div>
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Surface className="min-w-0 space-y-5">
          <SectionTitle description="Only configured jurisdictions can create live workflows. Other states route to support until forms, fees, and rules are loaded.">
            Jurisdiction and claim details
          </SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="State" htmlFor={INTAKE_FIELD_IDS.state}>
              <SelectInput
                id={INTAKE_FIELD_IDS.state}
                value={draft.preferredState}
                onChange={(event) =>
                  update({ preferredState: event.target.value, county: "" })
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
            <Field label="County" htmlFor={INTAKE_FIELD_IDS.county}>
              <SelectInput
                id={INTAKE_FIELD_IDS.county}
                value={draft.county}
                onChange={(event) => update({ county: event.target.value })}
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
            <Field label="Opposing party" htmlFor={INTAKE_FIELD_IDS.opposingParty}>
              <TextInput
                id={INTAKE_FIELD_IDS.opposingParty}
                value={draft.opposingPartyName}
                onChange={(event) => update({ opposingPartyName: event.target.value })}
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
              htmlFor={INTAKE_FIELD_IDS.deadline}
              description="Use this only if a lease, contract, court notice, refund promise, or filing cutoff gives you a real date. Leave it blank if there is no deadline yet."
            >
              <TextInput
                id={INTAKE_FIELD_IDS.deadline}
                type="date"
                value={draft.targetDeadline}
                onChange={(event) => update({ targetDeadline: event.target.value })}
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
          <div className="space-y-2">
            <label htmlFor={INTAKE_FIELD_IDS.story} className="sr-only">
              What happened
            </label>
            <TextArea
              id={INTAKE_FIELD_IDS.story}
              value={draft.narrative}
              onChange={(event) => update({ narrative: event.target.value })}
              placeholder="Include who is involved, what was promised, what went wrong, key dates, any money already paid or lost, and what evidence you have."
              rows={8}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{storyLength} characters</span>
            <span>Recommended minimum: {NARRATIVE_MIN} characters</span>
          </div>
          {narrativeTooShort && (
            <Notice tone="warning">Add more detail before using AI classification.</Notice>
          )}

          <label className="flex gap-3 rounded-md border bg-background p-3 text-sm">
            <input
              id={INTAKE_FIELD_IDS.consent}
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
              disabled={busy || storyLength < NARRATIVE_MIN}
              loading={busy}
            >
              {busy ? "Analyzing" : "Classify and start"}
              {!busy && <ArrowRight className="h-4 w-4" />}
            </Button>
            <Button variant="secondary" onClick={saveDraft}>
              <Save className="h-4 w-4" />
              Save draft
            </Button>
            <span
              className="text-xs text-muted-foreground"
              role="status"
              aria-live="polite"
              data-testid="intake-save-status"
            >
              {saveMessage ||
                (saved && !dirty ? `Saved ${formatSavedAt(saved.at)}` : "")}
            </span>
          </div>
          {error && (
            <Notice tone="danger">
              <span role="alert">{error}</span>
            </Notice>
          )}
          {notice && (
            <Notice tone="success" icon={<CheckCircle2 className="h-4 w-4" />}>
              <span role="status" data-testid="intake-notice">
                {notice}
              </span>
            </Notice>
          )}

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

        <div className="min-w-0 space-y-4">
          <IntakeChecklistCard
            checklist={checklist}
            onGoTo={goTo}
            draftStatus={draftStatus}
          />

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
                      key={template.id}
                      type="button"
                      aria-pressed={draft.claimType === template.claimType}
                      onClick={() =>
                        update({
                          claimType:
                            draft.claimType === template.claimType
                              ? ""
                              : template.claimType,
                        })
                      }
                      className={`rounded-md border p-3 text-left text-sm transition hover:bg-accent ${
                        draft.claimType === template.claimType
                          ? "border-primary bg-accent ring-2 ring-ring/30"
                          : "bg-background"
                      }`}
                    >
                      <div className="font-medium">{template.label}</div>
                      {template.statuteOfLimitationsYears !== undefined && (
                        <div className="mt-1 text-xs text-muted-foreground">
                          {template.statuteOfLimitationsYears}-year limitations check
                        </div>
                      )}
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
  htmlFor,
  description,
  children,
}: {
  label: string;
  htmlFor: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <FieldLabel htmlFor={htmlFor}>{label}</FieldLabel>
      {description && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      )}
      {children}
    </div>
  );
}
