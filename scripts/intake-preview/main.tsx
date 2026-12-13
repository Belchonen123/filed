/**
 * Entry for the standalone local page (intake-preview/index.html).
 *
 * It shows the real new-case form, checklist and "resume your draft" card
 * with a made-up draft, without the app around them, so it can be opened as a
 * file: no server, no account, no network. Starting a case is replaced by a
 * message; nothing is created, filed or sent.
 */
import { useState } from "react";
import { createRoot } from "react-dom/client";

import { NewCaseForm, type ClaimTemplateOption } from "../../src/components/new-case-form";
import { SavedDraftCard } from "../../src/components/saved-draft-card";
import { clearIntakeDraft, type IntakeDraft } from "../../src/lib/intake-draft";
import { SAMPLE_INTAKE_DRAFT } from "../../src/lib/intake-draft-sample";
import { CLAIM_TYPE_LABELS, getJurisdiction } from "../../src/lib/jurisdictions";

// Dispute types as the form lists them. The real app also shows a limitations
// figure from its database; the sample leaves that out rather than invent one.
const SAMPLE_TEMPLATES: ClaimTemplateOption[] = (
  getJurisdiction("MI")?.claimTypes ?? []
).map((claimType) => ({
  id: claimType,
  claimType,
  label: CLAIM_TYPE_LABELS[claimType],
}));

const SAMPLE_ONLY =
  "Sample only: every needed input is ready. In the app, this step opens the guided chat. Nothing was sent and no case was created.";

function Preview() {
  const [formKey, setFormKey] = useState(0);
  const [cardKey, setCardKey] = useState(0);
  const [seed, setSeed] = useState<IntakeDraft | undefined>(undefined);
  const [message, setMessage] = useState("");

  function loadSample() {
    clearIntakeDraft(window.localStorage);
    setSeed({ ...SAMPLE_INTAKE_DRAFT });
    setFormKey((k) => k + 1);
    setCardKey((k) => k + 1);
    setMessage(
      "Fictional draft loaded. The county is missing on purpose. Press Save draft, then Reopen the page.",
    );
  }

  function resetSample() {
    clearIntakeDraft(window.localStorage);
    setSeed(undefined);
    setFormKey((k) => k + 1);
    setCardKey((k) => k + 1);
    setMessage("Sample reset. The form is empty and nothing is saved.");
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6" data-testid="intake-preview">
      <div
        role="note"
        className="rounded-lg border border-warning/60 bg-warning/15 p-4 text-sm leading-relaxed"
      >
        <div className="font-semibold">Sample · fictional draft · local preview</div>
        <p className="mt-1">
          This is Filed&rsquo;s new-case form with a made-up dispute. Nothing you
          do here leaves this browser. No case is created and nothing is filed
          or sent.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadSample}
            className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Load the fictional draft
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent"
          >
            Reopen the page
          </button>
          <button
            type="button"
            onClick={resetSample}
            className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent"
          >
            Reset the sample
          </button>
        </div>
        <p className="mt-2 text-xs" role="status" data-testid="preview-message">
          {message}
        </p>
      </div>

      <section aria-labelledby="cases-page-heading" className="space-y-2">
        <h2
          id="cases-page-heading"
          className="text-xs font-semibold uppercase tracking-widest text-muted-foreground"
        >
          What the cases page shows
        </h2>
        <SavedDraftCard
          key={cardKey}
          resumeHref="#intake-form"
          onDiscard={() => {
            setSeed(undefined);
            setFormKey((k) => k + 1);
          }}
        />
        <p className="text-xs text-muted-foreground" data-testid="no-saved-draft-note">
          A saved draft appears here, above the list of cases. Nothing is shown
          when no draft is saved.
        </p>
      </section>

      <div id="intake-form" className="scroll-mt-4">
        <NewCaseForm
          key={formKey}
          templates={SAMPLE_TEMPLATES}
          initialDraft={seed}
          cancelHref={null}
          onDraftChange={() => setCardKey((k) => k + 1)}
          onClassifyAndStart={async () => ({ notice: SAMPLE_ONLY })}
          onPickAndStart={async () => ({ notice: SAMPLE_ONLY })}
        />
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Preview />);
