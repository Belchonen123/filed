import { NextRequest, NextResponse } from "next/server";
import { callModel, withRetry } from "@/lib/anthropic";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { buildDemandLetterPDF, DemandLetterData } from "@/lib/pdf/demand";
import { z } from "zod";

export const runtime = "nodejs";

const Body = z.object({ caseId: z.string() });

const SYSTEM = (c: any, tpl: any, factsJson: string) => `
You are drafting a pre-litigation demand letter for a Michigan small-claims dispute. The letter will be reviewed and signed by the plaintiff (a non-lawyer self-represented party). Tone: firm, professional, plain English. No legal jargon unless naming a statute.

Claim type: ${tpl.label}
Selected causes of action with statutes:
${(c.causesOfAction ?? []).filter((coa: any) => coa.selected).map((coa: any) => `- ${coa.label}${coa.statute ? ` (${coa.statute})` : ""}`).join("\n") || "(none selected — infer from facts)"}

Damages calculated: $${(c.damages?.totalCents ?? 0) / 100} total. Breakdown:
${(c.damages?.breakdown ?? []).map((b: any) => `- ${b.label}: $${b.amountCents / 100} (${b.basis})`).join("\n")}

Facts (structured + narrative):
${factsJson}

Wait period for this claim type: ${tpl.waitDays} days.

OUTPUT pure JSON only:
{
  "re": string,                          // e.g. "Return of security deposit — 123 Main St, Detroit"
  "body": string[],                      // 3-5 paragraphs of plain prose; cite specific dates, amounts, statutes; reference the user's own evidence
  "demandLine": string,                  // one sentence stating the exact dollar demand
  "deadline": string                     // e.g. "within 14 days of receipt of this letter"
}
`;

export async function POST(req: NextRequest) {
  const { caseId } = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  const id = caseId as Id<"cases">;

  const c: any = await convex.query(api.cases.get, { caseId: id });
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  const tpl: any = await convex.query(api.templates.get, { claimType: c.claimType });
  const user: any = await convex.query(api.users.current);

  const factsJson = JSON.stringify(c.facts ?? {}, null, 2);

  let resp: any;
  try {
    resp = await withRetry((model) =>
      callModel({
        model,
        max_tokens: 2500,
        system: SYSTEM(c, tpl, factsJson),
        messages: [{ role: "user", content: "Draft the letter as JSON." }],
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
  let drafted: any;
  try {
    drafted = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? text);
  } catch {
    return NextResponse.json({ error: "parse", raw: text }, { status: 500 });
  }

  const defendant = c.defendants?.[0];
  const fromName = user?.fullLegalName ?? "Plaintiff";
  const fromAddress = user?.address
    ? [
        user.address.line1,
        ...(user.address.line2 ? [user.address.line2] : []),
        `${user.address.city}, ${user.address.state} ${user.address.zip}`,
      ]
    : ["(your mailing address)"];
  const toName = defendant?.name ?? "Defendant";
  const toAddress = defendant?.address
    ? [
        defendant.address.line1,
        ...(defendant.address.line2 ? [defendant.address.line2] : []),
        `${defendant.address.city}, ${defendant.address.state} ${defendant.address.zip}`,
      ]
    : ["(defendant mailing address)"];

  const data: DemandLetterData = {
    date: new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
    fromName,
    fromAddress,
    toName,
    toAddress,
    re: drafted.re,
    body: drafted.body,
    demandLine: drafted.demandLine,
    deadline: drafted.deadline ?? `within ${tpl.waitDays} days of receipt of this letter`,
    closing: "Sincerely,",
    signerName: fromName,
    caseRef: `Filed ref: ${id}`,
  };

  const pdfBytes = await buildDemandLetterPDF(data);

  // Upload to Convex storage
  const uploadUrl = await convex.mutation(api.documents.generateUploadUrl);
  const up = await fetch(uploadUrl, {
    method: "POST",
    headers: { "content-type": "application/pdf" },
    body: new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }),
  });
  if (!up.ok) {
    return NextResponse.json({ error: "upload_failed" }, { status: 500 });
  }
  const { storageId } = await up.json();

  const documentId = await convex.mutation(api.documents.create, {
    caseId: id,
    kind: "demand_letter",
    pdfStorageId: storageId,
    formData: data,
  });

  return NextResponse.json({ documentId, data });
}
