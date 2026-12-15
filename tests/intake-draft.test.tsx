/**
 * NB-05 acceptance check, written before the code:
 *
 *   Save an incomplete synthetic draft, reopen it, fill the missing input and
 *   verify the checklist updates. No filing, legal-content change or public
 *   promotion.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";

import { IntakeChecklistCard } from "../src/components/intake-checklist";
import { NewCaseForm } from "../src/components/new-case-form";
import {
  buildIntakeChecklist,
  clearIntakeDraft,
  draftsEqual,
  EMPTY_INTAKE_DRAFT,
  formatSavedAt,
  generatedCaseTitle,
  INTAKE_DRAFT_KEY,
  isDraftEmpty,
  loadIntakeDraft,
  NARRATIVE_MIN,
  saveIntakeDraft,
  type IntakeDraft,
} from "../src/lib/intake-draft";
import {
  SAMPLE_COUNTY_TO_FILL,
  SAMPLE_INTAKE_DRAFT,
} from "../src/lib/intake-draft-sample";

const root = process.cwd();

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const attentionIds = (draft: IntakeDraft, consented = false) =>
  buildIntakeChecklist(draft, { consented }).attention.map((i) => i.id);

// ---------------------------------------------------------------- acceptance

test("acceptance: save an incomplete draft, reopen it, fill the missing input, checklist updates", () => {
  const storage = memoryStorage();

  // Save an incomplete synthetic draft.
  const before = buildIntakeChecklist(SAMPLE_INTAKE_DRAFT, { consented: false });
  assert.deepEqual(
    before.attention.map((i) => i.id),
    ["county", "consent"],
  );
  assert.equal(before.ready, false);
  const savedAt = saveIntakeDraft(storage, SAMPLE_INTAKE_DRAFT, 1_800_000_000_000);
  assert.equal(savedAt, 1_800_000_000_000);

  // Reopen it: a fresh read of storage gives the same draft back.
  const reopened = loadIntakeDraft(storage);
  assert.ok(reopened);
  assert.deepEqual(reopened.draft, SAMPLE_INTAKE_DRAFT);
  assert.equal(reopened.savedAt, 1_800_000_000_000);
  const afterReopen = buildIntakeChecklist(reopened.draft, { consented: false });
  assert.deepEqual(
    afterReopen.attention.map((i) => i.id),
    ["county", "consent"],
  );
  assert.match(afterReopen.summary, /Still needs attention: County, Consent checkpoint/);

  // Fill the missing input.
  const filled = { ...reopened.draft, county: SAMPLE_COUNTY_TO_FILL };
  const afterFill = buildIntakeChecklist(filled, { consented: false });
  const county = afterFill.items.find((i) => i.id === "county");
  assert.equal(county?.status, "done");
  assert.equal(county?.detail, `${SAMPLE_COUNTY_TO_FILL} County`);
  assert.deepEqual(
    afterFill.attention.map((i) => i.id),
    ["consent"],
  );
  assert.equal(afterFill.requiredDone, before.requiredDone + 1);

  // Consent is asked on every visit and never stored.
  const done = buildIntakeChecklist(filled, { consented: true });
  assert.equal(done.ready, true);
  assert.equal(done.canClassify, true);
  assert.equal(done.attention.length, 0);
  assert.match(done.summary, /Everything needed to start is filled in/);
  assert.doesNotMatch(storage.map.get(INTAKE_DRAFT_KEY) ?? "", /consent/i);
});

// ----------------------------------------------------------------- checklist

test("an empty form needs county, the story and consent; Michigan is already chosen", () => {
  const list = buildIntakeChecklist(EMPTY_INTAKE_DRAFT, { consented: false });
  assert.deepEqual(
    list.attention.map((i) => i.id),
    ["county", "story", "consent"],
  );
  assert.equal(list.items.find((i) => i.id === "state")?.status, "done");
  assert.equal(list.requiredTotal, 4);
  assert.equal(list.requiredDone, 1);
  assert.equal(list.canClassify, false);
  assert.equal(list.canPickManually, false);
});

test("optional inputs never count as needing attention", () => {
  const list = buildIntakeChecklist(EMPTY_INTAKE_DRAFT, { consented: false });
  for (const id of ["opposingParty", "deadline"]) {
    const item = list.items.find((i) => i.id === id);
    assert.equal(item?.status, "optional");
    assert.equal(item?.required, false);
    assert.match(item?.detail ?? "", /^Optional/);
  }
});

test(`the story needs ${NARRATIVE_MIN} characters and says how many are missing`, () => {
  const short = { ...EMPTY_INTAKE_DRAFT, county: "Wayne", narrative: "x".repeat(NARRATIVE_MIN - 1) };
  const item = buildIntakeChecklist(short, { consented: true }).items.find((i) => i.id === "story");
  assert.equal(item?.status, "attention");
  assert.match(item?.detail ?? "", /Add 1 more character/);
  const enough = { ...short, narrative: "x".repeat(NARRATIVE_MIN) };
  const list = buildIntakeChecklist(enough, { consented: true });
  assert.equal(list.items.find((i) => i.id === "story")?.status, "done");
  assert.equal(list.canClassify, true);
  assert.equal(list.canPickManually, false);
});

test("spaces alone do not count as a story", () => {
  const padded = { ...EMPTY_INTAKE_DRAFT, county: "Wayne", narrative: " ".repeat(200) };
  assert.ok(attentionIds(padded, true).includes("story"));
});

test("picking a dispute type also settles the story item, for the manual path only", () => {
  const picked = { ...EMPTY_INTAKE_DRAFT, county: "Wayne", claimType: "deposit" };
  const list = buildIntakeChecklist(picked, { consented: true });
  assert.equal(list.items.find((i) => i.id === "story")?.status, "done");
  assert.match(list.items.find((i) => i.id === "story")?.detail ?? "", /Security deposit recovery/);
  assert.equal(list.canPickManually, true);
  assert.equal(list.canClassify, false);
  assert.equal(list.ready, true);
});

test("a waitlist state needs attention and blocks both ways of starting", () => {
  const ohio = { ...SAMPLE_INTAKE_DRAFT, preferredState: "OH", claimType: "deposit" };
  const list = buildIntakeChecklist(ohio, { consented: true });
  const state = list.items.find((i) => i.id === "state");
  assert.equal(state?.status, "attention");
  assert.match(state?.detail ?? "", /Ohio/);
  assert.equal(list.canClassify, false);
  assert.equal(list.canPickManually, false);
  assert.ok(list.attention.some((i) => i.id === "county"));
});

test("a county that is not in the chosen state needs attention", () => {
  const stale = { ...SAMPLE_INTAKE_DRAFT, county: "Cuyahoga" };
  const county = buildIntakeChecklist(stale, { consented: true }).items.find((i) => i.id === "county");
  assert.equal(county?.status, "attention");
});

test("a dispute type the state does not support is not counted", () => {
  const odd = { ...EMPTY_INTAKE_DRAFT, county: "Wayne", claimType: "other" };
  const list = buildIntakeChecklist(odd, { consented: true });
  assert.equal(list.canPickManually, false);
  assert.ok(list.attention.some((i) => i.id === "story"));
});

test("every item names the input it points at, and ids are unique", () => {
  const list = buildIntakeChecklist(EMPTY_INTAKE_DRAFT, { consented: false });
  const ids = list.items.map((i) => i.fieldId);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^intake-/);
});

test("the case title is built the way the form always built it", () => {
  assert.equal(generatedCaseTitle(EMPTY_INTAKE_DRAFT), "");
  assert.equal(
    generatedCaseTitle({ ...EMPTY_INTAKE_DRAFT, claimType: "loan" }),
    "Unpaid personal loan",
  );
  assert.equal(
    generatedCaseTitle({ ...EMPTY_INTAKE_DRAFT, claimType: "loan", opposingPartyName: "  Sam Sample " }),
    "Unpaid personal loan against Sam Sample",
  );
});

// ------------------------------------------------------------------- storage

test("a draft saved by the old form (no date, flat shape) still reopens", () => {
  const storage = memoryStorage();
  storage.setItem(INTAKE_DRAFT_KEY, JSON.stringify({ ...SAMPLE_INTAKE_DRAFT }));
  const loaded = loadIntakeDraft(storage);
  assert.deepEqual(loaded?.draft, SAMPLE_INTAKE_DRAFT);
  assert.equal(loaded?.savedAt, null);
});

test("a damaged saved draft is dropped instead of breaking the page", () => {
  const storage = memoryStorage();
  storage.setItem(INTAKE_DRAFT_KEY, "{not json");
  assert.equal(loadIntakeDraft(storage), null);
  assert.equal(storage.getItem(INTAKE_DRAFT_KEY), null);
  storage.setItem(INTAKE_DRAFT_KEY, JSON.stringify(["a list"]));
  assert.equal(loadIntakeDraft(storage), null);
});

test("unexpected values in a saved draft are cleaned on reopen", () => {
  const storage = memoryStorage();
  storage.setItem(
    INTAKE_DRAFT_KEY,
    JSON.stringify({
      version: 2,
      savedAt: "yesterday",
      draft: {
        narrative: 42,
        claimType: "piracy",
        preferredState: "ZZ",
        county: "Wayne",
        opposingPartyName: "Harbor Lane Rentals (fictional)",
        targetDeadline: "soon",
        extra: "ignored",
      },
    }),
  );
  const loaded = loadIntakeDraft(storage);
  assert.deepEqual(loaded?.draft, {
    ...EMPTY_INTAKE_DRAFT,
    opposingPartyName: "Harbor Lane Rentals (fictional)",
  });
  assert.equal(loaded?.savedAt, null);
});

test("a county that does not belong to the saved state is cleared on reopen", () => {
  const storage = memoryStorage();
  saveIntakeDraft(storage, { ...SAMPLE_INTAKE_DRAFT, county: "Cuyahoga" }, 1);
  assert.equal(loadIntakeDraft(storage)?.draft.county, "");
});

test("an empty form is not saved and is not offered for resuming", () => {
  const storage = memoryStorage();
  assert.equal(isDraftEmpty(EMPTY_INTAKE_DRAFT), true);
  assert.equal(isDraftEmpty({ ...EMPTY_INTAKE_DRAFT, preferredState: "OH" }), false);
  assert.equal(saveIntakeDraft(storage, EMPTY_INTAKE_DRAFT, 5), null);
  assert.equal(storage.getItem(INTAKE_DRAFT_KEY), null);
  storage.setItem(INTAKE_DRAFT_KEY, JSON.stringify(EMPTY_INTAKE_DRAFT));
  assert.equal(loadIntakeDraft(storage), null);
});

test("discarding removes the saved draft", () => {
  const storage = memoryStorage();
  saveIntakeDraft(storage, SAMPLE_INTAKE_DRAFT, 5);
  clearIntakeDraft(storage);
  assert.equal(storage.map.size, 0);
  assert.equal(loadIntakeDraft(storage), null);
});

test("storage that refuses to work (private mode) does not throw", () => {
  const broken = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
    removeItem: () => {
      throw new Error("blocked");
    },
  };
  assert.equal(loadIntakeDraft(broken), null);
  assert.equal(saveIntakeDraft(broken, SAMPLE_INTAKE_DRAFT, 5), null);
  assert.doesNotThrow(() => clearIntakeDraft(broken));
});

test("unsaved changes are detected field by field", () => {
  assert.equal(draftsEqual(SAMPLE_INTAKE_DRAFT, { ...SAMPLE_INTAKE_DRAFT }), true);
  assert.equal(
    draftsEqual(SAMPLE_INTAKE_DRAFT, { ...SAMPLE_INTAKE_DRAFT, county: "Wayne" }),
    false,
  );
});

test("the saved time reads as today or as a date", () => {
  const now = new Date(2026, 11, 12, 23, 0).getTime();
  assert.equal(formatSavedAt(new Date(2026, 11, 12, 21, 14).getTime(), now), "today at 9:14 PM");
  assert.equal(formatSavedAt(new Date(2026, 11, 9, 8, 5).getTime(), now), "Dec 9 at 8:05 AM");
  assert.equal(formatSavedAt(null, now), "earlier");
});

// ---------------------------------------------------------------- components

test("the checklist card says in words which inputs need attention", () => {
  const html = renderToStaticMarkup(
    <IntakeChecklistCard
      checklist={buildIntakeChecklist(SAMPLE_INTAKE_DRAFT, { consented: false })}
      onGoTo={() => {}}
    />,
  );
  assert.match(html, /2 of 4 needed inputs are ready/);
  const county = html.match(/<li[^>]*data-item="county"[\s\S]*?<\/li>/)?.[0] ?? "";
  assert.match(county, /data-status="attention"/);
  assert.match(county, /Needs attention/);
  assert.match(county, /<button/);
  const story = html.match(/<li[^>]*data-item="story"[\s\S]*?<\/li>/)?.[0] ?? "";
  assert.match(story, /data-status="done"/);
  assert.match(story, /Done/);
  const deadline = html.match(/<li[^>]*data-item="deadline"[\s\S]*?<\/li>/)?.[0] ?? "";
  assert.match(deadline, /Optional/);
});

test("the form labels every input the checklist points at", () => {
  const html = renderToStaticMarkup(
    <NewCaseForm
      templates={[]}
      initialDraft={SAMPLE_INTAKE_DRAFT}
      cancelHref={null}
      onClassifyAndStart={async () => ({})}
      onPickAndStart={async () => ({})}
    />,
  );
  const list = buildIntakeChecklist(EMPTY_INTAKE_DRAFT, { consented: false });
  for (const item of list.items) {
    assert.match(html, new RegExp(`id="${item.fieldId}"`), `input ${item.fieldId}`);
    if (item.id !== "consent")
      assert.match(html, new RegExp(`<label[^>]*for="${item.fieldId}"`), `label for ${item.fieldId}`);
  }
  assert.match(html, /data-testid="intake-checklist"/);
});

// -------------------------------------------------------------- source guards

test("the sample draft is marked fictional and is incomplete on purpose", () => {
  assert.match(SAMPLE_INTAKE_DRAFT.narrative, /^Fictional example\./);
  assert.match(SAMPLE_INTAKE_DRAFT.opposingPartyName, /\(fictional\)/);
  assert.equal(SAMPLE_INTAKE_DRAFT.county, "");
  assert.ok(SAMPLE_INTAKE_DRAFT.narrative.length >= NARRATIVE_MIN);
});

test("the checklist, the form and the resume card make no network calls of their own", () => {
  for (const file of [
    "src/lib/intake-draft.ts",
    "src/lib/intake-draft-sample.ts",
    "src/components/intake-checklist.tsx",
    "src/components/new-case-form.tsx",
    "src/components/saved-draft-card.tsx",
  ]) {
    const src = readFileSync(path.join(root, file), "utf8");
    assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/, file);
    assert.doesNotMatch(src, /from ["'](convex|@clerk|posthog|stripe|resend)/, file);
  }
});

test("the consent wording is unchanged", () => {
  const src = readFileSync(path.join(root, "src/components/new-case-form.tsx"), "utf8")
    .replace(/\s+/g, " ");
  assert.ok(
    src.includes(
      "I understand Filed stores my case facts and AI conversation to prepare documents and support the workflow. Filed is not a law firm and does not create an attorney-client relationship.",
    ),
  );
});

test("the page still creates the case and the cases page offers the saved draft", () => {
  const page = readFileSync(path.join(root, "src/app/app/cases/new/page.tsx"), "utf8");
  assert.match(page, /NewCaseForm/);
  assert.match(page, /api\.cases\.create/);
  assert.match(page, /\/api\/classify/);
  const cases = readFileSync(path.join(root, "src/app/app/page.tsx"), "utf8");
  assert.match(cases, /SavedDraftCard/);
});
