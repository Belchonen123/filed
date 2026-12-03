import { NextRequest } from "next/server";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { buildIcs } from "@/lib/ics";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const caseId = url.searchParams.get("caseId");
  if (!caseId) return new Response("missing caseId", { status: 400 });
  const convex = await getAuthedConvex();
  const id = caseId as Id<"cases">;
  const docket: any = await convex.query(api.dockets.getByCase, { caseId: id });
  const c: any = await convex.query(api.cases.get, { caseId: id });
  const h = docket?.hearings?.[0];
  if (!h) return new Response("no hearing scheduled", { status: 404 });
  const ics = buildIcs({
    uid: `${id}-hearing-${h.date}@filed`,
    startMs: h.date,
    durationMin: 60,
    title: `Court hearing — ${c?.title ?? "case"}`,
    description: `${h.type} at ${h.location}. Bring photo ID, all exhibits (3 copies each), and notes.`,
    location: h.location,
  });
  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="hearing-${id}.ics"`,
    },
  });
}
