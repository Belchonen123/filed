import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type DemandLetterData = {
  date: string; // human-readable
  fromName: string;
  fromAddress: string[]; // multiline
  toName: string;
  toAddress: string[];
  re: string;
  body: string[]; // paragraphs (plain text, no markdown)
  demandLine: string; // single bold-emphasis line
  deadline: string; // "within 14 days of receipt of this letter"
  closing: string; // "Sincerely,"
  signerName: string;
  caseRef?: string; // small footer ref
};

const MARGIN = 72;
const PAGE_W = 612;
const PAGE_H = 792;
const LINE_H = 14;
const PARA_GAP = 8;

export async function buildDemandLetterPDF(d: DemandLetterData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  let page = pdf.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;
  const maxW = PAGE_W - MARGIN * 2;

  const drawLine = (text: string, opts: { font?: any; size?: number } = {}) => {
    const f = opts.font ?? font;
    const size = opts.size ?? 11;
    if (y < MARGIN + 40) {
      page = pdf.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - MARGIN;
    }
    page.drawText(text, { x: MARGIN, y, font: f, size, color: rgb(0, 0, 0) });
    y -= LINE_H;
  };

  const drawWrapped = (text: string, opts: { font?: any; size?: number } = {}) => {
    const f = opts.font ?? font;
    const size = opts.size ?? 11;
    const words = text.split(/\s+/);
    let line = "";
    for (const w of words) {
      const test = line ? line + " " + w : w;
      if (f.widthOfTextAtSize(test, size) > maxW) {
        drawLine(line, opts);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) drawLine(line, opts);
  };

  // Sender block
  drawLine(d.fromName);
  d.fromAddress.forEach((l) => drawLine(l));
  y -= PARA_GAP;
  drawLine(d.date);
  y -= PARA_GAP;

  // Recipient block
  drawLine(d.toName);
  d.toAddress.forEach((l) => drawLine(l));
  y -= PARA_GAP;

  drawLine(`Re: ${d.re}`, { font: bold });
  y -= PARA_GAP;

  drawWrapped("Dear " + d.toName + ",");
  y -= PARA_GAP;

  for (const para of d.body) {
    drawWrapped(para);
    y -= PARA_GAP;
  }

  drawWrapped(d.demandLine, { font: bold });
  y -= PARA_GAP;

  drawWrapped(
    `I expect resolution ${d.deadline}. If I do not hear from you by that date, I will file a small-claims action in district court without further notice.`,
  );
  y -= PARA_GAP * 2;

  drawLine(d.closing);
  y -= LINE_H * 2;
  drawLine(d.signerName);
  drawLine(`Date: ${d.date}`);

  if (d.caseRef) {
    page.drawText(d.caseRef, {
      x: MARGIN,
      y: MARGIN / 2,
      font,
      size: 8,
      color: rgb(0.4, 0.4, 0.4),
    });
  }

  return await pdf.save();
}
