import { LegalPage } from "@/components/legal-page";

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      description="Placeholder terms for local product development. Final production terms require qualified legal review."
    >
      <p>
        Filed provides software-assisted intake, document preparation, workflow
        tracking, and payment tools. Filed is not a law firm and does not provide
        legal advice unless a separate attorney relationship is created outside
        this software.
      </p>
      <p>
        Users are responsible for reviewing facts, deadlines, documents, court
        rules, filing fees, service requirements, and settlement decisions before
        using any output.
      </p>
      <p>
        Production launch must include final user terms, acceptable-use rules,
        refund language, jurisdiction disclosures, support policies, and payment
        processor terms.
      </p>
    </LegalPage>
  );
}
