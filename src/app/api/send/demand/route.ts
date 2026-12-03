import { NextRequest, NextResponse } from "next/server";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { sendCertifiedLetter } from "@/lib/lob";
import { sendEmail, emails } from "@/lib/email";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({ caseId: z.string(), documentId: z.string() });

export async function POST(req: NextRequest) {
  const { caseId, documentId } = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  const id = caseId as Id<"cases">;
  const docId = documentId as Id<"documents">;

  const c: any = await convex.query(api.cases.get, { caseId: id });
  const docs: any[] = await convex.query(api.documents.listByCase, { caseId: id });
  const doc = docs.find((d) => d._id === docId);
  if (!c || !doc) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (doc.status !== "user_approved") {
    return NextResponse.json({ error: "must approve first" }, { status: 400 });
  }
  const pdfUrl = doc.pdfStorageId
    ? await convex.query(api.documents.getUrl, { storageId: doc.pdfStorageId })
    : null;
  if (!pdfUrl) return NextResponse.json({ error: "no pdf" }, { status: 500 });

  const def = c.defendants?.[0];
  if (!def?.address) {
    return NextResponse.json({ error: "defendant address required" }, { status: 400 });
  }

  const result = await sendCertifiedLetter({
    description: `Demand letter — case ${id}`,
    to: {
      name: def.name,
      address_line1: def.address.line1,
      address_line2: def.address.line2,
      address_city: def.address.city,
      address_state: def.address.state,
      address_zip: def.address.zip,
    },
    from: {
      name: doc.formData.fromName,
      address_line1: doc.formData.fromAddress[0] ?? "",
      address_city: "",
      address_state: "MI",
      address_zip: "",
    },
    pdfUrl,
  });

  await convex.mutation(api.documents.markSent, {
    documentId: docId,
    trackingNumber: result.trackingNumber,
  });
  await convex.mutation(api.cases.setStatus, { caseId: id, status: "demand_sent" });

  const me: any = await convex.query(api.users.current);
  const tpl: any = await convex.query(api.templates.get, { claimType: c.claimType });
  if (me?.email) {
    const t = emails.demandSent({
      plaintiffName: me.fullLegalName ?? "there",
      defendantName: def.name,
      trackingNumber: result.trackingNumber,
      waitDays: tpl?.waitDays ?? 14,
    });
    await sendEmail({ to: me.email, ...t });
  }

  return NextResponse.json({ ...result });
}
