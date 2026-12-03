import { NextRequest, NextResponse } from "next/server";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { placeServiceOrder } from "@/lib/abcLegal";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({
  caseId: z.string(),
  defendantIndex: z.number().default(0),
  vendor: z.enum(["abc_legal", "court_clerk", "self_served"]),
  rush: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const { caseId, defendantIndex, vendor, rush } = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  const id = caseId as Id<"cases">;
  const c: any = await convex.query(api.cases.get, { caseId: id });
  if (!c) return NextResponse.json({ error: "not found" }, { status: 404 });
  const def = c.defendants?.[defendantIndex];
  if (!def?.address) return NextResponse.json({ error: "defendant address required" }, { status: 400 });

  if (vendor === "self_served" || vendor === "court_clerk") {
    const orderId = await convex.mutation(api.service.create, {
      caseId: id,
      defendantIndex,
      vendor,
      status: "pending",
      notes:
        vendor === "court_clerk"
          ? "Court clerk will mail the summons. Track via court docket."
          : "Self-service path. Upload proof of service when complete.",
    });
    return NextResponse.json({ orderId, stub: true, vendor });
  }

  const docs: any[] = await convex.query(api.documents.listByCase, { caseId: id });
  const docsToServe = docs.filter((d) => d.kind === "dc84" || d.kind === "summons");
  const pdfUrls = (
    await Promise.all(
      docsToServe
        .filter((d) => d.pdfStorageId)
        .map((d) => convex.query(api.documents.getUrl, { storageId: d.pdfStorageId })),
    )
  ).filter(Boolean) as string[];

  const receipt = await placeServiceOrder({
    caseId: id,
    defendantName: def.name,
    defendantKind: def.kind,
    serviceAddress: def.address,
    courtName: c.jurisdiction?.court ?? "",
    courtCounty: c.jurisdiction?.county ?? "",
    documentsToServe: pdfUrls,
    rushService: rush,
  });

  const orderId = await convex.mutation(api.service.create, {
    caseId: id,
    defendantIndex,
    vendor: "abc_legal",
    vendorOrderId: receipt.orderId,
    status: receipt.status,
    notes: `ETA ${receipt.estimatedCompletion} · fee $${(receipt.feeCents / 100).toFixed(2)}${
      receipt.stub ? " (stub — set ABC_LEGAL_API_KEY for real orders)" : ""
    }`,
  });

  return NextResponse.json({ orderId, vendor: "abc_legal", receipt });
}
