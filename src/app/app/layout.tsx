import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { PlusCircle } from "lucide-react";
import { EnsureUser } from "@/components/ensure-user";
import { AppNav } from "@/components/app-nav";
import { BrandLink } from "@/components/brand";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <BrandLink href="/app" />
            <AppNav />
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/app/cases/new"
              className="hidden h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-90 sm:inline-flex"
            >
              <PlusCircle className="h-4 w-4" />
              New case
            </Link>
            <UserButton />
          </div>
        </div>
      </header>
      <EnsureUser />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
      <footer className="mt-auto border-t bg-card/30">
        <div className="mx-auto max-w-7xl px-4 py-4 text-[11px] leading-relaxed text-muted-foreground sm:px-6">
          Filed is not a law firm. Documents are prepared with your input; you
          review and sign every one.{" "}
          <Link href="/legal/terms" className="underline hover:text-foreground">
            Terms
          </Link>{" "}
          <Link href="/legal/privacy" className="underline hover:text-foreground">
            Privacy
          </Link>{" "}
          <Link href="/legal/disclaimer" className="underline hover:text-foreground">
            Legal disclaimer
          </Link>
        </div>
      </footer>
    </div>
  );
}
