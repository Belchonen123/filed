import { NextRequest, NextResponse } from "next/server";
import { callModel, withRetry } from "@/lib/anthropic";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({
  caseId: z.string(),
  documentId: z.string(),
});

const SYSTEM = `
You are extracting evidence from a document a user uploaded for a Michigan small-claims case. The image is a receipt, contract, photo of damage, screenshot, or similar.

Identify and return any of these that are visible:
- date (ISO YYYY-MM-DD if possible)
- amount (USD, just the number)
- vendor / seller / business name
- itemDescription (what was bought / damaged)
- counterpartyName (other party in a contract)
- counterpartyAddress (mailing address if visible)
- damageDescription (for damage photos)
- shortSummary (1-2 sentences for the user)

OUTPUT pure JSON only, with only the keys you can confidently extract. Empty object if unreadable.
{
  "shortSummary": string,
  "extractedFields": object
}
`;

export async function POST(req: NextRequest) {
  const { caseId, documentId } = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  const id = caseId as Id<"cases">;
  const docId = documentId as Id<"documents">;

  const docs: any[] = await convex.query(api.documents.listByCase, { caseId: id });
  const doc = docs.find((d) => d._id === docId);
  if (!doc?.pdfStorageId) {
    return NextResponse.json({ error: "no file" }, { status: 400 });
  }
  const url = await convex.query(api.documents.getUrl, { storageId: doc.pdfStorageId });
  if (!url) return NextResponse.json({ error: "no url" }, { status: 500 });
  const contentType = doc.formData?.type ?? "image/jpeg";
  if (!contentType.startsWith("image/")) {
    return NextResponse.json({ error: "only images supported for now" }, { status: 400 });
  }

  // Fetch the image and pass as base64 to Claude vision.
  const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
  const b64 = buf.toString("base64");

  let resp: any;
  try {
    resp = await withRetry((model) =>
      callModel({
        model,
        max_tokens: 800,
        system: SYSTEM,
        // For multimodal we bypass the unified callModel — call Anthropic directly.
        messages: [
          {
            role: "user",
            // @ts-expect-error — multimodal content array
            content: [
              {
                type: "image",
                source: { type: "base64", media_type: contentType, data: b64 },
              },
              { type: "text", text: "Extract what you can." },
            ],
          },
        ],
      }),
    );
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? "model_failed" },
      { status: 502 },
    );
  }

  const text = resp.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n");
  let parsed: any = {};
  try {
    parsed = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? text);
  } catch {
    parsed = { shortSummary: text.slice(0, 240), extractedFields: {} };
  }

  // Merge extracted fields back into case.facts.fields without clobbering existing.
  const c: any = await convex.query(api.cases.get, { caseId: id });
  if (c && parsed.extractedFields && typeof parsed.extractedFields === "object") {
    const newFields = { ...(c.facts?.fields ?? {}) };
    for (const [k, v] of Object.entries(parsed.extractedFields)) {
      if (v != null && v !== "" && newFields[k] == null) newFields[k] = v;
    }
    await convex.mutation(api.cases.updateFacts, {
      caseId: id,
      facts: {
        narrative: c.facts?.narrative ?? "",
        fields: newFields,
      },
    });
  }

  return NextResponse.json({
    shortSummary: parsed.shortSummary,
    extractedFields: parsed.extractedFields,
  });
}
