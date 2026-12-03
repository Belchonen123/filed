import { NextRequest, NextResponse } from "next/server";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { buildGarnishmentPDF } from "@/lib/pdf/garnishment";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({
  caseId: z.string(),
  kind: z.enum(["periodic", "non_periodic"]),
  garnisheeName: z.string(),
  garnisheeAddress: z.array(z.string()),
  defendantSSNLast4: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const args = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  const id = args.caseId as Id<"cases">;
  const c: any = await convex.query(api.cases.get, { caseId: id });
  const me: any = await convex.query(api.users.current);
  if (!c || !c.fileNumber) {
    return NextResponse.json({ error: "case not yet filed" }, { status: 400 });
  }
  if (c.status !== "judgment") {
    return NextResponse.json({ error: "no judgment yet" }, { status: 400 });
  }

  const plaintiffAddress = me?.address
    ? [me.address.line1, ...(me.address.line2 ? [me.address.line2] : []), `${me.address.city}, ${me.address.state} ${me.address.zip}`]
    : ["(address)"];

  const pdf = await buildGarnishmentPDF({
    court: c.jurisdiction?.court ?? "",
    county: c.jurisdiction?.county ?? "",
    caseNumber: c.fileNumber,
    judgmentDate: new Date().toLocaleDateString("en-US"),
    amountOfJudgmentCents: c.damages?.totalCents ?? 0,
    plaintiffName: me?.fullLegalName ?? "Plaintiff",
    plaintiffAddress,
    defendantName: c.defendants?.[0]?.name ?? "Defendant",
    defendantSSNLast4: args.defendantSSNLast4,
    garnisheeName: args.garnisheeName,
    garnisheeAddress: args.garnisheeAddress,
    kind: args.kind,
  });

  const url = await convex.mutation(api.documents.generateUploadUrl);
  const up = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/pdf" },
    body: new Blob([new Uint8Array(pdf)], { type: "application/pdf" }),
  });
  const { storageId } = await up.json();
  const docId = await convex.mutation(api.documents.create, {
    caseId: id,
    kind: "judgment_motion",
    pdfStorageId: storageId,
    formData: { kind: args.kind, garnishee: args.garnisheeName },
  });
  return NextResponse.json({ documentId: docId });
}
