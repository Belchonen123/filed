import { NextRequest, NextResponse } from "next/server";
import { callModel, withRetry } from "@/lib/anthropic";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { calcDamages } from "@/lib/damages";
import { resolveVenue, statuteDeadline, statuteStatus } from "@/lib/jurisdiction";
import { z } from "zod";

export const runtime = "nodejs";

const Body = z.object({ caseId: z.string() });

const SYSTEM = (tpl: any, factsJson: string, transcriptSummary: string) => `
You are issue-spotting for a Michigan small-claims case. Read the FactsBlock and the intake transcript. For each candidate cause of action in the template, judge each legal element as established / partial / unknown / contradicted, and quote the user's own words as evidence when possible. Also decide whether the facts support a bad-faith finding (only meaningful for the deposit claim type).

You are NOT giving legal advice. You are mapping facts to legal elements so the user can decide what to include.

Claim type: ${tpl.label}
Candidate causes of action:
${tpl.causesOfAction.map((c: any) => `- ${c.key}: ${c.label}${c.statute ? ` (${c.statute})` : ""}`).join("\n")}

Required elements (from template):
${tpl.elementsRequired.map((e: any) => `- ${e.key}: ${e.label} — ${e.hint}`).join("\n")}

FactsBlock:
${factsJson}

Transcript:
${transcriptSummary}

OUTPUT pure JSON only:
{
  "causesOfAction": [
    {
      "key": string,                  // from list above
      "label": string,
      "statute": string | null,
      "elements": [
        { "key": string, "label": string, "status": "established"|"partial"|"unknown"|"contradicted", "evidenceQuote": string | null }
      ],
      "viable": boolean               // true if no element is "contradicted" and majority established/partial
    }
  ],
  "badFaith": boolean,
  "triggerDateMs": number | null,     // best estimate of when the SoL clock started; null if unknown
  "countyHint": string | null,        // county name extracted from defendant address (e.g. "Wayne", "Oakland")
  "plainEnglishSummary": string       // 2-3 sentence summary for the user
}
`;

export async function POST(req: NextRequest) {
  const { caseId } = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  const id = caseId as Id<"cases">;
  const c: any = await convex.query(api.cases.get, { caseId: id });
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  const tpl: any = await convex.query(api.templates.get, { claimType: c.claimType });
  const transcript: any = await convex.query(api.intake.get, { caseId: id });

  const factsJson = JSON.stringify(c.facts ?? {}, null, 2);
  const transcriptSummary = (transcript?.turns ?? [])
    .slice(-30)
    .map((t: any) => `${t.role.toUpperCase()}: ${t.text}`)
    .join("\n");

  let resp: any;
  try {
    resp = await withRetry((model) =>
      callModel({
        model,
        max_tokens: 2500,
        system: SYSTEM(tpl, factsJson, transcriptSummary),
        messages: [{ role: "user", content: "Analyze and output JSON." }],
      }),
    );
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.error?.error?.message || e?.message || "model_failed" },
      { status: 502 },
    );
  }

  const text = resp.content
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text)
    .join("\n");

  let parsed: any;
  try {
    parsed = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? text);
  } catch {
    return NextResponse.json({ error: "parse", raw: text }, { status: 500 });
  }

  const damages = calcDamages(c.claimType, c.facts?.fields ?? {}, {
    badFaith: !!parsed.badFaith,
  });

  const venue = resolveVenue(parsed.countyHint ?? undefined);
  const trigger = parsed.triggerDateMs ?? c._creationTime;
  const deadline = statuteDeadline(trigger, tpl.statuteOfLimitationsYears);
  const sol = {
    deadline,
    status: statuteStatus(deadline),
  };

  const causes = (parsed.causesOfAction ?? []).map((coa: any) => ({
    key: coa.key,
    label: coa.label,
    statute: coa.statute ?? undefined,
    elements: coa.elements ?? [],
    selected: !!coa.viable, // preselect viable; user can toggle
  }));

  await convex.mutation(api.cases.setTriage, {
    caseId: id,
    causesOfAction: causes,
    damages,
    jurisdiction: {
      court: venue.court,
      county: venue.county,
      division: venue.division,
    },
    statuteOfLimitations: sol,
  });

  return NextResponse.json({
    causesOfAction: causes,
    damages,
    jurisdiction: venue,
    statuteOfLimitations: sol,
    plainEnglishSummary: parsed.plainEnglishSummary,
  });
}
