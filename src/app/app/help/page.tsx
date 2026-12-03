import Link from "next/link";
import {
  AlertTriangle,
  LifeBuoy,
  Mail,
  MessageSquareText,
  Scale,
} from "lucide-react";
import {
  Notice,
  PageHeader,
  SectionTitle,
  Surface,
} from "@/components/ui/app-primitives";

export default function HelpPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Help"
        title="Support and escalation"
        description="Get product help, understand legal limits, and escalate cases that need human review."
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Surface>
          <LifeBuoy className="h-5 w-5 text-primary" />
          <h2 className="mt-3 font-semibold">Product support</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            For account, billing, upload, or document-generation issues, send
            support the case title, browser, and what you expected to happen.
          </p>
          <a
            href="mailto:support@filed.example?subject=Filed support request"
            className="mt-4 inline-flex text-sm font-medium text-primary underline"
          >
            <Mail className="mr-2 h-4 w-4" />
            Email support
          </a>
        </Surface>
        <Surface>
          <Scale className="h-5 w-5 text-primary" />
          <h2 className="mt-3 font-semibold">Attorney referral</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Use referral when a dispute is outside configured claim types,
            involves complex defenses, or needs legal advice.
          </p>
          <Link
            href="/app/referral"
            className="mt-4 inline-flex text-sm font-medium text-primary underline"
          >
            Request referral
          </Link>
        </Surface>
        <Surface>
          <MessageSquareText className="h-5 w-5 text-primary" />
          <h2 className="mt-3 font-semibold">AI conversation data</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Filed stores intake conversations to prepare documents, preserve
            context, and help support troubleshoot. Consent is collected before
            a case starts.
          </p>
          <Link
            href="/legal/privacy"
            className="mt-4 inline-flex text-sm font-medium text-primary underline"
          >
            Privacy policy
          </Link>
        </Surface>
      </div>

      <Surface>
        <SectionTitle description="Quick answers for the current regulated-platform build.">
          FAQ
        </SectionTitle>
        <div className="mt-4 grid gap-3">
          {[
            ["Is Filed a law firm?", "No. Filed provides software-assisted document and workflow support unless a separate attorney referral is accepted."],
            ["Can I use any state?", "The interface supports multiple states, but only configured jurisdictions can start legal workflows."],
            ["Can I edit documents?", "Drafts should be reviewed before approval. Production launch requires final document-editing and e-signature review."],
            ["What if checkout does nothing?", "Local checkout explains missing Stripe configuration. Production checkout requires Stripe keys and webhooks."],
          ].map(([question, answer]) => (
            <div key={question} className="rounded-md border bg-background p-3">
              <div className="text-sm font-semibold">{question}</div>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {answer}
              </p>
            </div>
          ))}
        </div>
      </Surface>

      <Notice tone="warning" icon={<AlertTriangle className="h-4 w-4" />}>
        Do not use Filed for emergencies, criminal matters, or deadlines you are
        not prepared to verify independently. Contact a qualified attorney when
        legal advice is needed.
      </Notice>
    </div>
  );
}
