import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../../../convex/_generated/api";

export const runtime = "nodejs";

// Stripe sends raw bodies; we must read raw text for signature verification.
export async function POST(req: NextRequest) {
  if (!stripe) {
    return NextResponse.json({ error: "stripe not configured" }, { status: 503 });
  }
  const sig = req.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !webhookSecret) {
    return NextResponse.json({ error: "missing signature or secret" }, { status: 400 });
  }
  const raw = await req.text();
  let event: any;
  try {
    event = stripe.webhooks.constructEvent(raw, sig, webhookSecret);
  } catch (e: any) {
    return NextResponse.json({ error: `bad signature: ${e?.message}` }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as any;
    const tier = session.metadata?.tier;
    const caseId = session.metadata?.caseId || undefined;
    const clerkId = session.metadata?.clerkId;
    if (clerkId && tier) {
      const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
      try {
        await convex.mutation(api.entitlements.grant, {
          clerkId,
          tier,
          caseId,
          stripeSessionId: session.id,
          amountCents: session.amount_total ?? 0,
        });
      } catch (e: any) {
        // Log but don't fail webhook — Stripe will retry which would dup the grant.
        console.error("entitlement grant failed", e?.message);
      }
    }
  }

  return NextResponse.json({ received: true });
}
