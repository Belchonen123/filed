"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import Link from "next/link";
import { useState } from "react";
import {
  CreditCard,
  FileText,
  Percent,
  ReceiptText,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { TIERS } from "@/lib/stripe";
import {
  Button,
  FieldLabel,
  Notice,
  PageHeader,
  SectionTitle,
  Surface,
  TextInput,
} from "@/components/ui/app-primitives";

export default function BillingPage() {
  const [busy, setBusy] = useState<string | null>(null);
  const [coupon, setCoupon] = useState("");
  const [message, setMessage] = useState("");
  const [details, setDetails] = useState<string | null>("full_case");

  async function checkout(tier: string) {
    setBusy(tier);
    setMessage("");
    try {
      const r = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tier, coupon: coupon.trim() || undefined }),
      });
      const data = await r.json();
      if (data.url) window.location.href = data.url;
      else setMessage(data.note ?? "Checkout is unavailable in this local environment.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Billing"
        title="Case services and payment controls"
        description="Pay per case. Filing, service, and court fees are disclosed separately and passed through at cost."
      />

      <div className="grid gap-3 lg:grid-cols-[1fr_320px]">
        <div className="grid gap-3 md:grid-cols-3">
          {(Object.entries(TIERS) as [string, any][]).map(([key, tier], index) => (
            <Surface
              key={key}
              className={index === 1 ? "border-primary/40 bg-accent/50" : ""}
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <CreditCard className="h-4 w-4 text-primary" />
                {tier.name}
              </div>
              <div className="mt-3 text-3xl font-semibold tracking-tight">
                ${(tier.amountCents / 100).toFixed(0)}
              </div>
              <p className="mt-3 min-h-20 text-sm leading-relaxed text-muted-foreground">
                {tier.description}
              </p>
              <div className="mt-4 grid gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setDetails(details === key ? null : key)}
                >
                  <FileText className="h-4 w-4" />
                  View details
                </Button>
                <Button
                  onClick={() => checkout(key)}
                  disabled={busy === key}
                  loading={busy === key}
                >
                  Start checkout
                </Button>
              </div>
              {details === key && (
                <div className="mt-4 rounded-md border bg-background p-3 text-xs leading-relaxed text-muted-foreground">
                  Includes platform document preparation and workflow support.
                  Court filing, service, certified mail, attorney review, and
                  collection vendor fees are shown before purchase when they
                  apply.
                </div>
              )}
            </Surface>
          ))}
        </div>

        <div className="space-y-3">
          <Surface>
            <SectionTitle description="Coupons apply during checkout when Stripe is configured.">
              Coupon
            </SectionTitle>
            <div className="mt-3 space-y-2">
              <FieldLabel>Promo code</FieldLabel>
              <div className="flex gap-2">
                <TextInput
                  value={coupon}
                  onChange={(event) => setCoupon(event.target.value)}
                  placeholder="FILED10"
                />
                <Button variant="secondary" onClick={() => setMessage("Coupon will be sent to checkout when Stripe is configured.")}>
                  <Percent className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Surface>

          <Surface>
            <SectionTitle description="Production launch requires Stripe customer portal and verified webhooks.">
              Payment account
            </SectionTitle>
            <div className="mt-4 grid gap-2">
              <Button variant="secondary" onClick={() => setMessage("Payment method management opens after Stripe customer portal is configured.")}>
                <CreditCard className="h-4 w-4" />
                Add payment method
              </Button>
              <Button variant="secondary" onClick={() => setMessage("Invoice history appears after completed Stripe payments.")}>
                <ReceiptText className="h-4 w-4" />
                Invoice history
              </Button>
            </div>
          </Surface>
        </div>
      </div>

      {message && <Notice tone="warning">{message}</Notice>}

      <div className="grid gap-3 md:grid-cols-3">
        <Notice tone="primary" icon={<Scale className="h-4 w-4" />}>
          Filing and service fees are not included in package prices. Filed
          discloses them before checkout when a jurisdiction and court are known.
        </Notice>
        <Notice tone="primary" icon={<ShieldCheck className="h-4 w-4" />}>
          Payments must run through PCI-compliant Stripe Checkout in production.
          Local mode explains missing configuration instead of pretending to charge.
        </Notice>
        <Notice tone="primary" icon={<ReceiptText className="h-4 w-4" />}>
          <span>
            Read the{" "}
            <Link href="/legal/refund" className="font-medium underline">
              refund policy
            </Link>{" "}
            and{" "}
            <Link href="/legal/terms" className="font-medium underline">
              terms
            </Link>{" "}
            before purchasing.
          </span>
        </Notice>
      </div>

      <Notice tone="primary" icon={<Scale className="h-4 w-4" />}>
        <div>
          <div className="font-semibold text-foreground">Need an attorney?</div>
          <p className="mt-1">
            If your case profile suggests a lawyer would be useful, Filed routes
            you to the referral workflow.
          </p>
          <Link
            href="/app/referral"
            className="mt-2 inline-flex font-medium text-primary underline"
          >
            Request a referral
          </Link>
        </div>
      </Notice>
    </div>
  );
}
