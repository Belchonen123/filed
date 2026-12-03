import { NextRequest, NextResponse } from "next/server";
import { stripe, TIERS, Tier } from "@/lib/stripe";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";

export const runtime = "nodejs";
const Body = z.object({ tier: z.enum(["demand_only", "full_case", "judgment_collection"]), caseId: z.string().optional() });

export async function POST(req: NextRequest) {
  const { tier, caseId } = Body.parse(await req.json());
  if (!stripe) {
    return NextResponse.json({
      url: null,
      stub: true,
      note: "Stripe is not configured locally. Set STRIPE_SECRET_KEY in .env.local to enable checkout.",
      tier: TIERS[tier],
    });
  }
  const t = TIERS[tier as Tier];
  const origin = req.headers.get("origin") ?? "http://localhost:3000";
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: { name: t.name, description: t.description },
          unit_amount: t.amountCents,
        },
        quantity: 1,
      },
    ],
    success_url: caseId
      ? `${origin}/app/cases/${caseId}?paid=${tier}`
      : `${origin}/app?paid=${tier}`,
    cancel_url: `${origin}/app/billing`,
    metadata: {
      tier,
      caseId: caseId ?? "",
      clerkId: (await auth()).userId ?? "",
    },
  });
  return NextResponse.json({ url: session.url });
}
