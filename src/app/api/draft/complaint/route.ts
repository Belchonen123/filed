import { NextRequest, NextResponse } from "next/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { callModel, withRetry } from "@/lib/anthropic";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { buildDC84PDF, DC84Data } from "@/lib/pdf/dc84";
import { buildCivilCoverPDF } from "@/lib/pdf/civilCover";
import { resolveVenue } from "@/lib/jurisdiction";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({ caseId: z.string() });

const SYSTEM = (c: any, tpl: any, factsJson: string, amountClaimedCents: number) => `
You are drafting the Statement of Claim for a Michigan small-claims DC-84 form. Plain English, 1st person, under 200 words. Must include:
- WHO the defendant is and what relationship existed
- WHAT happened (specific dates, amounts)
- The statutory or contractual basis (e.g. "MCL 554.613" for deposit cases)
- The exact dollar amount claimed and how it breaks down

Selected causes:
${(c.causesOfAction ?? []).filter((coa: any) => coa.selected).map((coa: any) => `- ${coa.label}${coa.statute ? ` (${coa.statute})` : ""}`).join("\n")}

Damages: $${amountClaimedCents / 100}
Facts: ${factsJson}

OUTPUT pure JSON only:
{ "statementOfClaim": string, "natureOfClaim": string }
`;

export async function POST(req: NextRequest) {
  const { caseId } = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  const id = caseId as Id<"cases">;
  const c: any = await convex.query(api.cases.get, { caseId: id });
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  const tpl: any = await convex.query(api.templates.get, { claimType: c.claimType });
  const user: any = await convex.query(api.users.current);
  const docs: any[] = await convex.query(api.documents.listByCase, { caseId: id });
  const demand = docs.find((doc) => doc.kind === "demand_letter");
  const amountClaimedCents =
    c.damages?.totalCents ??
    c.amountClaimedCents ??
    parseDemandAmount(demand?.formData?.demandLine) ??
    0;

  const factsJson = JSON.stringify(c.facts ?? {}, null, 2);
  let resp: any;
  try {
    resp = await withRetry((model) =>
      callModel({
        model,
        max_tokens: 1200,
        system: SYSTEM(c, tpl, factsJson, amountClaimedCents),
        messages: [{ role: "user", content: "Draft Statement of Claim as JSON." }],
      }),
    );
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.error?.error?.message || e?.message || "model_failed" },
      { status: 502 },
    );
  }
  const txt = resp.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n");
  let drafted: any;
  try {
    drafted = JSON.parse(txt.match(/\{[\s\S]*\}/)?.[0] ?? txt);
  } catch {
    return NextResponse.json({ error: "parse", raw: txt }, { status: 500 });
  }

  const venue = resolveVenue(c.jurisdiction?.county ?? c.county);
  const def = c.defendants?.[0];
  const fmtAddr = (a: any) =>
    a ? [a.line1, ...(a.line2 ? [a.line2] : []), `${a.city}, ${a.state} ${a.zip}`] : ["(address)"];

  const dc84: DC84Data = {
    court: venue.court,
    courtAddress: venue.address,
    county: venue.county,
    plaintiffName: user?.fullLegalName ?? "Plaintiff",
    plaintiffAddress: fmtAddr(user?.address),
    plaintiffPhone: user?.phone,
    defendantName: def?.name ?? "Defendant",
    defendantAddress: fmtAddr(def?.address),
    defendantPhone: def?.phone,
    amountClaimedCents,
    statementOfClaim: drafted.statementOfClaim,
    filingDate: new Date().toLocaleDateString("en-US"),
  };

  const dc84Bytes = await buildDC84PDF(dc84);
  const coverBytes = await buildCivilCoverPDF({
    court: venue.court,
    county: venue.county,
    plaintiffName: dc84.plaintiffName,
    defendantName: dc84.defendantName,
    natureOfClaim: drafted.natureOfClaim ?? tpl.label,
    amountClaimedCents: dc84.amountClaimedCents,
    juryDemand: false,
    caseCategory: "SC",
    attorneyForPlaintiff: "self-represented",
  });

  const upload = async (bytes: Uint8Array, kind: any, formData: any) => {
    const url = await convex.mutation(api.documents.generateUploadUrl);
    const up = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/pdf" },
      body: new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
    });
    const { storageId } = await up.json();
    return await convex.mutation(api.documents.create, {
      caseId: id,
      kind,
      pdfStorageId: storageId,
      formData,
    });
  };

  const dc84Id = await upload(dc84Bytes, "dc84", dc84);
  const coverId = await upload(coverBytes, "civil_cover", { natureOfClaim: drafted.natureOfClaim });

  await convex.mutation(api.cases.setStatus, { caseId: id, status: "filing_drafted" });

  return NextResponse.json({ dc84Id, coverId, statementOfClaim: drafted.statementOfClaim });
}

function parseDemandAmount(value: unknown) {
  if (typeof value !== "string") return null;
  const matches = [...value.matchAll(/\$([0-9][0-9,]*(?:\.[0-9]{2})?)/g)];
  if (!matches.length) return null;
  const amounts = matches
    .map((match) => Number(match[1].replace(/,/g, "")))
    .filter((amount) => Number.isFinite(amount));
  if (!amounts.length) return null;
  return Math.round(Math.max(...amounts) * 100);
}
