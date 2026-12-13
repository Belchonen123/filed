import { AlertCircle, CheckCircle2, CircleDashed, ListChecks } from "lucide-react";
import type { ChecklistItem, IntakeChecklist } from "@/lib/intake-draft";
import { cn } from "@/lib/utils";

const STATUS_WORD: Record<ChecklistItem["status"], string> = {
  done: "Done",
  attention: "Needs attention",
  optional: "Optional",
};

/**
 * The live checklist beside the new-case form. Each line says in words whether
 * the input is done, optional or still needs attention; a line that needs
 * attention is a button that moves the cursor to that input.
 */
export function IntakeChecklistCard({
  checklist,
  onGoTo,
  draftStatus,
}: {
  checklist: IntakeChecklist;
  onGoTo: (item: ChecklistItem) => void;
  /** One line about the saved copy, for example "Draft saved today at 9:14 PM." */
  draftStatus?: string;
}) {
  const { items, requiredDone, requiredTotal, ready, attention } = checklist;
  return (
    <section
      aria-labelledby="intake-checklist-heading"
      data-testid="intake-checklist"
      data-ready={ready ? "true" : "false"}
      className="rounded-lg border bg-card p-4 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <div className="rounded-md bg-accent p-2 text-primary">
          <ListChecks className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="intake-checklist-heading" className="font-semibold">
            Before you start
          </h2>
          <p
            className="mt-1 text-sm text-muted-foreground"
            role="status"
            aria-live="polite"
            data-testid="intake-checklist-summary"
          >
            {ready
              ? "Everything needed to start is filled in."
              : `${requiredDone} of ${requiredTotal} needed inputs are ready. ${attention.length} still need${attention.length === 1 ? "s" : ""} attention.`}
          </p>
          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
            aria-hidden
          >
            <div
              className={cn("h-full rounded-full", ready ? "bg-success" : "bg-primary")}
              style={{ width: `${Math.round((requiredDone / requiredTotal) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {items.map((item) => {
          const body = (
            <>
              <span className="mt-0.5 shrink-0">
                {item.status === "done" ? (
                  <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
                ) : item.status === "attention" ? (
                  <AlertCircle className="h-4 w-4 text-warning-foreground" aria-hidden />
                ) : (
                  <CircleDashed className="h-4 w-4 text-muted-foreground" aria-hidden />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-sm font-medium">{item.label}</span>
                  <span
                    className={cn(
                      "text-xs font-medium",
                      item.status === "attention"
                        ? "text-warning-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {STATUS_WORD[item.status]}
                  </span>
                </span>
                <span className="mt-0.5 block break-words text-xs leading-relaxed text-muted-foreground">
                  {item.detail}
                </span>
              </span>
            </>
          );
          return (
            <li key={item.id} data-item={item.id} data-status={item.status}>
              {item.status === "attention" ? (
                <button
                  type="button"
                  onClick={() => onGoTo(item)}
                  className="flex w-full gap-2 rounded-md border border-warning/60 bg-warning/15 p-2.5 text-left transition hover:bg-warning/25 focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {body}
                </button>
              ) : (
                <div className="flex gap-2 rounded-md border border-transparent p-2.5">
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <p className="mt-3 border-t pt-3 text-xs leading-relaxed text-muted-foreground">
        After you start, the guided chat opens. Documents move to review before
        use.
      </p>
      {draftStatus && (
        <p
          className="mt-2 text-xs leading-relaxed text-muted-foreground"
          data-testid="intake-draft-status"
        >
          {draftStatus}
        </p>
      )}
    </section>
  );
}
