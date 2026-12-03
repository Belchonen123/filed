import { NextRequest } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";

export const runtime = "nodejs";

const KIND_LABEL: Record<string, string> = {
  demand_letter: "Demand letter",
  dc84: "DC-84 Statement of Claim",
  civil_cover: "Civil cover sheet",
  summons: "Summons",
  service_affidavit: "Affidavit of service",
  exhibit: "Exhibit",
  judgment_motion: "Post-judgment motion",
};

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const caseId = url.searchParams.get("caseId");
  if (!caseId) return new Response("missing caseId", { status: 400 });
  const convex = await getAuthedConvex();
  const id = caseId as Id<"cases">;
  const c: any = await convex.query(api.cases.get, { caseId: id });
  if (!c) return new Response("not found", { status: 404 });
  const docs: any[] = await convex.query(api.documents.listByCase, { caseId: id });

  const merged = await PDFDocument.create();
  const font = await merged.embedFont(StandardFonts.Helvetica);
  const bold = await merged.embedFont(StandardFonts.HelveticaBold);

  // Cover page
  const cover = merged.addPage([612, 792]);
  cover.drawText("Filed — Case Archive", { x: 54, y: 720, font: bold, size: 22 });
  cover.drawText(c.title, { x: 54, y: 690, font, size: 14 });
  cover.drawText(`Claim type: ${c.claimType}`, { x: 54, y: 670, font, size: 11 });
  cover.drawText(`Status: ${c.status}`, { x: 54, y: 654, font, size: 11 });
  if (c.fileNumber) cover.drawText(`Case number: ${c.fileNumber}`, { x: 54, y: 638, font, size: 11 });
  cover.drawText(`Generated: ${new Date().toLocaleDateString()}`, { x: 54, y: 622, font, size: 10, color: rgb(0.4, 0.4, 0.4) });

  let y = 580;
  cover.drawText("Contents", { x: 54, y, font: bold, size: 13 });
  y -= 18;
  for (const d of docs) {
    cover.drawText(`• ${KIND_LABEL[d.kind] ?? d.kind} — ${d.status}`, { x: 64, y, font, size: 10 });
    y -= 14;
  }

  for (const d of docs) {
    if (!d.pdfStorageId) continue;
    const u = await convex.query(api.documents.getUrl, { storageId: d.pdfStorageId });
    if (!u) continue;
    const buf = await (await fetch(u)).arrayBuffer();
    try {
      const src = await PDFDocument.load(buf);
      const pages = await merged.copyPages(src, src.getPageIndices());
      pages.forEach((p) => merged.addPage(p));
    } catch {
      // skip bad doc
    }
  }

  const bytes = await merged.save();
  return new Response(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="case-${id}-archive.pdf"`,
    },
  });
}
