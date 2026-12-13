"use client";

/* eslint-disable react-hooks/set-state-in-effect */

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, History } from "lucide-react";
import {
  buildIntakeChecklist,
  clearIntakeDraft,
  formatSavedAt,
  generatedCaseTitle,
  loadIntakeDraft,
  type IntakeDraft,
  type StorageLike,
} from "@/lib/intake-draft";
import { Surface } from "@/components/ui/app-primitives";

function browserStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Shown on the cases page when an unfinished new-case draft is saved on this
 * device. Says what still needs attention and links back to the form. Renders
 * nothing when there is no draft.
 */
export function SavedDraftCard({
  resumeHref = "/app/cases/new",
  storage,
  onDiscard,
}: {
  resumeHref?: string;
  storage?: StorageLike;
  onDiscard?: () => void;
}) {
  const [found, setFound] = useState<{ draft: IntakeDraft; savedAt: number | null } | null>(
    null,
  );

  useEffect(() => {
    const store = storage ?? browserStorage();
    setFound(store ? loadIntakeDraft(store) : null);
  }, [storage]);

  if (!found) return null;

  // Consent is never saved, so it is always still to do when a draft is reopened.
  const checklist = buildIntakeChecklist(found.draft, { consented: false });
  const name =
    generatedCaseTitle(found.draft) ||
    (found.draft.opposingPartyName.trim()
      ? `Dispute with ${found.draft.opposingPartyName.trim()}`
      : "Unfinished new case");

  function discard() {
    if (!window.confirm("Discard the saved draft? This cannot be undone.")) return;
    const store = storage ?? browserStorage();
    if (store) clearIntakeDraft(store);
    setFound(null);
    onDiscard?.();
  }

  return (
    <Surface tone="primary" className="p-0">
      <div
        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
        data-testid="saved-draft-card"
      >
        <div className="flex min-w-0 gap-3">
          <div className="mt-0.5 shrink-0 text-primary">
            <History className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <h2 className="break-words text-base font-semibold">
              Draft not started yet: {name}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Saved {formatSavedAt(found.savedAt)} on this device only.{" "}
              {checklist.attention.length === 0
                ? "Everything needed to start is filled in."
                : `Still needs attention: ${checklist.attention
                    .map((item) => item.label)
                    .join(", ")}.`}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={resumeHref}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
          >
            Resume draft <ArrowRight className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={discard}
            className="inline-flex h-9 items-center rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent focus:outline-none focus:ring-2 focus:ring-ring"
          >
            Discard
          </button>
        </div>
      </div>
    </Surface>
  );
}
