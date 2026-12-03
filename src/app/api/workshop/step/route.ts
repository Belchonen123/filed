import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({
  caseId: z.string(),
  userMessage: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const { caseId, userMessage } = Body.parse(await req.json());
  const base = req.nextUrl.origin;
  const cookie = req.headers.get("cookie") ?? "";

  async function fwd(path: string, body: any) {
    let r: Response;
    try {
      r = await fetch(`${base}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify(body),
      });
    } catch (e: any) {
      return { ok: false, status: 0, data: { error: `network: ${e?.message ?? e}`, path } };
    }
    const text = await r.text();
    let data: any = {};
    try {
      data = text ? JSON.parse(text) : { error: `empty_body_${r.status}`, path };
    } catch {
      data = { error: `non_json_${r.status}`, raw: text.slice(0, 200), path };
    }
    if (!r.ok && !data.error) data.error = `http_${r.status}`;
    if (!r.ok && !data.path) data.path = path;
    return { ok: r.ok, status: r.status, data };
  }

  // 1. Intake step.
  let intake = await fwd("/api/intake", { caseId, userMessage });
  if (!intake.ok) {
    return NextResponse.json(
      {
        stage: "error",
        agentMessage:
          "I hit an error reading your message. Open DevTools → Network for details, or try again.",
        error: intake.data,
      },
      { status: 200 },
    );
  }

  // 2. If intake requested a web search, run it and feed result back.
  if (intake.data.searchRequest?.query) {
    const sr = intake.data.searchRequest;
    const lookup = await fwd("/api/lookup", { query: sr.query, kind: sr.kind ?? "general" });
    const lookupSummary = lookup.ok
      ? `[Web search result for "${sr.query}"]\n${lookup.data.text}${
          lookup.data.citations?.length
            ? `\nSources: ${lookup.data.citations.slice(0, 3).join(" ")}`
            : ""
        }`
      : `[Web search failed: ${lookup.data.error}]`;
    // Re-call intake as if the user pasted the findings.
    intake = await fwd("/api/intake", { caseId, userMessage: lookupSummary });
    if (!intake.ok) {
      return NextResponse.json(
        { stage: "error", error: intake.data, agentMessage: "Search succeeded but follow-up failed." },
        { status: 200 },
      );
    }
  }

  if (!intake.data.complete) {
    return NextResponse.json({ stage: "intake", ...intake.data });
  }

  // 3. Intake complete → triage + demand.
  const triage = await fwd("/api/triage", { caseId });
  const demand = await fwd("/api/draft/demand", { caseId });

  return NextResponse.json({
    stage: "ready",
    agentMessage:
      intake.data.agentMessage ||
      "I have enough to put your case together. Draft demand letter and case summary are ready on the right — review them when you're ready.",
    triage: triage.data,
    demand: demand.data,
    warnings: [
      ...(!triage.ok ? [{ step: "triage", error: triage.data }] : []),
      ...(!demand.ok ? [{ step: "demand", error: demand.data }] : []),
    ],
  });
}
