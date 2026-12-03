import { NextRequest, NextResponse } from "next/server";
import { getAuthedConvex } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import { Id } from "../../../../../convex/_generated/dataModel";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({
  caseId: z.string(),
  events: z
    .array(z.object({ ts: z.number(), description: z.string(), source: z.string() }))
    .default([]),
  hearings: z
    .array(
      z.object({
        date: z.number(),
        time: z.string(),
        location: z.string(),
        type: z.string(),
      }),
    )
    .default([]),
});

export async function POST(req: NextRequest) {
  const args = Body.parse(await req.json());
  const convex = await getAuthedConvex();
  await convex.mutation(api.dockets.upsert, {
    caseId: args.caseId as Id<"cases">,
    events: args.events,
    hearings: args.hearings,
  });
  return NextResponse.json({ ok: true });
}
