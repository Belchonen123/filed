// Tyler MiFILE submission wrapper. Real integration requires Tyler EFM credentials;
// v1 returns a stub envelope so the rest of the flow works in dev/demo.

export type FileSubmission = {
  caseId: string;
  court: string;
  county: string;
  pdfUrls: string[];
  feeCents: number;
};

export type FileReceipt = {
  envelopeId: string;
  caseNumber?: string;
  submittedAt: string;
  stub: boolean;
  channel: "mifile" | "email" | "paper";
};

export async function submitMiFile(args: FileSubmission): Promise<FileReceipt> {
  // TODO: real Tyler Odyssey EFM SOAP/REST call once credentials are issued.
  return {
    envelopeId: `stub-env-${Date.now()}`,
    caseNumber: `${new Date().getFullYear()}-SC-${Math.floor(Math.random() * 90000 + 10000)}`,
    submittedAt: new Date().toISOString(),
    stub: true,
    channel: "mifile",
  };
}
