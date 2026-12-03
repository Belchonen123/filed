import { NextRequest, NextResponse } from "next/server";
import { anthropic, MODEL } from "@/lib/anthropic";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { z } from "zod";

export const runtime = "nodejs";

const Body = z.object({
  caseId: z.string(),
  persona: z.enum(["judge", "defendant_pro_se", "defendant_counsel"]),
  history: z
    .array(z.object({ role: z.enum(["user", "agent"]), text: z.string() }))
    .default([]),
  userMessage: z.string(),
});

const PERSONAS = {
  judge: `You are a calm, procedural Michigan district court judge in small claims. Your job: keep the plaintiff on track. Ask targeted questions: "Plaintiff, what is the basis for your damages calculation?" "Do you have evidence of the forwarding address?" Cut off rambling politely. Never decide the case; just push for elements + evidence. 1-2 sentences per turn.`,
  defendant_pro_se: `You are the pro-se defendant. Scattered, emotional, sometimes irrelevant. Make weak arguments mixed with personal attacks. The plaintiff is practicing not getting derailed — do NOT concede, but do NOT make sophisticated legal arguments. 1-3 sentences per turn.`,
  defendant_counsel: `You are an experienced defense attorney for the defendant. Sharp, professional, raises legitimate objections (hearsay, lack of foundation, statute of limitations, parol evidence). The plaintiff must respond or concede. 1-2 sentences per turn.`,
};

export async function POST(req: NextRequest) {
  const { caseId, persona, history, userMessage } = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  const id = caseId as Id<"cases">;
  const c: any = await convex.query(api.cases.get, { caseId: id });
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });

  const caseContext = `
Case type: ${c.claimType}
Selected causes: ${(c.causesOfAction ?? []).filter((x: any) => x.selected).map((x: any) => x.label).join("; ")}
Damages claimed: $${(c.damages?.totalCents ?? 0) / 100}
Key facts: ${JSON.stringify(c.facts?.fields ?? {}, null, 2)}
`;

  const resp = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 400,
    system: `${PERSONAS[persona]}\n\nCase context (you know what the plaintiff is claiming):\n${caseContext}`,
    messages: [
      ...history.map((h) => ({
        role: (h.role === "user" ? "user" : "assistant") as "user" | "assistant",
        content: h.text,
      })),
      { role: "user", content: userMessage },
    ],
  });

  const text = resp.content
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text)
    .join("\n");

  return NextResponse.json({ text });
}
