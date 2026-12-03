// DC-84 "Affidavit and Claim, Small Claims" — Michigan SCAO form.
// v1 generates a clean facsimile from scratch (matches the SCAO field structure).
// v2 will overlay onto the official SCAO PDF once we have it cached locally.

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type DC84Data = {
  court: string; // e.g. "36th District Court"
  courtAddress: string;
  county: string;
  caseNumber?: string; // assigned after filing
  judge?: string;

  plaintiffName: string;
  plaintiffAddress: string[];
  plaintiffPhone?: string;

  defendantName: string;
  defendantAddress: string[];
  defendantPhone?: string;

  amountClaimedCents: number;
  statementOfClaim: string; // 200-word ceiling
  filingDate: string;
};

const PAGE_W = 612;
const PAGE_H = 792;
const M = 54;

export async function buildDC84PDF(d: DC84Data): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - M;

  const text = (s: string, x: number, yy: number, opts: { f?: any; size?: number } = {}) =>
    page.drawText(s, { x, y: yy, font: opts.f ?? font, size: opts.size ?? 10, color: rgb(0, 0, 0) });
  const box = (x: number, yy: number, w: number, h: number) =>
    page.drawRectangle({ x, y: yy - h, width: w, height: h, borderColor: rgb(0, 0, 0), borderWidth: 0.8 });

  const wrapDraw = (s: string, x: number, startY: number, w: number, size = 10) => {
    const words = s.split(/\s+/);
    let line = "";
    let yy = startY;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) > w) {
        text(line, x, yy, { size });
        yy -= size + 3;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) text(line, x, yy, { size });
    return yy - size - 3;
  };

  // Header
  text("STATE OF MICHIGAN", PAGE_W / 2 - 50, y, { f: bold, size: 11 });
  y -= 14;
  text(d.court.toUpperCase(), PAGE_W / 2 - font.widthOfTextAtSize(d.court.toUpperCase(), 10) / 2, y, { f: bold });
  y -= 12;
  text(`COUNTY OF ${d.county.toUpperCase()}`, PAGE_W / 2 - 50, y);
  y -= 18;

  text("AFFIDAVIT AND CLAIM, SMALL CLAIMS", PAGE_W / 2 - 110, y, { f: bold, size: 12 });
  y -= 8;
  text("DC 84 (3/24)", PAGE_W - M - 60, y, { size: 8 });
  y -= 18;

  // Caption boxes
  box(M, y, (PAGE_W - 2 * M) / 2 - 5, 110);
  box(M + (PAGE_W - 2 * M) / 2 + 5, y, (PAGE_W - 2 * M) / 2 - 5, 110);

  text("Plaintiff", M + 6, y - 12, { f: bold, size: 8 });
  text(d.plaintiffName, M + 6, y - 26);
  d.plaintiffAddress.forEach((line, i) => text(line, M + 6, y - 40 - i * 12, { size: 9 }));
  if (d.plaintiffPhone) text(`Phone: ${d.plaintiffPhone}`, M + 6, y - 90, { size: 9 });

  const rightX = M + (PAGE_W - 2 * M) / 2 + 11;
  text("Defendant", rightX, y - 12, { f: bold, size: 8 });
  text(d.defendantName, rightX, y - 26);
  d.defendantAddress.forEach((line, i) => text(line, rightX, y - 40 - i * 12, { size: 9 }));
  if (d.defendantPhone) text(`Phone: ${d.defendantPhone}`, rightX, y - 90, { size: 9 });

  y -= 130;

  // Case info row
  box(M, y, PAGE_W - 2 * M, 28);
  text("CASE NO.", M + 6, y - 10, { f: bold, size: 8 });
  text(d.caseNumber ?? "(assigned by court)", M + 6, y - 22, { size: 10 });
  text("JUDGE", M + 200, y - 10, { f: bold, size: 8 });
  text(d.judge ?? "(assigned by court)", M + 200, y - 22, { size: 10 });
  text("FILED", M + 380, y - 10, { f: bold, size: 8 });
  text(d.filingDate, M + 380, y - 22, { size: 10 });

  y -= 50;

  // Amount
  text("Amount of Claim:", M, y, { f: bold });
  text(`$${(d.amountClaimedCents / 100).toFixed(2)}`, M + 120, y);
  y -= 24;

  text("Statement of Claim", M, y, { f: bold });
  y -= 14;
  box(M, y, PAGE_W - 2 * M, 360);
  wrapDraw(d.statementOfClaim, M + 6, y - 14, PAGE_W - 2 * M - 12, 10);

  y -= 380;

  // Verification + signature
  text(
    "I declare under the penalties of perjury that this affidavit has been examined by me and that its contents are true to the best of my information, knowledge, and belief.",
    M,
    y,
    { size: 9 },
  );
  y -= 30;

  text("Date: " + d.filingDate, M, y);
  text("Plaintiff signature: ____________________________", M + 220, y);
  y -= 20;
  text(`Name (typed): ${d.plaintiffName}`, M + 220, y);

  // Footer
  page.drawText("Prepared with Filed (filedapp.com). Plaintiff is self-represented.", {
    x: M,
    y: 28,
    font,
    size: 8,
    color: rgb(0.4, 0.4, 0.4),
  });

  return await pdf.save();
}
