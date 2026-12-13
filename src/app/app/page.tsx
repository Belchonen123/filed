"use client";

import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowRight,
  Archive,
  Copy,
  Edit3,
  FileText,
  FolderOpen,
  MoreVertical,
  PlusCircle,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { STATUS_META, CaseStatus } from "@/components/case-status";
import { getClaimTypeLabel } from "@/lib/jurisdictions";
import { WorkflowGuide } from "@/components/workflow-guide";
import { SavedDraftCard } from "@/components/saved-draft-card";
import {
  EmptyState,
  LoadingRows,
  PageHeader,
  PrimaryLink,
  Surface,
} from "@/components/ui/app-primitives";

export default function CasesPage() {
  const cases = useQuery(api.cases.list);
  const removeCase = useMutation(api.cases.remove);
  const archiveCase = useMutation(api.cases.archive);
  const duplicateCase = useMutation(api.cases.duplicate);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Your cases"
        description="Track every dispute from first intake through demand, filing, service, hearing prep, and outcome."
        action={
          <PrimaryLink href="/app/cases/new">
            <PlusCircle className="h-4 w-4" />
            New case
          </PrimaryLink>
        }
      />

      <WorkflowGuide active="start" />

      <SavedDraftCard />

      {cases === undefined ? (
        <LoadingRows rows={3} />
      ) : cases.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-5 w-5" />}
          title="No cases yet"
          description="Start with a short description of what happened. Filed will classify the claim type and open the guided intake."
          action={
            <PrimaryLink href="/app/cases/new">
              Start a case <ArrowRight className="h-4 w-4" />
            </PrimaryLink>
          }
        />
      ) : (
        <div className="grid gap-3">
          {cases.map((c) => {
            const meta = STATUS_META[c.status as CaseStatus];
            return (
              <Surface key={c._id} className="p-0 transition hover:border-primary/30">
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <Link
                    href={`/app/cases/${c._id}`}
                    className="group min-w-0 flex-1"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-semibold group-hover:text-primary">
                        {c.title}
                      </h2>
                      <Badge tone={meta?.tone ?? "neutral"}>
                        {meta?.label ?? c.status}
                      </Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>{getClaimTypeLabel(c.claimType)}</span>
                      <span>{c.preferredState ?? "MI"}</span>
                      {c.county && <span>{c.county} County</span>}
                      <span>Started {formatDate(c._creationTime)}</span>
                      {c.damages && (
                        <span>{formatCurrency(c.damages.totalCents)} claimed</span>
                      )}
                      {c.fileNumber && (
                        <span className="font-mono">{c.fileNumber}</span>
                      )}
                    </div>
                    <div className="mt-3 text-xs text-muted-foreground">
                      Next: {c.lastRecommendedAction ?? meta?.label ?? "Open case"}
                    </div>
                  </Link>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/app/cases/${c._id}`}
                      className="inline-flex h-9 items-center gap-2 rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent"
                    >
                      Open <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      href={`/app/cases/${c._id}/review`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border text-muted-foreground hover:bg-accent"
                      aria-label={`Edit ${c.title}`}
                      title="Edit case"
                    >
                      <Edit3 className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        const newId = await duplicateCase({
                          caseId: c._id as Id<"cases">,
                        });
                        toast.success(`Duplicated "${c.title}"`);
                        window.location.href = `/app/cases/${newId}`;
                      }}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border text-muted-foreground hover:bg-accent"
                      aria-label={`Duplicate ${c.title}`}
                      title="Duplicate case"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!confirm(`Archive "${c.title}"? You can keep records without showing it on the active dashboard.`)) {
                          return;
                        }
                        await archiveCase({ caseId: c._id as Id<"cases"> });
                        toast.success(`Archived "${c.title}"`);
                      }}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border text-muted-foreground hover:bg-accent"
                      aria-label={`Archive ${c.title}`}
                      title="Archive case"
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          !confirm(
                            `Delete "${c.title}"? This removes all documents attached to this case.`,
                          )
                        ) {
                          return;
                        }
                        await removeCase({ caseId: c._id as Id<"cases"> });
                        toast.success(`Deleted "${c.title}"`);
                      }}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Delete ${c.title}`}
                      title="Delete case"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </Surface>
            );
          })}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        <QuickLink
          href="/app/documents"
          icon={<FileText className="h-4 w-4" />}
          title="Documents"
          body="Review generated PDFs, exhibits, and archives."
        />
        <QuickLink
          href="/app/cases/new"
          icon={<PlusCircle className="h-4 w-4" />}
          title="New intake"
          body="Create a case from a narrative or category."
        />
        <QuickLink
          href="/app/settings"
          icon={<MoreVertical className="h-4 w-4" />}
          title="Profile"
          body="Keep plaintiff details ready for letters and forms."
        />
      </div>
    </div>
  );
}

function QuickLink({
  href,
  icon,
  title,
  body,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <Link href={href} className="block">
      <Surface className="h-full transition hover:border-primary/30 hover:bg-accent/35">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="text-primary">{icon}</span>
          {title}
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
      </Surface>
    </Link>
  );
}
