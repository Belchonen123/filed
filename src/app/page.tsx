import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  FileSignature,
  Gavel,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import { BrandLink, LogoMark } from "@/components/brand";
import { PrimaryLink, SecondaryLink, Surface } from "@/components/ui/app-primitives";

const STEPS = [
  {
    icon: ClipboardList,
    title: "Tell the story once",
    body: "Plain-English intake captures the facts, dates, parties, evidence, and damages that matter for Michigan small claims.",
  },
  {
    icon: MailCheck,
    title: "Send a real demand",
    body: "Filed drafts a demand letter for your review and tracks the pre-filing step before escalation.",
  },
  {
    icon: FileSignature,
    title: "Review and sign",
    body: "You approve every factual statement before filing packets, service instructions, or court prep move forward.",
  },
];

const TIERS = [
  ["Demand letter", "$39", "Drafted for your review and sent before filing."],
  ["Full case", "$199", "Demand, filing packet, service workflow, and hearing prep."],
  ["Collection", "$99", "Post-judgment collection documents when the defendant still does not pay."],
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <BrandLink />
          <nav className="flex items-center gap-2 text-sm">
            <Link
              href="/sign-in"
              className="rounded-md px-3 py-2 font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              Sign in
            </Link>
            <PrimaryLink href="/sign-up" className="h-9 px-3 sm:px-4">
              Start a case
            </PrimaryLink>
          </nav>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        <section className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-20">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              Michigan small-claims preparation
            </div>
            <h1 className="mt-5 max-w-3xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Turn a dispute into a court-ready small-claims case.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              Filed helps self-represented plaintiffs organize facts, prepare
              demand letters, draft court forms, arrange service, and rehearse
              for hearings. You stay in control and sign every document.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <PrimaryLink href="/sign-up">
                Start a case <ArrowRight className="h-4 w-4" />
              </PrimaryLink>
              <SecondaryLink href="/sign-in">Sign in</SecondaryLink>
            </div>
            <dl className="mt-8 grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
              <TrustItem label="Claim limit" value="Up to $7,000" />
              <TrustItem label="Jurisdiction" value="Michigan courts" />
              <TrustItem label="Role" value="You are self-represented" />
            </dl>
          </div>

          <Surface className="p-0">
            <div className="border-b px-5 py-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <LogoMark />
                  <div>
                    <div className="text-sm font-semibold">Case readiness</div>
                    <div className="text-xs text-muted-foreground">
                      What Filed prepares with your input
                    </div>
                  </div>
                </div>
                <BadgeCheck className="h-5 w-5 text-success" />
              </div>
            </div>
            <div className="grid gap-1 p-3">
              {[
                "Demand letter and response tracking",
                "DC-84 statement of claim draft",
                "Civil cover sheet and filing packet",
                "Service method selection",
                "Docket tracking and hearing rehearsal",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-3 rounded-md px-3 py-2 text-sm"
                >
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <div className="border-t bg-muted/40 px-5 py-4 text-xs leading-relaxed text-muted-foreground">
              Filed is not a law firm and does not provide legal advice. It
              prepares documents from information you provide.
            </div>
          </Surface>
        </section>

        <section className="border-y bg-card/55">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">
                  A guided path from facts to filing
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                  The workflow is built around the decisions a self-represented
                  plaintiff has to make, in the order they happen.
                </p>
              </div>
              <Gavel className="hidden h-6 w-6 text-primary sm:block" />
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <Surface key={step.title}>
                  <step.icon className="h-5 w-5 text-primary" />
                  <div className="mt-4 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    Step {index + 1}
                  </div>
                  <h3 className="mt-1 font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </Surface>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          <div className="mb-6">
            <h2 className="text-2xl font-semibold tracking-tight">Simple pricing</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Pay by case. Filing and service fees pass through at cost.
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {TIERS.map(([name, price, body], index) => (
              <Surface
                key={name}
                className={index === 1 ? "border-primary/40 bg-accent/55" : ""}
              >
                <div className="text-sm font-semibold">{name}</div>
                <div className="mt-2 text-3xl font-semibold tracking-tight">
                  {price}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {body}
                </p>
              </Surface>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t bg-card/40">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs leading-relaxed text-muted-foreground sm:px-6">
          <BrandLink />
          <p className="max-w-3xl">
            Filed is for document preparation and workflow support. You are the
            plaintiff and remain self-represented. Review deadlines, court
            rules, and filing requirements before submitting anything.
          </p>
        </div>
      </footer>
    </div>
  );
}

function TrustItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-card px-3 py-2">
      <dt className="text-[11px] font-semibold uppercase tracking-widest">
        {label}
      </dt>
      <dd className="mt-1 font-medium text-foreground">{value}</dd>
    </div>
  );
}
