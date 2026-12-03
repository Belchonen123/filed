import { NextRequest, NextResponse } from "next/server";
import { callModel, withRetry } from "@/lib/anthropic";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({ narrative: z.string().min(5) });

const SYSTEM = `
You are a Michigan small-claims intake classifier. Given a person's free-form description of what happened to them, output the single most likely claim type from this list:

- "deposit" — landlord kept security deposit, deposit dispute
- "contractor" — unpaid work, breach of service contract (plaintiff is the worker who wasn't paid OR a customer suing a contractor for bad work — both go here)
- "goods" — bought something that wasn't delivered, was damaged, wrong item, consumer-goods dispute
- "loan" — lent money to someone who hasn't paid back, personal loan
- "auto_damage" — car accident, vehicle damage from another driver
- "other" — doesn't fit any of the above, or the amount is over $7,000

Also extract a short case title (under 8 words, no quotes) summarizing the situation.

OUTPUT pure JSON only:
{ "claimType": "deposit"|"contractor"|"goods"|"loan"|"auto_damage"|"other", "title": string, "confidence": 0-1, "reason": "1-sentence why" }
`;

export async function POST(req: NextRequest) {
  const { narrative } = Body.parse(await req.json());
  try {
    const resp = await withRetry((model) =>
      callModel({
        model,
        max_tokens: 400,
        system: SYSTEM,
        messages: [{ role: "user", content: narrative }],
      }),
    );
    const text = resp.content
      .filter((b: any) => b.type === "text")
      .map((b: any) => b.text)
      .join("\n");
    try {
      const parsed = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? text);
      return NextResponse.json(parsed);
    } catch {
      return NextResponse.json(
        { error: "parse_failed", raw: text.slice(0, 400) },
        { status: 500 },
      );
    }
  } catch (e: any) {
    return NextResponse.json(
      {
        error: e?.error?.error?.message || e?.message || "model_failed",
        type: e?.error?.error?.type || e?.type,
      },
      { status: 502 },
    );
  }
}
