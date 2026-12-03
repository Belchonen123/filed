import { NextRequest, NextResponse } from "next/server";
import { anthropic, MODEL } from "@/lib/anthropic";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({ caseId: z.string(), text: z.string() });

const SYSTEM = `
Classify a defendant's response to a demand letter into one of:
- "settlement_offer" — defendant proposes payment / settlement
- "denial" — defendant denies the claim entirely
- "partial_acknowledgment" — defendant admits some but disputes other parts
- "request_for_info" — defendant asks for documentation before responding
- "ignored" — no real response (e.g. user reports silence)

Output pure JSON:
{
  "classification": one of the above,
  "summary": "2-3 sentence plain-English summary",
  "recommendedNextStep": "what the plaintiff should consider doing next, in 1-2 sentences",
  "settlementAmountCents": number | null
}
`;

export async function POST(req: NextRequest) {
  const { caseId, text } = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  const id = caseId as Id<"cases">;

  const resp = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 600,
    system: SYSTEM,
    messages: [{ role: "user", content: text }],
  });
  const out = resp.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n");
  let parsed: any;
  try {
    parsed = JSON.parse(out.match(/\{[\s\S]*\}/)?.[0] ?? out);
  } catch {
    return NextResponse.json({ error: "parse", raw: out }, { status: 500 });
  }
  await convex.mutation(api.correspondence.recordInbound, {
    caseId: id,
    channel: "in_app",
    summary: `${parsed.classification}: ${parsed.summary}`,
  });
  if (parsed.classification === "settlement_offer" || parsed.classification === "partial_acknowledgment") {
    await convex.mutation(api.cases.setStatus, { caseId: id, status: "demand_responded" });
  }
  return NextResponse.json(parsed);
}
