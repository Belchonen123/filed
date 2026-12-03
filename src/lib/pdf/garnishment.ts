import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type GarnishmentData = {
  court: string;
  county: string;
  caseNumber: string;
  judgmentDate: string;
  amountOfJudgmentCents: number;
  plaintiffName: string;
  plaintiffAddress: string[];
  defendantName: string;
  defendantSSNLast4?: string;
  garnisheeName: string; // employer / bank
  garnisheeAddress: string[];
  kind: "periodic" | "non_periodic"; // wages vs. bank account
};

export async function buildGarnishmentPDF(d: GarnishmentData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([612, 792]);
  let y = 740;
  const m = 54;
  const t = (s: string, x: number, yy: number, opts: any = {}) =>
    page.drawText(s, { x, y: yy, font: opts.f ?? font, size: opts.size ?? 10, color: rgb(0, 0, 0) });

  t("REQUEST AND WRIT FOR GARNISHMENT", 130, y, { f: bold, size: 13 });
  y -= 14;
  t(d.kind === "periodic" ? "(Periodic — Wages)" : "(Non-Periodic — Bank/Other)", 220, y);
  y -= 24;
  t(`${d.court} — ${d.county} County`, m, y);
  y -= 14;
  t(`Case No. ${d.caseNumber}`, m, y);
  y -= 24;

  const row = (l: string, val: string) => {
    t(l, m, y, { f: bold });
    t(val, m + 180, y);
    y -= 16;
  };
  row("Plaintiff:", d.plaintiffName);
  d.plaintiffAddress.forEach((line) => {
    t(line, m + 180, y);
    y -= 14;
  });
  y -= 4;
  row("Defendant:", d.defendantName);
  if (d.defendantSSNLast4) row("SSN (last 4):", d.defendantSSNLast4);
  row("Judgment date:", d.judgmentDate);
  row("Judgment amount:", `$${(d.amountOfJudgmentCents / 100).toFixed(2)}`);
  y -= 6;
  row("Garnishee:", d.garnisheeName);
  d.garnisheeAddress.forEach((line) => {
    t(line, m + 180, y);
    y -= 14;
  });

  y -= 12;
  t(
    "Plaintiff requests issuance of this writ pursuant to MCL 600.4011. Plaintiff certifies that the judgment is unsatisfied in the amount stated.",
    m,
    y,
    { size: 9 },
  );
  y -= 30;
  t("Date: ____________________", m, y);
  t("Plaintiff signature: ____________________________", m + 220, y);
  y -= 20;
  t(`Name: ${d.plaintiffName}`, m + 220, y);

  page.drawText("Prepared with Filed (filedapp.com). Plaintiff is self-represented.", {
    x: m,
    y: 28,
    font,
    size: 8,
    color: rgb(0.4, 0.4, 0.4),
  });
  return await pdf.save();
}
