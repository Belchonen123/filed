import { NextRequest, NextResponse } from "next/server";
import { perplexitySearch } from "@/lib/perplexity";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({
  query: z.string().min(3),
  kind: z.enum(["address", "registered_agent", "defendant", "general"]).default("general"),
});

const HINTS: Record<string, string> = {
  address:
    "Find the official mailing address for the entity. Return the full street address in one line: street, city, state, ZIP. If a registered agent is more appropriate for service of legal process, return that instead. Cite the source.",
  registered_agent:
    "Find the registered agent for service of process for this business entity in Michigan (or US if not MI). Return: agent name, street address, city, state, ZIP. Cite the source.",
  defendant:
    "Identify the defendant or merchant from the case facts, then find the best official mailing address or registered agent address for a demand letter. Return JSON only with keys: name, kind (individual or business), registeredAgent, street, city, state, zip, confidence, notes. Prefer official company, secretary of state, registered agent, or support/legal notice sources. Cite sources separately.",
  general: "Be concise and cite sources.",
};

export async function POST(req: NextRequest) {
  const { query, kind } = Body.parse(await req.json());
  try {
    const result = await perplexitySearch(query, HINTS[kind]);
    return NextResponse.json({
      ...result,
      parsed: kind === "defendant" ? parseDefendantLookup(result.text) : null,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "lookup_failed";
    return NextResponse.json(
      { error: message },
      { status: 502 },
    );
  }
}

function parseDefendantLookup(text: string) {
  const json = text.match(/\{[\s\S]*\}/);
  if (json) {
    try {
      const parsed = JSON.parse(json[0]);
      return {
        name: clean(parsed.name),
        kind: parsed.kind === "individual" ? "individual" : "business",
        registeredAgent: clean(parsed.registeredAgent),
        address: {
          line1: clean(parsed.street),
          city: clean(parsed.city),
          state: clean(parsed.state)?.toUpperCase(),
          zip: clean(parsed.zip),
        },
        confidence: clean(parsed.confidence),
        notes: clean(parsed.notes),
      };
    } catch {
      // Fall through to text parsing.
    }
  }

  const oneLine = text.replace(/\s+/g, " ").trim();
  const address = oneLine.match(
    /([0-9][^,\n]+),\s*([^,\n]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)/,
  );
  return {
    name: clean(oneLine.split(/ address| registered agent| mailing/i)[0]),
    kind: "business",
    registeredAgent: undefined,
    address: address
      ? {
          line1: clean(address[1]),
          city: clean(address[2]),
          state: clean(address[3]),
          zip: clean(address[4]),
        }
      : undefined,
    confidence: address ? "medium" : "low",
    notes: oneLine.slice(0, 240),
  };
}

function clean(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
