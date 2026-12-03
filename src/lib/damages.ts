// Deterministic damages calculator. Money in cents.
// Returns the same shape stored on cases.damages.

export type Breakdown = { label: string; amountCents: number; basis: string };
export type Damages = {
  principalCents: number;
  penaltyCents: number;
  feeCents: number;
  interestCents: number;
  totalCents: number;
  breakdown: Breakdown[];
};

const FILING_FEE_CENTS = 4500; // Michigan small claims, typical
const STATUTORY_COSTS_CENTS = 2500; // attorney fee proxy / costs

function dollarsToCents(v: unknown): number {
  // Always treat input as dollars. "1250" or 1250 → $1,250.00 → 125000 cents.
  if (typeof v === "number") return Math.round(v * 100);
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/[^\d.\-]/g, ""));
    return isFinite(n) ? Math.round(n * 100) : 0;
  }
  return 0;
}

function depositDamages(fields: any, badFaith: boolean): Damages {
  const principal = dollarsToCents(fields.depositAmount);
  const penalty = badFaith ? principal * 2 : 0;
  const breakdown: Breakdown[] = [
    { label: "Security deposit", amountCents: principal, basis: "MCL 554.613(1)" },
  ];
  if (penalty) {
    breakdown.push({
      label: "Statutory penalty (2× deposit)",
      amountCents: penalty,
      basis: "MCL 554.613(2) — bad-faith withholding",
    });
  }
  breakdown.push({
    label: "Filing fee",
    amountCents: FILING_FEE_CENTS,
    basis: "MCL 600.2529",
  });
  breakdown.push({
    label: "Statutory costs",
    amountCents: STATUTORY_COSTS_CENTS,
    basis: "MCR 2.625",
  });
  return sum({ principal, penalty, fee: FILING_FEE_CENTS + STATUTORY_COSTS_CENTS, interest: 0, breakdown });
}

function unpaidBalanceDamages(fields: any, opts: { withInterest?: boolean } = {}): Damages {
  const agreed = dollarsToCents(fields.agreedPrice ?? fields.loanAmount ?? fields.purchasePrice);
  const paid = dollarsToCents(fields.amountPaid ?? fields.amountRepaid ?? 0);
  const principal = Math.max(0, agreed - paid);
  let interest = 0;
  if (opts.withInterest) {
    // 5% per annum simple, since approximate date if available
    const dateStr = fields.completionDate ?? fields.loanDate ?? fields.invoiceSent;
    const t = Date.parse(dateStr ?? "");
    if (isFinite(t)) {
      const years = (Date.now() - t) / (1000 * 60 * 60 * 24 * 365.25);
      interest = Math.round(principal * 0.05 * Math.max(0, years));
    }
  }
  const breakdown: Breakdown[] = [
    { label: "Unpaid balance", amountCents: principal, basis: "Contract" },
  ];
  if (interest) {
    breakdown.push({ label: "Statutory interest (5%)", amountCents: interest, basis: "MCL 600.6013" });
  }
  breakdown.push({ label: "Filing fee", amountCents: FILING_FEE_CENTS, basis: "MCL 600.2529" });
  return sum({ principal, penalty: 0, fee: FILING_FEE_CENTS, interest, breakdown });
}

function refundPlusIncidentals(fields: any): Damages {
  const principal = dollarsToCents(fields.purchasePrice);
  const incidentals = dollarsToCents(fields.incidentalCosts ?? 0);
  const breakdown: Breakdown[] = [
    { label: "Refund", amountCents: principal, basis: "UCC §2-711" },
  ];
  if (incidentals) {
    breakdown.push({ label: "Incidental damages", amountCents: incidentals, basis: "UCC §2-715" });
  }
  breakdown.push({ label: "Filing fee", amountCents: FILING_FEE_CENTS, basis: "MCL 600.2529" });
  return sum({ principal: principal + incidentals, penalty: 0, fee: FILING_FEE_CENTS, interest: 0, breakdown });
}

function autoMinitort(fields: any, capCents: number): Damages {
  const repair = dollarsToCents(fields.repairCost);
  const capped = Math.min(repair, capCents);
  const breakdown: Breakdown[] = [
    {
      label: capped < repair ? "Repair cost (capped at mini-tort limit)" : "Repair cost",
      amountCents: capped,
      basis: "MCL 500.3135(3)(e)",
    },
    { label: "Filing fee", amountCents: FILING_FEE_CENTS, basis: "MCL 600.2529" },
  ];
  return sum({ principal: capped, penalty: 0, fee: FILING_FEE_CENTS, interest: 0, breakdown });
}

function sum({
  principal,
  penalty,
  fee,
  interest,
  breakdown,
}: {
  principal: number;
  penalty: number;
  fee: number;
  interest: number;
  breakdown: Breakdown[];
}): Damages {
  const total = principal + penalty + fee + interest;
  return {
    principalCents: principal,
    penaltyCents: penalty,
    feeCents: fee,
    interestCents: interest,
    totalCents: total,
    breakdown,
  };
}

export function calcDamages(
  claimType: string,
  fields: any,
  signals: { badFaith?: boolean } = {},
): Damages {
  switch (claimType) {
    case "deposit":
      return depositDamages(fields ?? {}, !!signals.badFaith);
    case "contractor":
      return unpaidBalanceDamages(fields ?? {}, { withInterest: true });
    case "loan":
      return unpaidBalanceDamages(fields ?? {}, { withInterest: true });
    case "goods":
      return refundPlusIncidentals(fields ?? {});
    case "auto_damage":
      return autoMinitort(fields ?? {}, 300000);
    default:
      return sum({ principal: 0, penalty: 0, fee: 0, interest: 0, breakdown: [] });
  }
}
