import Link from "next/link";
import {
  ClipboardCheck,
  FileCheck2,
  FileText,
  MessageSquareText,
  Scale,
  Send,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    key: "start",
    title: "Start intake",
    body: "Pick the state and county, name the other side, enter the amount, then describe what happened.",
    href: "/app/cases/new",
    icon: MessageSquareText,
  },
  {
    key: "facts",
    title: "Answer questions",
    body: "The guided chat asks for missing dates, evidence, damages, and defendant details.",
    href: null,
    icon: ClipboardCheck,
  },
  {
    key: "evidence",
    title: "Add evidence",
    body: "Upload receipts, photos, contracts, messages, or other proof from the case workspace.",
    href: null,
    icon: Upload,
  },
  {
    key: "demand",
    title: "Send demand",
    body: "Review the demand letter, confirm the recipient address, attest, and mark it sent.",
    href: null,
    icon: Send,
  },
  {
    key: "file",
    title: "Prepare filing",
    body: "If the demand is ignored, review the DC-84 and cover sheet. Local MiFILE is demo-only until real EFM credentials exist.",
    href: null,
    icon: FileText,
  },
  {
    key: "serve",
    title: "Serve and track",
    body: "After a real filing, arrange service, track the docket, prepare for hearing, and record the result.",
    href: null,
    icon: Scale,
  },
  {
    key: "documents",
    title: "Review documents",
    body: "The Documents tab shows the latest generated packet and download links.",
    href: "/app/documents",
    icon: FileCheck2,
  },
];

export function WorkflowGuide({
  active,
  compact = false,
  caseId,
}: {
  active?: string;
  compact?: boolean;
  caseId?: string;
}) {
  const steps = STEPS.map((step) => {
    if (!caseId) return step;
    const caseLinks: Record<string, string> = {
      facts: `/app/cases/${caseId}/workshop`,
      evidence: `/app/cases/${caseId}/workshop`,
      demand: `/app/cases/${caseId}/demand`,
      file: `/app/cases/${caseId}/file`,
      serve: `/app/cases/${caseId}/service`,
    };
    return { ...step, href: caseLinks[step.key] ?? step.href };
  });

  return (
    <section className="rounded-lg border bg-card shadow-sm">
      <div className="border-b px-4 py-3">
        <div className="text-sm font-semibold">How Filed works</div>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Follow this order. The app drafts and organizes, but you review and
          approve before anything is used.
        </p>
      </div>
      <ol
        className={cn(
          "grid gap-0 divide-y",
          compact ? "md:grid-cols-2 md:divide-x md:divide-y-0" : "lg:grid-cols-7 lg:divide-x lg:divide-y-0",
        )}
      >
        {steps.map((step, index) => {
          const Icon = step.icon;
          const content = (
            <div
              className={cn(
                "h-full p-4 transition",
                active === step.key && "bg-accent/55",
                step.href && "hover:bg-accent/45",
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-xs font-semibold",
                    active === step.key
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground",
                  )}
                >
                  {index + 1}
                </span>
                <Icon className="h-4 w-4 text-primary" />
              </div>
              <div className="mt-3 text-sm font-semibold">{step.title}</div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {step.body}
              </p>
            </div>
          );

          return (
            <li key={step.key}>
              {step.href ? (
                <Link href={step.href} className="block h-full">
                  {content}
                </Link>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
