"use client";

import { useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

function ReferralForm() {
  const request = useMutation(api.referrals.request);
  const sp = useSearchParams();
  const [reason, setReason] = useState(sp.get("reason") ?? "");
  const [summary, setSummary] = useState(sp.get("summary") ?? "");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  // If query params change after mount (e.g. coming back), sync.
  useEffect(() => {
    if (sp.get("reason")) setReason(sp.get("reason")!);
    if (sp.get("summary")) setSummary(sp.get("summary")!);
  }, [sp]);

  async function submit() {
    setBusy(true);
    try {
      await request({ reason, summary });
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-semibold">Request an attorney referral</h1>
      <p className="text-sm text-muted-foreground">
        We'll route you to a Michigan-licensed attorney from our partner network. No fee to you — the partner pays a referral fee.
      </p>
      {sent ? (
        <div className="rounded-md border bg-accent p-4 text-sm">
          Request received. A partner will reach out within 1 business day.
        </div>
      ) : (
        <>
          <div>
            <label className="text-sm font-medium">One-line reason</label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Bouncer assault — personal injury, likely above small-claims cap"
              className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-sm font-medium">What's going on?</label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Tell the attorney what happened, when, who's involved, and what you've tried so far."
              rows={6}
              className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={submit}
            disabled={!reason || !summary || busy}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            {busy ? "Sending…" : "Send request"}
          </button>
        </>
      )}
    </div>
  );
}

export default function ReferralPage() {
  return (
    <Suspense fallback={<div>Loading…</div>}>
      <ReferralForm />
    </Suspense>
  );
}
