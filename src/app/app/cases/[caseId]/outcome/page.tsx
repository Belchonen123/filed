"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { use, useState } from "react";
import { Archive, FileText } from "lucide-react";
import { api } from "../../../../../../convex/_generated/api";
import { Id } from "../../../../../../convex/_generated/dataModel";
import { formatCurrency } from "@/lib/utils";
import {
  Button,
  FieldLabel,
  PageHeader,
  Surface,
  TextArea,
  TextInput,
} from "@/components/ui/app-primitives";

export default function OutcomePage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = use(params);
  const id = caseId as Id<"cases">;
  const c = useQuery(api.cases.get, { caseId: id });
  const record = useMutation(api.outcomes.record);
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [garn, setGarn] = useState({
    kind: "non_periodic",
    garnisheeName: "",
    line1: "",
    city: "",
    state: "MI",
    zip: "",
  });
  const [garnDocId, setGarnDocId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(outcome: "settled" | "judgment" | "lost" | "closed") {
    const cents = amount ? Math.round(parseFloat(amount) * 100) : undefined;
    await record({ caseId: id, outcome, amountAwardedCents: cents, notes });
  }

  async function generateGarnishment() {
    setBusy(true);
    try {
      const r = await fetch("/api/post-judgment/garnishment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          caseId: id,
          kind: garn.kind,
          garnisheeName: garn.garnisheeName,
          garnisheeAddress: [garn.line1, `${garn.city}, ${garn.state} ${garn.zip}`],
        }),
      });
      const data = await r.json();
      setGarnDocId(data.documentId);
    } finally {
      setBusy(false);
    }
  }

  if (!c) return <div className="text-sm text-muted-foreground">Loading...</div>;

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        backHref={`/app/cases/${id}`}
        backLabel={c.title}
        eyebrow="Outcome"
        title="Record the result"
        description="What happened at the hearing? Record it to unlock the right next steps."
      />

      <Surface className="space-y-3">
        <Field
          label="Amount awarded / settled (optional)"
          value={amount}
          onChange={setAmount}
          placeholder="0.00"
        />
        <div className="space-y-1">
          <FieldLabel>Notes</FieldLabel>
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => save("settled")}>
            Settled
          </Button>
          <Button onClick={() => save("judgment")}>Judgment in my favor</Button>
          <Button variant="secondary" onClick={() => save("lost")}>
            Lost
          </Button>
          <Button variant="secondary" onClick={() => save("closed")}>
            Close case
          </Button>
        </div>
      </Surface>

      {c.status === "judgment" && (
        <Surface className="space-y-3">
          <div className="text-sm font-semibold">Collect on the judgment</div>
          <p className="text-xs text-muted-foreground">
            Awarded: {c.damages ? formatCurrency(c.damages.totalCents) : "not calculated"}.
            Defendant has not paid? Generate a writ of garnishment.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={garn.kind}
              onChange={(e) => setGarn({ ...garn, kind: e.target.value })}
              className="h-10 rounded-md border bg-background px-3 text-sm"
            >
              <option value="non_periodic">Non-periodic (bank account)</option>
              <option value="periodic">Periodic (wages)</option>
            </select>
            <TextInput
              value={garn.garnisheeName}
              onChange={(e) => setGarn({ ...garn, garnisheeName: e.target.value })}
              placeholder="Bank or employer name"
            />
          </div>
          <TextInput
            value={garn.line1}
            onChange={(e) => setGarn({ ...garn, line1: e.target.value })}
            placeholder="Garnishee address"
          />
          <div className="grid grid-cols-3 gap-2">
            <TextInput value={garn.city} onChange={(e) => setGarn({ ...garn, city: e.target.value })} placeholder="City" />
            <TextInput value={garn.state} onChange={(e) => setGarn({ ...garn, state: e.target.value })} placeholder="State" />
            <TextInput value={garn.zip} onChange={(e) => setGarn({ ...garn, zip: e.target.value })} placeholder="ZIP" />
          </div>
          <Button
            onClick={generateGarnishment}
            disabled={busy || !garn.garnisheeName}
            loading={busy}
          >
            <FileText className="h-4 w-4" />
            Generate writ of garnishment
          </Button>
          {garnDocId && <div className="text-xs text-success">Generated. See Documents.</div>}
        </Surface>
      )}

      <Link href={`/app/cases/${id}/archive`} className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
        <Archive className="h-4 w-4" />
        Export full case archive
      </Link>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1">
      <FieldLabel>{label}</FieldLabel>
      <TextInput
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}
