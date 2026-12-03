"use client";

/* eslint-disable react-hooks/set-state-in-effect */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { CheckCircle2, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import { JURISDICTIONS, getJurisdiction } from "@/lib/jurisdictions";
import {
  Button,
  CheckboxRow,
  FieldLabel,
  LoadingRows,
  Notice,
  PageHeader,
  SectionTitle,
  SelectInput,
  Surface,
  TextInput,
} from "@/components/ui/app-primitives";

type ProfileForm = {
  fullLegalName: string;
  dateOfBirth: string;
  phone: string;
  preferredState: string;
  countyOfResidence: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
  notificationEmail: boolean;
  notificationSms: boolean;
  identityDocumentLabel: string;
};

const EMPTY_FORM: ProfileForm = {
  fullLegalName: "",
  dateOfBirth: "",
  phone: "",
  preferredState: "MI",
  countyOfResidence: "",
  line1: "",
  line2: "",
  city: "",
  state: "MI",
  zip: "",
  notificationEmail: true,
  notificationSms: false,
  identityDocumentLabel: "",
};

export default function SettingsPage() {
  const me = useQuery(api.users.current);
  const update = useMutation(api.users.updateProfile);
  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const loadedForm = useMemo<ProfileForm | null>(() => {
    if (!me) return null;
    return {
      fullLegalName: me.fullLegalName ?? "",
      dateOfBirth: me.dateOfBirth ?? "",
      phone: me.phone ?? "",
      preferredState: me.preferredState ?? me.address?.state ?? "MI",
      countyOfResidence: me.countyOfResidence ?? "",
      line1: me.address?.line1 ?? "",
      line2: me.address?.line2 ?? "",
      city: me.address?.city ?? "",
      state: me.address?.state ?? "MI",
      zip: me.address?.zip ?? "",
      notificationEmail: me.notificationEmail ?? true,
      notificationSms: me.notificationSms ?? false,
      identityDocumentLabel: me.identityDocumentLabel ?? "",
    };
  }, [me]);

  useEffect(() => {
    if (loadedForm) setForm(loadedForm);
  }, [loadedForm]);

  const preferredJurisdiction = getJurisdiction(form.preferredState);
  const counties = preferredJurisdiction?.counties ?? [];
  const unsupportedState = preferredJurisdiction?.status === "waitlist";

  async function save() {
    setBusy(true);
    try {
      await update({
        fullLegalName: clean(form.fullLegalName),
        dateOfBirth: clean(form.dateOfBirth),
        phone: clean(form.phone),
        preferredState: clean(form.preferredState),
        countyOfResidence: clean(form.countyOfResidence),
        notificationEmail: form.notificationEmail,
        notificationSms: form.notificationSms,
        identityDocumentLabel: clean(form.identityDocumentLabel),
        address: form.line1.trim()
          ? {
              line1: form.line1.trim(),
              line2: clean(form.line2),
              city: form.city.trim(),
              state: form.state.trim().toUpperCase(),
              zip: form.zip.trim(),
            }
          : undefined,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    } finally {
      setBusy(false);
    }
  }

  async function wipeProfile() {
    if (!confirmWipe) {
      setConfirmWipe(true);
      return;
    }
    setBusy(true);
    try {
      await update({
        fullLegalName: undefined,
        dateOfBirth: undefined,
        phone: undefined,
        preferredState: "MI",
        countyOfResidence: undefined,
        notificationEmail: false,
        notificationSms: false,
        identityDocumentLabel: undefined,
        address: undefined,
      });
      setForm(EMPTY_FORM);
      setConfirmWipe(false);
    } finally {
      setBusy(false);
    }
  }

  if (me === undefined) return <LoadingRows rows={4} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Settings"
        title="Profile and preferences"
        description="Keep the identity, contact, and jurisdiction details that flow into demand letters, court forms, notices, and support escalations."
        action={
          <Link
            href="/app/account"
            className="inline-flex h-10 items-center gap-2 rounded-md border bg-card px-4 text-sm font-medium hover:bg-accent"
          >
            <ShieldCheck className="h-4 w-4" />
            Account security
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_0.85fr]">
        <Surface className="space-y-5">
          <SectionTitle description="Used on court forms and filing packets. Security-sensitive changes stay in Clerk.">
            Legal identity
          </SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full legal name">
              <TextInput
                value={form.fullLegalName}
                onChange={(event) =>
                  setForm({ ...form, fullLegalName: event.target.value })
                }
                placeholder="Jane A. Plaintiff"
              />
            </Field>
            <Field label="Date of birth">
              <TextInput
                type="date"
                value={form.dateOfBirth}
                onChange={(event) =>
                  setForm({ ...form, dateOfBirth: event.target.value })
                }
              />
            </Field>
            <Field label="Phone">
              <TextInput
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
                placeholder="(555) 123-4567"
              />
            </Field>
            <Field label="Optional ID reference">
              <TextInput
                value={form.identityDocumentLabel}
                onChange={(event) =>
                  setForm({ ...form, identityDocumentLabel: event.target.value })
                }
                placeholder="Driver license on file, last 4 only"
              />
            </Field>
          </div>

          <SectionTitle description="Configured states are usable now; waitlist states route to support.">
            Jurisdiction
          </SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Preferred state">
              <SelectInput
                value={form.preferredState}
                onChange={(event) =>
                  setForm({
                    ...form,
                    preferredState: event.target.value,
                    state: event.target.value,
                    countyOfResidence: "",
                  })
                }
              >
                {JURISDICTIONS.map((jurisdiction) => (
                  <option key={jurisdiction.state} value={jurisdiction.state}>
                    {jurisdiction.name}
                    {jurisdiction.status === "waitlist" ? " (waitlist)" : ""}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="County of residence">
              {counties.length > 0 ? (
                <SelectInput
                  value={form.countyOfResidence}
                  onChange={(event) =>
                    setForm({ ...form, countyOfResidence: event.target.value })
                  }
                >
                  <option value="">Select county</option>
                  {counties.map((county) => (
                    <option key={county} value={county}>
                      {county}
                    </option>
                  ))}
                </SelectInput>
              ) : (
                <TextInput
                  value={form.countyOfResidence}
                  onChange={(event) =>
                    setForm({ ...form, countyOfResidence: event.target.value })
                  }
                  placeholder="Join waitlist first"
                  disabled={unsupportedState}
                />
              )}
            </Field>
          </div>
          {unsupportedState && (
            <Notice tone="warning">
              {preferredJurisdiction?.name} is not configured yet. Save your
              profile and contact support to join the launch list.
            </Notice>
          )}

          <SectionTitle>Mailing address</SectionTitle>
          <div className="space-y-3">
            <TextInput
              value={form.line1}
              onChange={(event) => setForm({ ...form, line1: event.target.value })}
              placeholder="Street address"
            />
            <TextInput
              value={form.line2}
              onChange={(event) => setForm({ ...form, line2: event.target.value })}
              placeholder="Apt, suite, or unit"
            />
            <div className="grid gap-3 sm:grid-cols-[1fr_96px_120px]">
              <TextInput
                value={form.city}
                onChange={(event) => setForm({ ...form, city: event.target.value })}
                placeholder="City"
              />
              <TextInput
                value={form.state}
                onChange={(event) =>
                  setForm({ ...form, state: event.target.value.toUpperCase() })
                }
                placeholder="State"
              />
              <TextInput
                value={form.zip}
                onChange={(event) => setForm({ ...form, zip: event.target.value })}
                placeholder="ZIP"
              />
            </div>
          </div>

          <SectionTitle>Notifications</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <CheckboxRow
              checked={form.notificationEmail}
              onChange={(checked) => setForm({ ...form, notificationEmail: checked })}
              label="Email updates"
              description="Case milestones, document review, billing, and support replies."
            />
            <CheckboxRow
              checked={form.notificationSms}
              onChange={(checked) => setForm({ ...form, notificationSms: checked })}
              label="SMS reminders"
              description="Deadline and hearing-prep reminders when a phone number is present."
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t pt-4">
            <Button onClick={save} disabled={busy} loading={busy}>
              Save profile
            </Button>
            <Button
              variant="secondary"
              onClick={() => loadedForm && setForm(loadedForm)}
              disabled={busy || !loadedForm}
            >
              <RotateCcw className="h-4 w-4" />
              Discard changes
            </Button>
            {saved && (
              <span className="inline-flex items-center gap-1 text-xs text-success">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Saved
              </span>
            )}
          </div>
        </Surface>

        <div className="space-y-4">
          <Surface tone="primary">
            <SectionTitle description="Filed uses Clerk for email, password, MFA, sessions, and account deletion so those controls stay hardened by the auth provider.">
              Account security
            </SectionTitle>
            <Link
              href="/app/account"
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <ShieldCheck className="h-4 w-4" />
              Open security center
            </Link>
          </Surface>

          <Surface tone="warning">
            <SectionTitle description="Profile wiping clears local profile fields. Account deletion is handled by Clerk from Account security.">
              Data controls
            </SectionTitle>
            <Button
              variant={confirmWipe ? "danger" : "secondary"}
              onClick={wipeProfile}
              disabled={busy}
              className="mt-4"
            >
              <Trash2 className="h-4 w-4" />
              {confirmWipe ? "Confirm wipe profile data" : "Wipe profile data"}
            </Button>
          </Surface>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <FieldLabel>{label}</FieldLabel>
      {children}
    </div>
  );
}

function clean(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}
