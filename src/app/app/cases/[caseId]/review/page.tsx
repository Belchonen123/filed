"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "../../../../../../convex/_generated/api";
import { Id } from "../../../../../../convex/_generated/dataModel";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function ReviewPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = use(params);
  const id = caseId as Id<"cases">;
  const c = useQuery(api.cases.get, { caseId: id });
  const toggle = useMutation(api.causes.toggle);
  const setDefendants = useMutation(api.cases.setDefendants);
  const [triaging, setTriaging] = useState(false);
  const [summary, setSummary] = useState<string>("");

  // Auto-triage on first load if not yet triaged
  useEffect(() => {
    if (!c) return;
    if (!c.causesOfAction && !triaging) runTriage();
  }, [c?._id]);

  async function runTriage() {
    setTriaging(true);
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: id }),
      });
      const data = await res.json();
      setSummary(data.plainEnglishSummary ?? "");
    } finally {
      setTriaging(false);
    }
  }

  if (!c) return <div>Loading…</div>;

  const def = c.defendants?.[0];

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <Link href={`/app/cases/${id}`} className="text-xs text-muted-foreground hover:underline">
          ← {c.title}
        </Link>
        <h1 className="text-2xl font-semibold mt-1">Review your case</h1>
        <p className="text-sm text-muted-foreground mt-1">
          You make the decisions. We've mapped your facts to the legal elements — toggle which claims to include.
        </p>
      </div>

      {triaging && <div className="text-sm text-muted-foreground">Analyzing facts…</div>}
      {summary && (
        <div className="rounded-md border bg-accent p-4 text-sm">{summary}</div>
      )}

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Defendant
        </h2>
        <DefendantForm
          initial={def ?? deriveDefendantFromFacts(c)}
          onSave={(d) => setDefendants({ caseId: id, defendants: [d] })}
        />
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Causes of action
        </h2>
        <p className="text-xs text-muted-foreground mt-1 mb-3">
          We've flagged what looks viable. You decide what to claim.
        </p>
        <ul className="space-y-3">
          {(c.causesOfAction ?? []).map((coa: any) => (
            <li key={coa.key} className="rounded-md border p-4">
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={coa.selected}
                  onChange={(e) =>
                    toggle({ caseId: id, key: coa.key, selected: e.target.checked })
                  }
                  className="mt-1"
                />
                <div className="flex-1">
                  <div className="font-medium">
                    {coa.label}
                    {coa.statute && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        {coa.statute}
                      </span>
                    )}
                  </div>
                  <ul className="mt-2 space-y-1 text-xs">
                    {coa.elements?.map((el: any) => (
                      <li key={el.key} className="flex gap-2">
                        <span
                          className={`mt-0.5 inline-block h-1.5 w-1.5 rounded-full ${
                            el.status === "established"
                              ? "bg-green-500"
                              : el.status === "partial"
                              ? "bg-yellow-500"
                              : el.status === "contradicted"
                              ? "bg-red-500"
                              : "bg-muted-foreground/40"
                          }`}
                        />
                        <span>
                          <span className="font-medium">{el.label}</span>
                          {el.evidenceQuote && (
                            <span className="text-muted-foreground"> — "{el.evidenceQuote}"</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </label>
            </li>
          ))}
        </ul>
      </section>

      {c.damages && (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Estimated recovery
          </h2>
          <div className="mt-2 rounded-md border p-4">
            <div className="text-2xl font-semibold">
              {formatCurrency(c.damages.totalCents)}
            </div>
            <ul className="mt-3 text-sm space-y-1">
              {c.damages.breakdown.map((b: any, i: number) => (
                <li key={i} className="flex justify-between">
                  <span>
                    {b.label}{" "}
                    <span className="text-xs text-muted-foreground">({b.basis})</span>
                  </span>
                  <span>{formatCurrency(b.amountCents)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {c.jurisdiction && (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Court
          </h2>
          <div className="mt-2 text-sm">
            {c.jurisdiction.court} — {c.jurisdiction.division} ({c.jurisdiction.county} County)
          </div>
        </section>
      )}

      {c.statuteOfLimitations && (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Statute of limitations
          </h2>
          <div
            className={`mt-2 text-sm ${
              c.statuteOfLimitations.status === "expired"
                ? "text-red-600"
                : c.statuteOfLimitations.status === "warn"
                ? "text-yellow-600"
                : ""
            }`}
          >
            Deadline to file: {formatDate(c.statuteOfLimitations.deadline)} (
            {c.statuteOfLimitations.status})
          </div>
        </section>
      )}

      <div className="flex gap-3 pt-4">
        <button
          onClick={runTriage}
          disabled={triaging}
          className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
        >
          Re-run analysis
        </button>
        <Link
          href={`/app/cases/${id}/demand`}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Draft demand letter →
        </Link>
      </div>
    </div>
  );
}

// Pull whatever defendant info the intake gathered (via questions or web
// search) and shape it for the DefendantForm. Tries claim-type-specific keys
// first, then generic ones.
function deriveDefendantFromFacts(c: any) {
  const f = c?.facts?.fields ?? {};
  const NAME_KEYS = [
    "landlordName",
    "defendantName",
    "sellerName",
    "borrowerName",
    "otherDriverName",
    "businessName",
    "name",
  ];
  const ADDR_KEYS = [
    "landlordAddress",
    "defendantAddress",
    "sellerAddress",
    "borrowerAddress",
    "otherDriverAddress",
    "registeredAgentAddress",
    "address",
  ];
  const name = NAME_KEYS.map((k) => f[k]).find((v) => typeof v === "string" && v.trim());
  const addrStr = ADDR_KEYS.map((k) => f[k]).find((v) => typeof v === "string" && v.trim());
  if (!name && !addrStr) return undefined;
  return {
    kind: /inc|llc|corp|co\.|company|ltd/i.test(name ?? "") ? "business" : "individual",
    name: name ?? "",
    address: addrStr ? parseAddress(addrStr) : undefined,
  };
}

function parseAddress(s: string) {
  // Naive parser: "<street>, <city>, <ST> <ZIP>" with optional suite/etc.
  const cleaned = s.replace(/\s+/g, " ").trim();
  // Try: street, city, ST ZIP
  const m = cleaned.match(/^(.*?),\s*([^,]+),\s*([A-Z]{2})\s*(\d{5}(?:-\d{4})?)/);
  if (m) {
    return { line1: m[1].trim(), city: m[2].trim(), state: m[3], zip: m[4] };
  }
  // Fallback — put everything in line1 so user can fix.
  return { line1: cleaned, city: "", state: "MI", zip: "" };
}

function DefendantForm({
  initial,
  onSave,
}: {
  initial?: any;
  onSave: (d: any) => void;
}) {
  const [d, setD] = useState({
    kind: initial?.kind ?? "individual",
    name: initial?.name ?? "",
    line1: initial?.address?.line1 ?? "",
    line2: initial?.address?.line2 ?? "",
    city: initial?.address?.city ?? "",
    state: initial?.address?.state ?? "MI",
    zip: initial?.address?.zip ?? "",
  });

  // Re-sync when `initial` arrives asynchronously (e.g. facts loaded after first render).
  useEffect(() => {
    if (!initial) return;
    setD((prev) =>
      prev.name || prev.line1
        ? prev
        : {
            kind: initial.kind ?? "individual",
            name: initial.name ?? "",
            line1: initial.address?.line1 ?? "",
            line2: initial.address?.line2 ?? "",
            city: initial.address?.city ?? "",
            state: initial.address?.state ?? "MI",
            zip: initial.address?.zip ?? "",
          },
    );
  }, [initial?.name, initial?.address?.line1]);
  return (
    <div className="mt-2 grid gap-2 rounded-md border p-4">
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <input
          value={d.name}
          onChange={(e) => setD({ ...d, name: e.target.value })}
          placeholder="Full name / business name"
          className="rounded-md border bg-background px-3 py-2 text-sm"
        />
        <select
          value={d.kind}
          onChange={(e) => setD({ ...d, kind: e.target.value })}
          className="rounded-md border bg-background px-3 py-2 text-sm"
        >
          <option value="individual">Individual</option>
          <option value="business">Business</option>
        </select>
      </div>
      <input
        value={d.line1}
        onChange={(e) => setD({ ...d, line1: e.target.value })}
        placeholder="Street address"
        className="rounded-md border bg-background px-3 py-2 text-sm"
      />
      <div className="grid grid-cols-3 gap-2">
        <input
          value={d.city}
          onChange={(e) => setD({ ...d, city: e.target.value })}
          placeholder="City"
          className="rounded-md border bg-background px-3 py-2 text-sm"
        />
        <input
          value={d.state}
          onChange={(e) => setD({ ...d, state: e.target.value })}
          placeholder="State"
          className="rounded-md border bg-background px-3 py-2 text-sm"
        />
        <input
          value={d.zip}
          onChange={(e) => setD({ ...d, zip: e.target.value })}
          placeholder="ZIP"
          className="rounded-md border bg-background px-3 py-2 text-sm"
        />
      </div>
      <button
        onClick={() =>
          onSave({
            kind: d.kind,
            name: d.name,
            address: {
              line1: d.line1,
              line2: d.line2 || undefined,
              city: d.city,
              state: d.state,
              zip: d.zip,
            },
          })
        }
        className="self-start rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-accent"
      >
        Save defendant
      </button>
    </div>
  );
}
