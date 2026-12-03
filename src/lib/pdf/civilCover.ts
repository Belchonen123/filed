import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type CivilCoverData = {
  court: string;
  county: string;
  plaintiffName: string;
  defendantName: string;
  natureOfClaim: string;
  amountClaimedCents: number;
  juryDemand: boolean;
  caseCategory: "GC" | "SC"; // general civil / small claims
  attorneyForPlaintiff: "self-represented";
};

export async function buildCivilCoverPDF(d: CivilCoverData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([612, 792]);
  let y = 740;
  const m = 54;

  const t = (s: string, x: number, yy: number, opts: any = {}) =>
    page.drawText(s, { x, y: yy, font: opts.f ?? font, size: opts.size ?? 10, color: rgb(0, 0, 0) });

  t("CIVIL CASE COVER SHEET", m, y, { f: bold, size: 14 });
  y -= 18;
  t(`${d.court} — ${d.county} County`, m, y);
  y -= 30;

  const row = (label: string, value: string) => {
    t(label, m, y, { f: bold });
    t(value, m + 180, y);
    y -= 18;
  };

  row("Plaintiff:", d.plaintiffName);
  row("Defendant:", d.defendantName);
  row("Case category:", d.caseCategory === "SC" ? "Small Claims" : "General Civil");
  row("Nature of claim:", d.natureOfClaim);
  row("Amount claimed:", `$${(d.amountClaimedCents / 100).toFixed(2)}`);
  row("Jury demand:", d.juryDemand ? "Yes" : "No");
  row("Attorney:", "Self-represented");

  y -= 12;
  t(
    "Filed certifies, to the best of plaintiff's information, knowledge, and belief, that this complaint is not frivolous.",
    m,
    y,
    { size: 9 },
  );

  page.drawText("Prepared with Filed (filedapp.com). Plaintiff is self-represented.", {
    x: m,
    y: 28,
    font,
    size: 8,
    color: rgb(0.4, 0.4, 0.4),
  });
  return await pdf.save();
}
