import { LegalPage } from "@/components/legal-page";

export default function DisclaimerPage() {
  return (
    <LegalPage
      title="Legal Disclaimer"
      description="Filed's legal-service boundaries must be clear before users rely on generated documents."
    >
      <p>
        Filed is not a law firm. Use of Filed does not create an
        attorney-client relationship, attorney-client privilege, or legal advice
        relationship.
      </p>
      <p>
        AI-generated intake questions, summaries, demand letters, forms, and
        workflow recommendations can be incomplete or wrong. Users must review
        all content and verify court requirements.
      </p>
      <p>
        Attorney referrals, if offered, are separate from Filed software usage
        and require direct agreement with the attorney or legal-services
        provider.
      </p>
    </LegalPage>
  );
}
