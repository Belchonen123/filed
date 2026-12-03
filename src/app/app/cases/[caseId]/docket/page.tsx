"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { use, useState } from "react";
import { CalendarPlus, RefreshCw } from "lucide-react";
import { api } from "../../../../../../convex/_generated/api";
import { Id } from "../../../../../../convex/_generated/dataModel";
import { formatDate } from "@/lib/utils";
import {
  Button,
  EmptyState,
  PageHeader,
  SectionTitle,
  Surface,
  TextInput,
} from "@/components/ui/app-primitives";

export default function DocketPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = use(params);
  const id = caseId as Id<"cases">;
  const c = useQuery(api.cases.get, { caseId: id });
  const d = useQuery(api.dockets.getByCase, { caseId: id });
  const [refreshing, setRefreshing] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [hd, setHd] = useState({
    date: "",
    time: "9:00 AM",
    location: "",
    type: "Pretrial conference",
  });

  async function refresh() {
    setRefreshing(true);
    try {
      await fetch("/api/docket/refresh", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId: id }),
      });
    } finally {
      setRefreshing(false);
    }
  }

  async function addHearing() {
    const ts = Date.parse(hd.date);
    if (!isFinite(ts) || !hd.location) return;
    await fetch("/api/docket/manual", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        caseId: id,
        events: [...(d?.events ?? [])],
        hearings: [
          ...(d?.hearings ?? []),
          { date: ts, time: hd.time, location: hd.location, type: hd.type },
        ],
      }),
    });
    setManualOpen(false);
  }

  if (!c) return <div className="text-sm text-muted-foreground">Loading...</div>;

  return (
    <div className="space-y-6">
      <PageHeader
        backHref={`/app/cases/${id}`}
        backLabel={c.title}
        eyebrow="Court tracking"
        title="Docket"
        description={`${c.fileNumber ? `Case ${c.fileNumber}. ` : ""}${
          c.jurisdiction?.court ?? "Court events and hearings"
        }`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={refresh}
              disabled={refreshing}
              loading={refreshing}
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button variant="secondary" onClick={() => setManualOpen((v) => !v)}>
              <CalendarPlus className="h-4 w-4" />
              Add hearing
            </Button>
          </div>
        }
      />

      {manualOpen && (
        <Surface className="grid gap-2">
          <TextInput
            type="datetime-local"
            value={hd.date}
            onChange={(e) => setHd({ ...hd, date: e.target.value })}
          />
          <TextInput
            value={hd.location}
            onChange={(e) => setHd({ ...hd, location: e.target.value })}
            placeholder="Courtroom / address"
          />
          <TextInput
            value={hd.type}
            onChange={(e) => setHd({ ...hd, type: e.target.value })}
            placeholder="Type"
          />
          <Button onClick={addHearing} className="self-start">
            Add hearing
          </Button>
        </Surface>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Surface>
          <SectionTitle>Hearings</SectionTitle>
          {!d?.hearings?.length ? (
            <EmptyState
              title="No hearings scheduled"
              description="Refresh from court or add a hearing manually when you receive notice."
            />
          ) : (
            <ul className="mt-4 divide-y rounded-md border">
              {d.hearings.map((h, i) => (
                <li key={i} className="p-3 text-sm">
                  <div className="font-medium">{h.type}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {formatDate(h.date)} - {h.time} - {h.location}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs">
                    <a href={`/api/hearing/ics?caseId=${id}`} className="font-medium text-primary hover:underline">
                      Add to calendar
                    </a>
                    <Link href={`/app/cases/${id}/prep`} className="font-medium text-primary hover:underline">
                      Rehearse
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Surface>

        <Surface>
          <SectionTitle>Events</SectionTitle>
          {!d?.events?.length ? (
            <EmptyState
              title="No docket events yet"
              description="Court activity will appear here after refreshes or manual updates."
            />
          ) : (
            <ul className="mt-4 divide-y rounded-md border">
              {d.events.map((e, i) => (
                <li key={i} className="p-3 text-sm">
                  <div>{e.description}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {formatDate(e.ts)} - {e.source}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Surface>
      </div>
    </div>
  );
}
