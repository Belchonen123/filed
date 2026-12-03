import { LegalPage } from "@/components/legal-page";

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      description="Placeholder privacy policy for local product development. Final production policy requires legal and security review."
    >
      <p>
        Filed stores account profile details, case facts, AI intake
        conversations, uploaded evidence metadata, generated document metadata,
        billing status, and support requests to operate the product.
      </p>
      <p>
        Authentication is handled by Clerk. Payments are intended to be handled
        by Stripe. Uploaded evidence and generated documents require production
        storage, retention, access control, and virus-scanning policies before
        launch.
      </p>
      <p>
        Users should not upload information they are not authorized to share.
        Data deletion, export, retention, and legal hold processes must be
        finalized before production use.
      </p>
    </LegalPage>
  );
}
