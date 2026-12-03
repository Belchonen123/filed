// Resend wrapper. No-op when RESEND_API_KEY is missing.

import { Resend } from "resend";

const FROM = process.env.RESEND_FROM || "Filed <noreply@filedapp.com>";

export type EmailArgs = {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
};

export async function sendEmail(args: EmailArgs): Promise<{ ok: boolean; id?: string; stub: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email stub] to=${args.to} subject="${args.subject}"`);
    return { ok: true, stub: true };
  }
  try {
    const r = new Resend(key);
    const res = await r.emails.send({
      from: FROM,
      to: args.to,
      subject: args.subject,
      html: args.html,
      replyTo: args.replyTo,
    });
    if ((res as any).error) {
      return { ok: false, stub: false, error: (res as any).error?.message };
    }
    return { ok: true, stub: false, id: (res as any).data?.id };
  } catch (e: any) {
    return { ok: false, stub: false, error: e?.message };
  }
}

// Templated emails.

export const emails = {
  demandSent: (args: {
    plaintiffName: string;
    defendantName: string;
    trackingNumber?: string;
    waitDays: number;
  }) => ({
    subject: `Demand letter sent to ${args.defendantName}`,
    html: `
      <p>Hi ${args.plaintiffName},</p>
      <p>Your demand letter to <strong>${args.defendantName}</strong> is on its way.</p>
      ${args.trackingNumber ? `<p>Certified mail tracking: <code>${args.trackingNumber}</code></p>` : ""}
      <p>If they don't respond within ${args.waitDays} days, you can escalate to filing.</p>
      <p>— Filed</p>
    `,
  }),
  hearingReminder: (args: {
    plaintiffName: string;
    when: string;
    where: string;
    caseTitle: string;
  }) => ({
    subject: `Hearing tomorrow: ${args.caseTitle}`,
    html: `
      <p>Hi ${args.plaintiffName},</p>
      <p>Your hearing is at <strong>${args.when}</strong> at <strong>${args.where}</strong>.</p>
      <p>Checklist:</p>
      <ul>
        <li>Photo ID</li>
        <li>3 copies of every exhibit</li>
        <li>Notes on the elements of your claim + damages calculation</li>
        <li>Dress: business casual minimum</li>
      </ul>
      <p>Tonight: open the case in Filed and run a hearing rehearsal with the AI judge.</p>
      <p>— Filed</p>
    `,
  }),
  filedConfirmation: (args: {
    plaintiffName: string;
    court: string;
    caseNumber: string;
  }) => ({
    subject: `Filed: case ${args.caseNumber} (${args.court})`,
    html: `
      <p>Hi ${args.plaintiffName},</p>
      <p>Your DC-84 has been filed.</p>
      <ul>
        <li>Court: <strong>${args.court}</strong></li>
        <li>Case number: <strong>${args.caseNumber}</strong></li>
      </ul>
      <p>Next step: arrange service of process on the defendant.</p>
      <p>— Filed</p>
    `,
  }),
};
