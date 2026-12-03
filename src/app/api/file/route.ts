import { NextRequest, NextResponse } from "next/server";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { resolveVenue } from "@/lib/jurisdiction";
import { submitMiFile } from "@/lib/mifile";
import { sendEmail, emails } from "@/lib/email";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({ caseId: z.string() });

export async function POST(req: NextRequest) {
  const { caseId } = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  const id = caseId as Id<"cases">;
  const c: any = await convex.query(api.cases.get, { caseId: id });
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });

  const venue = resolveVenue(c.jurisdiction?.county);
  const docs: any[] = await convex.query(api.documents.listByCase, { caseId: id });
  const filing = docs.filter((d) => d.kind === "dc84" || d.kind === "civil_cover");
  if (filing.length < 2) {
    return NextResponse.json({ error: "draft complaint first" }, { status: 400 });
  }
  const pdfUrls = await Promise.all(
    filing
      .filter((d) => d.pdfStorageId)
      .map((d) =>
        convex.query(api.documents.getUrl, { storageId: d.pdfStorageId }),
      ),
  );

  if (venue.efiling === "paper") {
    // Paper packet path: just hand back URLs + instructions.
    return NextResponse.json({
      channel: "paper",
      pdfUrls,
      court: venue.court,
      address: venue.address,
      filingFeeCents: venue.filingFeeCents,
      instructions: `Print all PDFs. Bring 3 copies of DC-84 + 1 civil cover sheet + filing fee ($${(venue.filingFeeCents / 100).toFixed(2)}) to ${venue.court}, ${venue.address}. Court clerk will assign a case number.`,
    });
  }

  const receipt = await submitMiFile({
    caseId: id,
    court: venue.court,
    county: venue.county,
    pdfUrls: pdfUrls.filter(Boolean) as string[],
    feeCents: venue.filingFeeCents,
  });

  if (receipt.caseNumber && !receipt.stub) {
    await convex.mutation(api.filings.recordFiled, {
      caseId: id,
      fileNumber: receipt.caseNumber,
      filingFeeCents: venue.filingFeeCents,
    });
    const me: any = await convex.query(api.users.current);
    if (me?.email) {
      const t = emails.filedConfirmation({
        plaintiffName: me.fullLegalName ?? "there",
        court: venue.court,
        caseNumber: receipt.caseNumber,
      });
      await sendEmail({ to: me.email, ...t });
    }
  }

  return NextResponse.json({
    ...receipt,
    court: venue.court,
    warning: receipt.stub
      ? "Development stub only. This was not submitted to MiFILE or any court."
      : undefined,
  });
}
