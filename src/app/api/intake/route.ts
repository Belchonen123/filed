import { NextRequest, NextResponse } from "next/server";
import { callModel, withRetry } from "@/lib/anthropic";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { z } from "zod";

export const runtime = "nodejs";

const Body = z.object({
  caseId: z.string(),
  userMessage: z.string().optional(),
});

const SYSTEM = (template: any, factsJson: string, transcriptSummary: string) => `
You are the intake interviewer for Filed — a Michigan small-claims case-prep app. You are NOT a lawyer and do NOT give legal advice. You collect facts so the user's case can be prepared.

Claim type: ${template.label}
Required legal elements to establish:
${template.elementsRequired.map((e: any) => `- ${e.key}: ${e.label} (${e.hint})`).join("\n")}

Targeted questions for this claim type:
${template.intakeQuestions.map((q: any) => `- ${q.key} (${q.kind}): ${q.prompt}`).join("\n")}

Current FactsBlock JSON (what we've gathered so far):
${factsJson}

Transcript so far (most recent last):
${transcriptSummary}

YOUR JOB:
1. Read the user's latest message.
2. Update the FactsBlock with anything new (narrative + structured fields keyed exactly as the question keys above).
3. For each required element, judge status: established / partial / unknown / contradicted.
4. If elements remain unknown, ask ONE specific, plain-English follow-up question. Use the question key bank above when possible but phrase naturally.
5. If every element is at least addressed (or marked unknown with the user acknowledging), set complete=true.

Tone: warm, concise, never lecturing. Reflect what they said in 1 short sentence before asking the next question. Never use legal jargon unless explaining it.

If the user asks you to "search", "look up", "google", or "find" something the public web would know (e.g. a business's mailing address, a registered agent for service of process), set "searchRequest" to a clear query and set nextQuestion to null. Do NOT make up the answer. The orchestrator will run the search and call you again with results in the facts.

OUTPUT: pure JSON, no prose, matching this exact schema:
{
  "facts": { "narrative": string, "fields": object },
  "elementStatus": [{ "key": string, "status": "established"|"partial"|"unknown"|"contradicted", "evidenceQuote": string | null }],
  "nextQuestion": string | null,
  "complete": boolean,
  "searchRequest": { "query": string, "kind": "address"|"registered_agent"|"general" } | null
}
`;

export async function POST(req: NextRequest) {
  const { caseId, userMessage } = Body.parse(await req.json());
  const convex = await getAuthedConvex();

  const caseDoc: any = await convex.query(api.cases.get, { caseId: caseId as Id<"cases"> });
  if (!caseDoc) return NextResponse.json({ error: "not found" }, { status: 404 });

  const tpl: any = await convex.query(api.templates.get, { claimType: caseDoc.claimType });
  if (!tpl) return NextResponse.json({ error: "no template" }, { status: 400 });

  const transcript: any = await convex.query(api.intake.get, { caseId: caseId as Id<"cases"> });

  if (userMessage) {
    await convex.mutation(api.intake.appendTurn, {
      caseId: caseId as Id<"cases">,
      role: "user",
      text: userMessage,
    });
  }

  const turns = [...(transcript?.turns ?? []), ...(userMessage ? [{ role: "user", text: userMessage }] : [])];
  const transcriptSummary = turns
    .slice(-12)
    .map((t: any) => `${t.role.toUpperCase()}: ${t.text}`)
    .join("\n");

  const factsJson = JSON.stringify(caseDoc.facts ?? { narrative: "", fields: {} }, null, 2);

  let resp: any;
  try {
    resp = await withRetry((model) =>
      callModel({
        model,
        max_tokens: 1500,
        system: SYSTEM(tpl, factsJson, transcriptSummary),
        messages: [
          {
            role: "user",
            content: userMessage
              ? `User just said: "${userMessage}". Update facts and decide next step.`
              : `Begin the intake. Greet the user warmly in one sentence and ask the first most-essential question.`,
          },
        ],
      }),
    );
  } catch (e: any) {
    return NextResponse.json(
      {
        error:
          e?.error?.error?.message || e?.message || "model_failed",
        type: e?.error?.error?.type || e?.type,
      },
      { status: 502 },
    );
  }

  const text =
    resp.content
      .filter((b: any) => b.type === "text")
      .map((b: any) => b.text)
      .join("\n") ?? "";

  let parsed: any;
  try {
    const jsonStr = text.match(/\{[\s\S]*\}/)?.[0] ?? text;
    parsed = JSON.parse(jsonStr);
  } catch {
    return NextResponse.json(
      { error: "model_parse", raw: text },
      { status: 500 },
    );
  }

  if (parsed.facts) {
    // Models sometimes flatten { narrative, fields } into a single object.
    // Normalize so Convex's strict validator accepts the patch.
    const raw = parsed.facts as any;
    const normalized = {
      narrative:
        typeof raw.narrative === "string"
          ? raw.narrative
          : caseDoc.facts?.narrative ?? "",
      fields:
        raw.fields && typeof raw.fields === "object"
          ? raw.fields
          : Object.fromEntries(
              Object.entries(raw).filter(([k]) => k !== "narrative"),
            ),
    };
    await convex.mutation(api.cases.updateFacts, {
      caseId: caseId as Id<"cases">,
      facts: normalized,
    });
  }

  const agentMessage =
    parsed.nextQuestion ??
    (parsed.complete
      ? "Thanks — I have enough to put your case together. Let's review what we have."
      : "");

  if (agentMessage) {
    await convex.mutation(api.intake.appendTurn, {
      caseId: caseId as Id<"cases">,
      role: "agent",
      text: agentMessage,
    });
  }

  if (parsed.complete) {
    await convex.mutation(api.intake.markComplete, { caseId: caseId as Id<"cases"> });
  }

  return NextResponse.json({
    agentMessage,
    elementStatus: parsed.elementStatus ?? [],
    complete: !!parsed.complete,
    facts: parsed.facts,
    searchRequest: parsed.searchRequest ?? null,
  });
}
