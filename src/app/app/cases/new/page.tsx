"use client";

import { useMemo } from "react";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "../../../../../convex/_generated/api";
import { track } from "@/lib/posthogClient";
import type { ClaimType } from "@/lib/jurisdictions";
import type { IntakeDraft } from "@/lib/intake-draft";
import {
  NewCaseForm,
  type ClaimTemplateOption,
  type StartResult,
} from "@/components/new-case-form";
import { WorkflowGuide } from "@/components/workflow-guide";

type CreatableClaimType = Exclude<ClaimType, "other">;

export default function NewCasePage() {
  const templates = useQuery(api.templates.list);
  const create = useMutation(api.cases.create);
  const router = useRouter();

  const options = useMemo<ClaimTemplateOption[] | undefined>(
    () =>
      templates?.map((template) => ({
        id: template._id,
        claimType: template.claimType,
        label: template.label,
        statuteOfLimitationsYears: template.statuteOfLimitationsYears,
      })),
    [templates],
  );

  async function classifyAndStart(
    draft: IntakeDraft,
    generatedTitle: string,
  ): Promise<StartResult> {
    const r = await fetch("/api/classify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ narrative: draft.narrative }),
    });
    const data = await r.json();
    if (!r.ok || data.error || !data.claimType) {
      return {
        error:
          data.error === "Overloaded" || data.type === "overloaded_error"
            ? "The AI classifier is overloaded. Save this draft or pick a category below."
            : "Could not classify this yet. Add dates, amounts, opposing party, and evidence details, or pick a category below.",
      };
    }
    const classified = { claimType: String(data.claimType), reason: data.reason };
    if (data.claimType === "other") return { classified };
    const id = await create({
      title: data.title || generatedTitle || draft.narrative.slice(0, 60),
      claimType: data.claimType as CreatableClaimType,
      preferredState: draft.preferredState,
      county: draft.county,
      opposingPartyName: clean(draft.opposingPartyName),
      targetDeadline: clean(draft.targetDeadline),
    });
    track("case_created", { claimType: data.claimType, via: "narrative" });
    router.push(
      `/app/cases/${id}/workshop?seed=${encodeURIComponent(draft.narrative)}`,
    );
    return { started: true, classified };
  }

  async function pickAndStart(
    draft: IntakeDraft,
    generatedTitle: string,
  ): Promise<StartResult> {
    const id = await create({
      title: generatedTitle,
      claimType: draft.claimType as CreatableClaimType,
      preferredState: draft.preferredState,
      county: draft.county,
      opposingPartyName: clean(draft.opposingPartyName),
      targetDeadline: clean(draft.targetDeadline),
    });
    track("case_created", { claimType: draft.claimType, via: "manual_pick" });
    router.push(`/app/cases/${id}/workshop`);
    return { started: true };
  }

  return (
    <NewCaseForm
      templates={options}
      onClassifyAndStart={classifyAndStart}
      onPickAndStart={pickAndStart}
      guide={<WorkflowGuide active="start" compact />}
    />
  );
}

function clean(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}
