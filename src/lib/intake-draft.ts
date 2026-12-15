/**
 * The new-case draft: what is saved on this device, and the checklist that
 * says which inputs still need attention.
 *
 * One set of rules, used by the form, the checklist card and the "resume your
 * draft" card on the cases page, so they cannot disagree. Nothing here talks
 * to a server. Consent is deliberately not part of the saved draft: it is
 * asked again on every visit.
 */
import {
  CLAIM_TYPE_LABELS,
  getJurisdiction,
  type ClaimType,
} from "./jurisdictions";

export const INTAKE_DRAFT_KEY = "filed:new-case-draft";
export const NARRATIVE_MIN = 40;
const NARRATIVE_MAX = 20_000;
const SHORT_TEXT_MAX = 200;

export type IntakeDraft = {
  narrative: string;
  claimType: string;
  preferredState: string;
  county: string;
  opposingPartyName: string;
  targetDeadline: string;
};

export const EMPTY_INTAKE_DRAFT: IntakeDraft = {
  narrative: "",
  claimType: "",
  preferredState: "MI",
  county: "",
  opposingPartyName: "",
  targetDeadline: "",
};

const DRAFT_FIELDS = Object.keys(EMPTY_INTAKE_DRAFT) as (keyof IntakeDraft)[];

export type ChecklistItemId =
  | "state"
  | "county"
  | "opposingParty"
  | "story"
  | "deadline"
  | "consent";

export type ChecklistStatus = "done" | "attention" | "optional";

export type ChecklistItem = {
  id: ChecklistItemId;
  label: string;
  status: ChecklistStatus;
  /** One plain sentence: what is there, or what to do. */
  detail: string;
  /** DOM id of the input this item points at. */
  fieldId: string;
  required: boolean;
};

export type IntakeChecklist = {
  items: ChecklistItem[];
  attention: ChecklistItem[];
  requiredTotal: number;
  requiredDone: number;
  /** Every needed input is in, for at least one way of starting. */
  ready: boolean;
  /** "Classify and start" can run. */
  canClassify: boolean;
  /** "Begin guided intake" (manual pick) can run. */
  canPickManually: boolean;
  summary: string;
};

export const INTAKE_FIELD_IDS: Record<ChecklistItemId, string> = {
  state: "intake-state",
  county: "intake-county",
  opposingParty: "intake-opposing-party",
  story: "intake-narrative",
  deadline: "intake-deadline",
  consent: "intake-consent",
};

function supportedClaimType(draft: IntakeDraft): ClaimType | null {
  const supported = getJurisdiction(draft.preferredState)?.claimTypes ?? [];
  return supported.includes(draft.claimType as ClaimType)
    ? (draft.claimType as ClaimType)
    : null;
}

export function generatedCaseTitle(draft: IntakeDraft): string {
  if (!draft.claimType) return "";
  const label =
    CLAIM_TYPE_LABELS[draft.claimType as ClaimType] ?? draft.claimType;
  const other = draft.opposingPartyName.trim();
  return other ? `${label} against ${other}` : label;
}

function formatDeadline(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function buildIntakeChecklist(
  draft: IntakeDraft,
  { consented }: { consented: boolean },
): IntakeChecklist {
  const jurisdiction = getJurisdiction(draft.preferredState);
  const stateName = jurisdiction?.name ?? draft.preferredState;
  const stateOk = jurisdiction?.status === "configured";
  const countyOk =
    !!draft.county && !!jurisdiction?.counties.includes(draft.county);
  const storyLength = draft.narrative.trim().length;
  const storyOk = storyLength >= NARRATIVE_MIN;
  const claimType = supportedClaimType(draft);
  const other = draft.opposingPartyName.trim();

  const state: ChecklistItem = {
    id: "state",
    label: "State",
    required: true,
    fieldId: INTAKE_FIELD_IDS.state,
    status: stateOk ? "done" : "attention",
    detail: stateOk
      ? stateName
      : `${stateName} is not set up yet. Choose a state that is not marked “waitlist”.`,
  };

  const county: ChecklistItem = {
    id: "county",
    label: "County",
    required: true,
    fieldId: INTAKE_FIELD_IDS.county,
    status: countyOk ? "done" : "attention",
    detail: countyOk
      ? `${draft.county} County`
      : !stateOk
        ? "Choose a state first, then the county."
        : draft.county
          ? `“${draft.county}” is not a ${stateName} county. Choose the county again.`
          : "Choose a county.",
  };

  const opposingParty: ChecklistItem = {
    id: "opposingParty",
    label: "Opposing party",
    required: false,
    fieldId: INTAKE_FIELD_IDS.opposingParty,
    status: other ? "done" : "optional",
    detail: other || "Optional. Adds the other side’s name to the case title.",
  };

  const missing = NARRATIVE_MIN - storyLength;
  const story: ChecklistItem = {
    id: "story",
    label: "What happened",
    required: true,
    fieldId: INTAKE_FIELD_IDS.story,
    status: storyOk || claimType ? "done" : "attention",
    detail: storyOk
      ? `Described in ${storyLength.toLocaleString("en-US")} characters.` +
        (claimType ? ` Dispute type picked: ${CLAIM_TYPE_LABELS[claimType]}.` : "")
      : claimType
        ? `Dispute type picked: ${CLAIM_TYPE_LABELS[claimType]}.`
        : storyLength === 0
          ? `Describe what happened in at least ${NARRATIVE_MIN} characters, or pick a dispute type.`
          : `Add ${missing} more character${missing === 1 ? "" : "s"} to the description (${storyLength} so far), or pick a dispute type.`,
  };

  const deadline: ChecklistItem = {
    id: "deadline",
    label: "Deadline or response date",
    required: false,
    fieldId: INTAKE_FIELD_IDS.deadline,
    status: draft.targetDeadline ? "done" : "optional",
    detail: draft.targetDeadline
      ? formatDeadline(draft.targetDeadline)
      : "Optional. Leave it blank if there is no real date yet.",
  };

  const consent: ChecklistItem = {
    id: "consent",
    label: "Consent checkpoint",
    required: true,
    fieldId: INTAKE_FIELD_IDS.consent,
    status: consented ? "done" : "attention",
    detail: consented
      ? "Confirmed for this visit."
      : "Tick the consent box. It is not saved with a draft, so it is asked again on each visit.",
  };

  const items = [state, county, opposingParty, story, deadline, consent];
  const required = items.filter((item) => item.required);
  const attention = items.filter((item) => item.status === "attention");
  const requiredDone = required.filter((item) => item.status === "done").length;
  const baseOk = stateOk && countyOk && consented;

  return {
    items,
    attention,
    requiredTotal: required.length,
    requiredDone,
    ready: attention.length === 0,
    canClassify: baseOk && storyOk,
    canPickManually: baseOk && !!claimType,
    summary:
      attention.length === 0
        ? "Everything needed to start is filled in."
        : `${requiredDone} of ${required.length} needed inputs are ready. Still needs attention: ${attention
            .map((item) => item.label)
            .join(", ")}.`,
  };
}

export function isDraftEmpty(draft: IntakeDraft): boolean {
  return DRAFT_FIELDS.every(
    (field) => draft[field].trim() === EMPTY_INTAKE_DRAFT[field],
  );
}

export function draftsEqual(a: IntakeDraft, b: IntakeDraft): boolean {
  return DRAFT_FIELDS.every((field) => a[field] === b[field]);
}

// ------------------------------------------------------------------ storage

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type StoredDraft = { version: 2; savedAt: number; draft: IntakeDraft };

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function cleanDraft(raw: Record<string, unknown>): IntakeDraft {
  const jurisdiction = getJurisdiction(text(raw.preferredState, 8));
  if (!jurisdiction) {
    return {
      ...EMPTY_INTAKE_DRAFT,
      narrative: text(raw.narrative, NARRATIVE_MAX),
      opposingPartyName: text(raw.opposingPartyName, SHORT_TEXT_MAX),
    };
  }
  const county = text(raw.county, SHORT_TEXT_MAX);
  const claimType = text(raw.claimType, 40);
  const deadline = text(raw.targetDeadline, 10);
  return {
    narrative: text(raw.narrative, NARRATIVE_MAX),
    claimType:
      claimType in CLAIM_TYPE_LABELS && claimType !== "other" ? claimType : "",
    preferredState: jurisdiction.state,
    county: jurisdiction.counties.includes(county) ? county : "",
    opposingPartyName: text(raw.opposingPartyName, SHORT_TEXT_MAX),
    targetDeadline: /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? deadline : "",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Saves the draft and returns the time it was saved, or null if nothing was saved. */
export function saveIntakeDraft(
  storage: StorageLike,
  draft: IntakeDraft,
  now: number = Date.now(),
): number | null {
  try {
    if (isDraftEmpty(draft)) {
      storage.removeItem(INTAKE_DRAFT_KEY);
      return null;
    }
    const stored: StoredDraft = { version: 2, savedAt: now, draft };
    storage.setItem(INTAKE_DRAFT_KEY, JSON.stringify(stored));
    return now;
  } catch {
    return null;
  }
}

/** Reads the saved draft. Returns null when there is nothing worth resuming. */
export function loadIntakeDraft(
  storage: StorageLike,
): { draft: IntakeDraft; savedAt: number | null } | null {
  let raw: string | null;
  try {
    raw = storage.getItem(INTAKE_DRAFT_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    clearIntakeDraft(storage);
    return null;
  }
  if (!isRecord(parsed)) {
    clearIntakeDraft(storage);
    return null;
  }
  // Version 2 wraps the draft with the time it was saved. Drafts saved by the
  // earlier form are the bare fields.
  const wrapped = isRecord(parsed.draft);
  const draft = cleanDraft(
    wrapped ? (parsed.draft as Record<string, unknown>) : parsed,
  );
  if (isDraftEmpty(draft)) return null;
  const savedAt =
    wrapped && typeof parsed.savedAt === "number" && Number.isFinite(parsed.savedAt)
      ? parsed.savedAt
      : null;
  return { draft, savedAt };
}

export function clearIntakeDraft(storage: StorageLike): void {
  try {
    storage.removeItem(INTAKE_DRAFT_KEY);
  } catch {
    // Storage is unavailable (private mode); there is nothing to remove.
  }
}

/** "today at 9:14 PM", "Dec 9 at 8:05 AM", or "earlier" when the time is unknown. */
export function formatSavedAt(savedAt: number | null, now: number = Date.now()): string {
  if (savedAt === null) return "earlier";
  const saved = new Date(savedAt);
  const today = new Date(now);
  const time = saved
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    .replace(/ /g, " ");
  const sameDay =
    saved.getFullYear() === today.getFullYear() &&
    saved.getMonth() === today.getMonth() &&
    saved.getDate() === today.getDate();
  if (sameDay) return `today at ${time}`;
  const day = saved.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${day} at ${time}`;
}
