import { LegalPage } from "@/components/legal-page";

export default function RefundPage() {
  return (
    <LegalPage
      title="Refund Policy"
      description="Placeholder refund terms for local development. Production policy must match payment, filing, and service operations."
    >
      <p>
        Platform-service refunds, filing-fee refunds, service-of-process fees,
        certified-mail charges, and attorney-review fees should be disclosed
        separately before checkout.
      </p>
      <p>
        Court, vendor, and mail fees may be non-refundable once submitted to the
        relevant court, vendor, or mail carrier.
      </p>
      <p>
        Stripe receipts, invoice history, coupon handling, and refund workflows
        must be finalized before production launch.
      </p>
    </LegalPage>
  );
}
