import { NextRequest, NextResponse } from "next/server";
import { anthropic, MODEL } from "@/lib/anthropic";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({
  caseId: z.string(),
  transcript: z.array(z.object({ role: z.enum(["user", "agent"]), text: z.string() })),
});

const SYSTEM = `
You are a litigation coach scoring a Michigan small-claims hearing rehearsal. The user is the plaintiff (pro se). Score honestly. No flattery.

Rubric (each 0-5):
- elementsStated: did the user articulate each legal element of their claim?
- evidenceCited: did the user reference specific evidence (dates, documents, photos)?
- damagesJustified: did the user explain how the damages number is calculated?
- responseToDefense: did the user respond directly to defense arguments without getting derailed?
- composure: tone, brevity, judge-friendliness

Output pure JSON:
{
  "scores": { "elementsStated": n, "evidenceCited": n, "damagesJustified": n, "responseToDefense": n, "composure": n },
  "topWin": "one specific moment the user did well",
  "topGap": "the single most important thing to fix before the real hearing",
  "drills": ["3-5 concrete things to practice or prepare"]
}
`;

export async function POST(req: NextRequest) {
  const { caseId, transcript } = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  const c: any = await convex.query(api.cases.get, { caseId: caseId as Id<"cases"> });
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  const ctx = `Case: ${c.title} (${c.claimType}). Claims: ${(c.causesOfAction ?? [])
    .filter((x: any) => x.selected)
    .map((x: any) => x.label)
    .join("; ")}. Damages $${(c.damages?.totalCents ?? 0) / 100}.`;
  const convo = transcript
    .map((t) => `${t.role === "user" ? "PLAINTIFF" : "OPPOSING"}: ${t.text}`)
    .join("\n");
  const resp = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 900,
    system: SYSTEM,
    messages: [{ role: "user", content: `${ctx}\n\nRehearsal transcript:\n${convo}` }],
  });
  const out = resp.content
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text)
    .join("\n");
  try {
    return NextResponse.json(JSON.parse(out.match(/\{[\s\S]*\}/)?.[0] ?? out));
  } catch {
    return NextResponse.json({ error: "parse", raw: out }, { status: 500 });
  }
}
