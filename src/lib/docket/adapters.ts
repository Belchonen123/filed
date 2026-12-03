// Per-county docket adapter framework. Each adapter takes a case number and returns
// events + hearings. v1 ships stub adapters that mirror the interface so the cron
// works end-to-end; Sprint 5.2 swaps real Playwright implementations in.

export type DocketEvent = { ts: number; description: string; source: string };
export type DocketHearing = {
  date: number;
  time: string;
  location: string;
  type: string;
};
export type DocketSnapshot = {
  events: DocketEvent[];
  hearings: DocketHearing[];
};

export interface DocketAdapter {
  county: string;
  fetch(caseNumber: string): Promise<DocketSnapshot>;
}

const stubAdapter = (county: string): DocketAdapter => ({
  county,
  async fetch() {
    // TODO: real Playwright per-county scrapers (Wayne ROD eAccess, Oakland 1Court, Macomb iCourt)
    return { events: [], hearings: [] };
  },
});

export const ADAPTERS: Record<string, DocketAdapter> = {
  wayne: stubAdapter("Wayne"),
  oakland: stubAdapter("Oakland"),
  macomb: stubAdapter("Macomb"),
  washtenaw: stubAdapter("Washtenaw"),
  kent: stubAdapter("Kent"),
};

export function adapterFor(countyName?: string): DocketAdapter | undefined {
  if (!countyName) return undefined;
  return ADAPTERS[countyName.toLowerCase().replace(/\s+county/, "").trim()];
}
