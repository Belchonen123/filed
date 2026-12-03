import type { ReactNode } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { BrandLink } from "@/components/brand";

export function AuthShell({
  children,
  title,
  description,
}: {
  children: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <main className="grid flex-1 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="hidden border-r bg-card/55 px-8 py-10 lg:flex lg:flex-col">
        <BrandLink />
        <div className="mt-auto max-w-md pb-10">
          <div className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            Legal document preparation
          </div>
          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight">
            Start with the facts. Leave with a plan.
          </h1>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Filed helps you organize a Michigan small-claims dispute, prepare
            documents, and keep the next step visible.
          </p>
          <ul className="mt-6 space-y-3 text-sm">
            {[
              "Demand letter before filing",
              "Court-ready form drafts",
              "Service and hearing prep workflow",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-success" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="flex min-h-[calc(100vh-4rem)] flex-col px-4 py-8 sm:px-6 lg:min-h-screen lg:px-10">
        <div className="mb-8 lg:hidden">
          <BrandLink />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
          <div className="rounded-lg border bg-card p-3 shadow-sm">{children}</div>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            Filed is not a law firm and does not provide legal advice. You
            review and sign every document before it is used.
          </p>
        </div>
      </section>
    </main>
  );
}
