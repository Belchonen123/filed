"use client";

import { useQuery } from "convex/react";
import { use, useState } from "react";
import { Mail, MapPin, ShieldCheck, Truck } from "lucide-react";
import { api } from "../../../../../../convex/_generated/api";
import { Id } from "../../../../../../convex/_generated/dataModel";
import {
  Button,
  EmptyState,
  PageHeader,
  SectionTitle,
  Surface,
} from "@/components/ui/app-primitives";

const VENDOR_LABEL: Record<string, string> = {
  abc_legal: "Process server (ABC Legal)",
  court_clerk: "Court clerk certified mail",
  self_served: "Self-served",
};

export default function ServicePage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = use(params);
  const id = caseId as Id<"cases">;
  const c = useQuery(api.cases.get, { caseId: id });
  const orders = useQuery(api.service.listByCase, { caseId: id });
  const [busy, setBusy] = useState(false);

  async function order(vendor: "abc_legal" | "court_clerk" | "self_served", rush = false) {
    setBusy(true);
    try {
      await fetch("/api/service", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: id, defendantIndex: 0, vendor, rush }),
      });
    } finally {
      setBusy(false);
    }
  }

  if (!c) return <div className="text-sm text-muted-foreground">Loading...</div>;
  const def = c.defendants?.[0];

  return (
    <div className="space-y-6">
      <PageHeader
        backHref={`/app/cases/${id}`}
        backLabel={c.title}
        eyebrow="Service"
        title="Service of process"
        description="The defendant must be formally notified. Choose a service method based on speed, cost, and reliability."
      />

      {def && (
        <Surface>
          <div className="flex gap-3 text-sm">
            <MapPin className="mt-0.5 h-4 w-4 text-primary" />
            <div>
              <div className="font-semibold">{def.name}</div>
              {def.address && (
                <div className="mt-1 text-muted-foreground">
                  {def.address.line1}
                  {def.address.line2 && `, ${def.address.line2}`},{" "}
                  {def.address.city}, {def.address.state} {def.address.zip}
                </div>
              )}
            </div>
          </div>
        </Surface>
      )}

      <div className="grid gap-3 md:grid-cols-3">
        <ServiceOption
          icon={<Mail className="h-4 w-4" />}
          title="Court clerk by mail"
          desc="Lowest cost. Best for cooperative defendants when certified mail is acceptable."
          cta="Use court clerk"
          onClick={() => order("court_clerk")}
          busy={busy}
        />
        <ServiceOption
          icon={<Truck className="h-4 w-4" />}
          title="Process server"
          desc="Personal service through ABC Legal. Useful for evasive defendants and registered agents."
          cta="Order process server"
          onClick={() => order("abc_legal", false)}
          busy={busy}
          primary
        />
        <ServiceOption
          icon={<ShieldCheck className="h-4 w-4" />}
          title="Self-served"
          desc="You arrange a third party, then upload the proof or affidavit of service."
          cta="I'll handle it"
          onClick={() => order("self_served")}
          busy={busy}
        />
      </div>

      <Surface>
        <SectionTitle>Service orders</SectionTitle>
        {!orders || orders.length === 0 ? (
          <EmptyState
            title="No service orders yet"
            description="Pick a service method above when you are ready to notify the defendant."
          />
        ) : (
          <ul className="mt-4 divide-y rounded-md border">
            {orders.map((o) => (
              <li key={o._id} className="p-3 text-sm">
                <div className="font-medium">{VENDOR_LABEL[o.vendor]}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {o.status}
                  {o.notes && ` - ${o.notes}`}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Surface>
    </div>
  );
}

function ServiceOption({
  icon,
  title,
  desc,
  cta,
  onClick,
  busy,
  primary,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  cta: string;
  onClick: () => void;
  busy: boolean;
  primary?: boolean;
}) {
  return (
    <Surface className={primary ? "border-primary/40 bg-accent/50" : ""}>
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-2 font-semibold">
          <span className="text-primary">{icon}</span>
          {title}
        </div>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
          {desc}
        </p>
        <Button
          onClick={onClick}
          disabled={busy}
          className="mt-4 w-full"
          variant={primary ? "primary" : "secondary"}
        >
          {cta}
        </Button>
      </div>
    </Surface>
  );
}
