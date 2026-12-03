import { NextRequest, NextResponse } from "next/server";
import { getAuthedConvex } from "@/lib/convexServer";
import { ConvexHttpClient } from "convex/browser";
import { api, internal } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { adapterFor } from "@/lib/docket/adapters";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({ caseId: z.string() });

export async function POST(req: NextRequest) {
  const { caseId } = Body.parse(await req.json());
  // Cron path won't have a Clerk session, so fall back to anonymous client
  // for read of public case data. For dev we accept either.
  const convex = await getAuthedConvex().catch(
    () => new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!),
  );
  const id = caseId as Id<"cases">;
  const c: any = await convex.query(api.cases.get, { caseId: id });
  if (!c || !c.fileNumber) {
    return NextResponse.json({ skipped: "no file number" });
  }
  const adapter = adapterFor(c.jurisdiction?.county);
  if (!adapter) return NextResponse.json({ skipped: "no adapter" });
  const snap = await adapter.fetch(c.fileNumber);

  const existing: any = await convex.query(api.dockets.getByCase, { caseId: id });
  const knownDescriptions = new Set(
    (existing?.events ?? []).map((e: any) => `${e.ts}|${e.description}`),
  );
  const knownHearingKey = new Set(
    (existing?.hearings ?? []).map((h: any) => `${h.date}|${h.type}`),
  );
  const newEvents = snap.events.filter(
    (e) => !knownDescriptions.has(`${e.ts}|${e.description}`),
  );
  const newHearings = snap.hearings.filter(
    (h) => !knownHearingKey.has(`${h.date}|${h.type}`),
  );

  if (newEvents.length || newHearings.length) {
    await (convex as any).mutation(internal.dockets.recordNewEvents, {
      caseId: id,
      newEvents,
      newHearings,
    });
  }
  return NextResponse.json({ newEvents: newEvents.length, newHearings: newHearings.length });
}
