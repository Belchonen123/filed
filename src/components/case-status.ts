// Shared status metadata for cases.

export type CaseStatus =
  | "intake"
  | "triaged"
  | "demand_sent"
  | "demand_responded"
  | "filing_drafted"
  | "filed"
  | "served"
  | "hearing_set"
  | "settled"
  | "judgment"
  | "lost"
  | "closed";

type Tone = "neutral" | "primary" | "success" | "warning" | "destructive";

type Meta = { label: string; tone: Tone; stepIndex: number };

export const STATUS_META: Record<CaseStatus, Meta> = {
  intake: { label: "Intake", tone: "neutral", stepIndex: 0 },
  triaged: { label: "Triaged", tone: "primary", stepIndex: 1 },
  demand_sent: { label: "Demand sent", tone: "primary", stepIndex: 2 },
  demand_responded: { label: "Response received", tone: "warning", stepIndex: 2 },
  filing_drafted: { label: "Filing drafted", tone: "primary", stepIndex: 3 },
  filed: { label: "Filed", tone: "success", stepIndex: 4 },
  served: { label: "Served", tone: "success", stepIndex: 5 },
  hearing_set: { label: "Hearing set", tone: "warning", stepIndex: 6 },
  settled: { label: "Settled", tone: "success", stepIndex: 7 },
  judgment: { label: "Judgment", tone: "success", stepIndex: 7 },
  lost: { label: "Lost", tone: "destructive", stepIndex: 7 },
  closed: { label: "Closed", tone: "neutral", stepIndex: 7 },
};

export const STAGES = [
  "Intake",
  "Triage",
  "Demand",
  "Draft",
  "File",
  "Serve",
  "Hearing",
  "Outcome",
] as const;
