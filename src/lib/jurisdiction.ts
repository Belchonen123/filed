// Michigan district court resolver.
// Defendant's residence/place of business controls venue for small claims (MCR 4.302).
// v1 covers the top counties — extend as needed.

type CourtRow = {
  county: string;
  court: string;
  division: string;
  address: string;
  efiling: "mifile" | "email" | "paper";
  filingFeeCents: number;
};

const COURTS: Record<string, CourtRow> = {
  wayne: {
    county: "Wayne",
    court: "36th District Court",
    division: "Small Claims",
    address: "421 Madison St, Detroit, MI 48226",
    efiling: "mifile",
    filingFeeCents: 4500,
  },
  oakland: {
    county: "Oakland",
    court: "Oakland County District Court",
    division: "Small Claims",
    address: "1200 N Telegraph Rd, Pontiac, MI 48341",
    efiling: "mifile",
    filingFeeCents: 4500,
  },
  macomb: {
    county: "Macomb",
    court: "Macomb County District Court",
    division: "Small Claims",
    address: "40 N Main St, Mount Clemens, MI 48043",
    efiling: "mifile",
    filingFeeCents: 4500,
  },
  washtenaw: {
    county: "Washtenaw",
    court: "14A District Court",
    division: "Small Claims",
    address: "4133 Washtenaw Ave, Ann Arbor, MI 48108",
    efiling: "email",
    filingFeeCents: 4500,
  },
  kent: {
    county: "Kent",
    court: "61st District Court",
    division: "Small Claims",
    address: "180 Ottawa Ave NW, Grand Rapids, MI 49503",
    efiling: "mifile",
    filingFeeCents: 4500,
  },
};

export function resolveVenue(countyHint?: string): CourtRow {
  const key = (countyHint ?? "").toLowerCase().replace(/\s+county/, "").trim();
  return COURTS[key] ?? COURTS.wayne;
}

export function statuteDeadline(triggerDateMs: number, years: number) {
  return triggerDateMs + years * 365.25 * 24 * 60 * 60 * 1000;
}

export function statuteStatus(deadlineMs: number) {
  const now = Date.now();
  if (now > deadlineMs) return "expired" as const;
  if (deadlineMs - now < 90 * 24 * 60 * 60 * 1000) return "warn" as const;
  return "ok" as const;
}
