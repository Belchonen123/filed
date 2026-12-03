import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { STAGES, STATUS_META, CaseStatus } from "./case-status";

export function Stepper({ status }: { status: CaseStatus }) {
  const current = STATUS_META[status].stepIndex;
  return (
    <ol className="flex items-center gap-1 overflow-x-auto py-1" aria-label="Case progress">
      {STAGES.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex min-w-fit items-center gap-1">
            <span
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-medium",
                done && "border-primary bg-primary text-primary-foreground",
                active && "border-primary/40 bg-primary/15 text-primary",
                !done && !active && "border-border bg-muted text-muted-foreground",
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span
              className={cn(
                "whitespace-nowrap text-xs",
                active ? "font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              {label}
            </span>
            {i < STAGES.length - 1 && (
              <span className="mx-1 h-px w-6 bg-border" aria-hidden />
            )}
          </li>
        );
      })}
    </ol>
  );
}
