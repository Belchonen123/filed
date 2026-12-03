"use client";

import Link from "next/link";
import { useState } from "react";

const STEPS = [
  {
    title: "What Filed does",
    body: "You describe what happened. Filed maps your facts to Michigan law, drafts a demand letter, and — if ignored — drafts and files the complaint, arranges service, and preps you for the hearing.",
  },
  {
    title: "What you do",
    body: "Talk for ten minutes. Review every document. Sign every document. You are the plaintiff. Filed is your prep tool, not your lawyer.",
  },
  {
    title: "Hard limits in v1",
    body: "Michigan small claims only (≤ $7,000). No family, criminal, employment discrimination, or federal claims. If your case profile suggests you need an attorney, we'll route you to one.",
  },
  {
    title: "Pricing",
    body: "$39 for a demand letter (refunded toward filing if ignored). $199 for a full case through hearing. Filing/service fees pass through at cost.",
  },
];

export default function Welcome() {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <div className="max-w-xl mx-auto">
      <div className="rounded-md border p-6 space-y-3">
        <div className="text-xs text-muted-foreground">
          {i + 1} of {STEPS.length}
        </div>
        <h1 className="text-2xl font-semibold">{step.title}</h1>
        <p className="text-sm">{step.body}</p>
        <div className="flex justify-between pt-2">
          <button
            onClick={() => setI(Math.max(0, i - 1))}
            disabled={i === 0}
            className="text-sm text-muted-foreground hover:text-foreground disabled:opacity-30"
          >
            Back
          </button>
          {last ? (
            <Link
              href="/app/cases/new"
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              Start a case
            </Link>
          ) : (
            <button
              onClick={() => setI(i + 1)}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              Next
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
