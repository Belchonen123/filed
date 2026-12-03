"use client";

import { UserProfile } from "@clerk/nextjs";
import { ShieldCheck } from "lucide-react";
import { Notice, PageHeader, Surface } from "@/components/ui/app-primitives";

export default function AccountPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Security center"
        description="Manage email, password, MFA, active sessions, connected accounts, and account deletion through Clerk's hardened account controls."
      />
      <Notice tone="primary" icon={<ShieldCheck className="h-4 w-4" />}>
        Profile details used on legal documents stay in Settings. Authentication
        and account-security changes are handled here by Clerk.
      </Notice>
      <Surface className="overflow-hidden p-0">
        <UserProfile routing="hash" />
      </Surface>
    </div>
  );
}
