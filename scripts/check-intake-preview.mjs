// Clicks through intake-preview/index.html in headless Chrome and saves what
// it saw. Usage: node scripts/check-intake-preview.mjs <output-folder>
// Needs: npm run intake:preview first. Uses only Chrome's own debugging port
// on this computer; the page itself is a local file.
import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.resolve(
  process.argv[2] ?? path.join(root, "intake-preview", "check"),
);
mkdirSync(outDir, { recursive: true });
const pageUrl = pathToFileURL(
  path.join(root, "intake-preview", "index.html"),
).href;

const chrome = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
].find((p) => p && existsSync(p));
if (!chrome) throw new Error("No Chrome or Edge found. Set CHROME_PATH.");

const profile = mkdtempSync(path.join(os.tmpdir(), "intake-check-"));

const proc = spawn(chrome, [
  "--headless=new",
  "--remote-debugging-port=0",
  `--user-data-dir=${profile}`,
  "--no-first-run",
  "--disable-extensions",
  "--disable-background-networking",
  "--disable-component-update",
  "--disable-sync",
  "about:blank",
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, what, ms = 15000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`Timed out waiting for: ${what}`);
    await sleep(100);
  }
}

const portFile = path.join(profile, "DevToolsActivePort");
await waitFor(
  () => existsSync(portFile) && readFileSync(portFile, "utf8").includes("\n"),
  "Chrome debugging port",
);
const [port, wsPath] = readFileSync(portFile, "utf8").trim().split("\n");
const ws = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});

let nextId = 0;
const pending = new Map();
const events = [];
const dialogs = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) rej(new Error(msg.error.message));
    else res(msg.result);
  } else if (msg.method) {
    events.push(msg);
    if (msg.method === "Page.javascriptDialogOpening") {
      dialogs.push(msg.params.message);
      send("Page.handleJavaScriptDialog", { accept: true }, msg.sessionId);
    }
  }
};
function send(method, params = {}, sessionId) {
  const id = ++nextId;
  ws.send(JSON.stringify({ id, method, params, sessionId }));
  return new Promise((res, rej) => pending.set(id, { res, rej }));
}

const KEY = "filed:new-case-draft";
const result = {
  page: pageUrl,
  browser: path.basename(chrome),
  steps: [],
  pass: false,
};
let failed = false;
function step(name, ok, seen) {
  result.steps.push({ name, ok: !!ok, seen });
  if (!ok) failed = true;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${name}${seen ? `: ${JSON.stringify(seen)}` : ""}`,
  );
}

try {
  const { targetId } = await send("Target.createTarget", {
    url: "about:blank",
  });
  const { sessionId } = await send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });
  const S = (method, params) => send(method, params, sessionId);
  await S("Page.enable");
  await S("Runtime.enable");
  await S("Network.enable");
  await S("Log.enable");

  const evaluate = async (expression) => {
    const r = await S("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails)
      throw new Error(
        r.exceptionDetails.exception?.description ?? "evaluate failed",
      );
    return r.result.value;
  };
  const open = async () => {
    await S("Page.navigate", { url: "about:blank" });
    await S("Page.navigate", { url: pageUrl });
    await waitFor(
      () =>
        evaluate(
          "document.querySelector('[data-testid=\"new-case-form\"]')?.dataset.ready === 'true'",
        ),
      "the preview page",
    );
    await sleep(80);
  };
  const click = async (label, scope = "document") => {
    const r = await evaluate(
      `(() => { const b = [...${scope}.querySelectorAll('button')].find(b => b.textContent.replace(/\\s+/g,' ').trim() === ${JSON.stringify(label)}); if (!b) return 'no button: ' + ${JSON.stringify(label)}; if (b.disabled) return 'disabled'; b.click(); return 'clicked'; })()`,
    );
    await sleep(80);
    return r;
  };
  // Types into a React-controlled input the way a browser does.
  const setValue = async (id, value) => {
    const r = await evaluate(
      `(() => { const el = document.getElementById(${JSON.stringify(id)}); if (!el) return 'no input'; if (el.disabled) return 'disabled';
        const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)});
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        return 'set'; })()`,
    );
    await sleep(80);
    return r;
  };
  const state = () =>
    evaluate(`(() => {
      const t = (el) => el ? el.textContent.replace(/\\s+/g, ' ').trim() : null;
      const q = (s) => document.querySelector(s);
      const items = {};
      for (const li of document.querySelectorAll('[data-testid="intake-checklist"] li')) {
        items[li.dataset.item] = { status: li.dataset.status, text: t(li), isButton: !!li.querySelector('button') };
      }
      const alert = q('[role="alert"]');
      const startButton = [...document.querySelectorAll('button')].find(b => /Classify and start/.test(b.textContent));
      const pickButton = [...document.querySelectorAll('button')].find(b => /Begin guided intake/.test(b.textContent));
      return {
        banner: t(q('[role="note"]')),
        message: t(q('[data-testid="preview-message"]')),
        summary: t(q('[data-testid="intake-checklist-summary"]')),
        checklistReady: q('[data-testid="intake-checklist"]').dataset.ready,
        items,
        attention: Object.keys(items).filter(k => items[k].status === 'attention'),
        draftStatus: t(q('[data-testid="intake-draft-status"]')),
        saveStatus: t(q('[data-testid="intake-save-status"]')),
        restored: t(q('[data-testid="intake-restored"]')),
        card: t(q('[data-testid="saved-draft-card"]')),
        notice: t(q('[data-testid="intake-notice"]')),
        alert: t(alert),
        narrative: q('#intake-narrative').value,
        county: q('#intake-county').value,
        countyDisabled: q('#intake-county').disabled,
        stateValue: q('#intake-state').value,
        opposing: q('#intake-opposing-party').value,
        consent: q('#intake-consent').checked,
        focus: document.activeElement?.id || document.activeElement?.tagName,
        classifyDisabled: startButton.disabled,
        pickDisabled: pickButton.disabled,
        titlePreview: t([...document.querySelectorAll('div')].find(d => /^Title preview:/.test(d.textContent.trim()) && !d.children.length)),
        saved: localStorage.getItem(${JSON.stringify(KEY)}),
        storageKeys: Object.keys(localStorage),
        body: t(document.body),
      };
    })()`);
  const overflows = [];
  const shot = async (name) => {
    for (const width of [1280, 390]) {
      await S("Emulation.setDeviceMetricsOverride", {
        width,
        height: 900,
        deviceScaleFactor: 1,
        mobile: width < 500,
      });
      await sleep(150);
      if (
        await evaluate(
          "document.documentElement.scrollWidth > document.documentElement.clientWidth",
        )
      )
        overflows.push(`${name}-${width}`);
      const { data } = await S("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
      });
      writeFileSync(
        path.join(outDir, `${name}-${width}.png`),
        Buffer.from(data, "base64"),
      );
    }
    await S("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
  };

  // 1. An empty form.
  await open();
  await evaluate(`localStorage.clear()`);
  await open();
  let s = await state();
  step(
    "start: empty form, labelled as a sample, nothing saved",
    /Sample · fictional draft/.test(s.banner) &&
      /Nothing you do here leaves this browser/.test(s.banner) &&
      /No case is created and nothing is filed or sent/.test(s.banner) &&
      s.narrative === "" &&
      s.saved === null &&
      s.card === null &&
      s.restored === null,
    { banner: s.banner, saved: s.saved },
  );
  step(
    "empty form: the checklist asks for county, the story and consent",
    s.attention.join(",") === "county,story,consent" &&
      s.items.state.status === "done" &&
      s.items.opposingParty.status === "optional" &&
      s.items.deadline.status === "optional" &&
      /1 of 4 needed inputs are ready\. 3 still need attention\./.test(s.summary) &&
      s.draftStatus === "No draft is saved on this device.",
    { attention: s.attention, summary: s.summary, draftStatus: s.draftStatus },
  );
  await shot("1-empty-form");

  // 2. The incomplete synthetic draft.
  await click("Load the fictional draft");
  s = await state();
  const sampleNarrative = s.narrative;
  step(
    "fictional draft loaded: county and consent need attention, nothing saved yet",
    /^Fictional example\./.test(s.narrative) &&
      s.opposing === "Harbor Lane Rentals (fictional)" &&
      s.county === "" &&
      s.attention.join(",") === "county,consent" &&
      s.items.story.status === "done" &&
      /2 of 4 needed inputs are ready\. 2 still need attention\./.test(s.summary) &&
      s.draftStatus === "This draft is not saved yet." &&
      s.saved === null,
    { attention: s.attention, summary: s.summary, draftStatus: s.draftStatus },
  );

  // 3. Save it.
  await click("Save draft");
  s = await state();
  const stored = s.saved ? JSON.parse(s.saved) : null;
  step(
    "save: the incomplete draft is stored on this device, without consent",
    stored?.version === 2 &&
      typeof stored?.savedAt === "number" &&
      stored?.draft?.county === "" &&
      stored?.draft?.narrative === sampleNarrative &&
      !/consent/i.test(s.saved) &&
      /^Draft saved today at \d{1,2}:\d{2} [AP]M\. It is kept on this device only\.$/.test(
        s.draftStatus,
      ) &&
      /^Saved today at/.test(s.saveStatus),
    { draftStatus: s.draftStatus, storedKeys: stored && Object.keys(stored) },
  );
  step(
    "save: the cases-page card offers the draft and names what is missing",
    /Draft not started yet: Dispute with Harbor Lane Rentals \(fictional\)/.test(s.card ?? "") &&
      /Still needs attention: County, Consent checkpoint\./.test(s.card ?? "") &&
      /Resume draft/.test(s.card ?? ""),
    { card: s.card },
  );
  await shot("2-saved-incomplete-draft");

  // 4. Reopen it (a real page load).
  await open();
  s = await state();
  step(
    "reopen: the draft is back and the page says what still needs attention",
    s.narrative === sampleNarrative &&
      s.opposing === "Harbor Lane Rentals (fictional)" &&
      s.county === "" &&
      /^Your draft from today at \d{1,2}:\d{2} [AP]M is back\. Still needs attention: County, Consent checkpoint\./.test(
        s.restored ?? "",
      ) &&
      s.attention.join(",") === "county,consent" &&
      s.items.county.isButton &&
      /Needs attention/.test(s.items.county.text) &&
      /Choose a county\./.test(s.items.county.text),
    { restored: s.restored, attention: s.attention, county: s.items.county },
  );
  await shot("3-reopened-draft");

  // 5. The checklist line leads to the input.
  await evaluate(
    `document.querySelector('[data-testid="intake-checklist"] li[data-item="county"] button').click()`,
  );
  await sleep(80);
  s = await state();
  step("checklist: pressing County moves the cursor to the county input", s.focus === "intake-county", {
    focus: s.focus,
  });

  // 6. Fill the missing input.
  await setValue("intake-county", "Washtenaw");
  s = await state();
  step(
    "fill county: the checklist updates at once",
    s.county === "Washtenaw" &&
      s.items.county.status === "done" &&
      !s.items.county.isButton &&
      /Washtenaw County/.test(s.items.county.text) &&
      s.attention.join(",") === "consent" &&
      /3 of 4 needed inputs are ready\. 1 still needs attention\./.test(s.summary) &&
      s.draftStatus === "You have changes that are not saved yet." &&
      /Still needs attention: Consent checkpoint\./.test(s.restored ?? ""),
    { county: s.items.county, summary: s.summary, draftStatus: s.draftStatus },
  );
  await shot("4-county-filled");

  // 7. Starting without consent is refused with a reason.
  await click("Classify and start");
  s = await state();
  step(
    "start without consent: refused with a reason, cursor on the consent box",
    s.alert === "Confirm the legal-data consent checkpoint before starting." &&
      s.focus === "intake-consent" &&
      s.notice === null,
    { alert: s.alert, focus: s.focus },
  );

  // 8. Consent.
  await evaluate(`document.getElementById('intake-consent').click()`);
  await sleep(80);
  s = await state();
  step(
    "consent ticked: every needed input is ready",
    s.consent === true &&
      s.attention.length === 0 &&
      s.checklistReady === "true" &&
      s.summary === "Everything needed to start is filled in." &&
      /Confirmed for this visit/.test(s.items.consent.text),
    { summary: s.summary, attention: s.attention },
  );
  await shot("5-all-ready");

  // 9. Save again and reopen: county kept, consent asked again.
  await click("Save draft");
  await open();
  s = await state();
  step(
    "reopen after the fix: county kept, consent asked again",
    s.county === "Washtenaw" &&
      s.consent === false &&
      s.attention.join(",") === "consent" &&
      /Still needs attention: Consent checkpoint\./.test(s.restored ?? "") &&
      /Still needs attention: Consent checkpoint\./.test(s.card ?? "") &&
      !/consent/i.test(s.saved),
    { attention: s.attention, card: s.card },
  );

  // 10. Starting in the sample creates nothing.
  await evaluate(`document.getElementById('intake-consent').click()`);
  await sleep(80);
  await click("Classify and start");
  await sleep(120);
  s = await state();
  step(
    "start in the sample: a message only, no case, the draft is still saved",
    /Sample only: every needed input is ready\..*Nothing was sent and no case was created\./.test(
      s.notice ?? "",
    ) &&
      s.alert === null &&
      s.saved !== null,
    { notice: s.notice },
  );
  await shot("6-sample-start-message");

  // 11. Reset.
  await click("Reset the sample");
  s = await state();
  step(
    "reset: empty form, nothing saved, no card",
    s.narrative === "" &&
      s.county === "" &&
      s.consent === false &&
      s.saved === null &&
      s.storageKeys.length === 0 &&
      s.card === null &&
      s.restored === null &&
      s.attention.join(",") === "county,story,consent",
    { storageKeys: s.storageKeys, attention: s.attention },
  );
  await open();
  s = await state();
  step("reset: still empty after reopening the page", s.narrative === "" && s.saved === null && s.restored === null, {
    saved: s.saved,
  });

  // 12. The story item counts characters; a dispute type settles it too.
  await setValue("intake-narrative", "Too short to classify.");
  s = await state();
  step(
    "short story: the checklist says how many characters are missing and Classify stays off",
    s.items.story.status === "attention" &&
      /Add 18 more characters to the description \(22 so far\), or pick a dispute type\./.test(
        s.items.story.text,
      ) &&
      s.classifyDisabled === true,
    { story: s.items.story.text },
  );
  await click("Security deposit recovery");
  s = await state();
  step(
    "dispute type picked: the story item is done and the manual start is available",
    s.items.story.status === "done" &&
      /Dispute type picked: Security deposit recovery\./.test(s.items.story.text) &&
      s.pickDisabled === false &&
      s.classifyDisabled === true &&
      /Title preview: Security deposit recovery/.test(s.titlePreview ?? ""),
    { story: s.items.story.text, titlePreview: s.titlePreview },
  );

  // 13. A waitlist state.
  await setValue("intake-state", "OH");
  s = await state();
  step(
    "waitlist state: the checklist flags the state and the county",
    s.items.state.status === "attention" &&
      /Ohio is not set up yet/.test(s.items.state.text) &&
      s.items.county.status === "attention" &&
      /Choose a state first/.test(s.items.county.text) &&
      s.countyDisabled === true,
    { state: s.items.state.text, county: s.items.county.text },
  );
  await shot("7-waitlist-state");
  await setValue("intake-state", "MI");

  // 14. Keyboard: Enter on a checklist line moves to its input.
  await evaluate(
    `document.querySelector('[data-testid="intake-checklist"] li[data-item="consent"] button').focus()`,
  );
  for (const type of ["keyDown", "keyUp"])
    await S("Input.dispatchKeyEvent", {
      type,
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
      text: type === "keyDown" ? "\r" : undefined,
    });
  await sleep(100);
  s = await state();
  step("keyboard: Enter on the Consent line moves to the consent box", s.focus === "intake-consent", {
    focus: s.focus,
  });

  // 15. Discard from the cases-page card.
  await click("Save draft");
  s = await state();
  const hadCard = /Draft not started yet: Security deposit recovery/.test(s.card ?? "");
  await click("Discard");
  await sleep(150);
  s = await state();
  step(
    "discard: asks first, then removes the saved draft and the card",
    hadCard &&
      dialogs.length === 1 &&
      /Discard the saved draft\? This cannot be undone\./.test(dialogs[0]) &&
      s.saved === null &&
      s.card === null &&
      s.narrative === "",
    { dialogs, saved: s.saved },
  );

  // 16. Saving an empty form saves nothing.
  await click("Save draft");
  s = await state();
  step(
    "empty form: Save draft says there is nothing to save",
    s.saveStatus === "There is nothing to save yet." && s.saved === null,
    { saveStatus: s.saveStatus },
  );

  // 17. Nothing left the computer, nothing broke.
  const requests = events
    .filter((e) => e.method === "Network.requestWillBeSent")
    .map((e) => e.params.request.url);
  const outside = requests.filter((u) => !/^(file|blob|data|about):/.test(u));
  const errors = events
    .filter(
      (e) =>
        e.method === "Runtime.exceptionThrown" ||
        (e.method === "Log.entryAdded" && e.params.entry.level === "error") ||
        (e.method === "Runtime.consoleAPICalled" && e.params.type === "error"),
    )
    .map(
      (e) =>
        e.params.exceptionDetails?.text ??
        e.params.entry?.text ??
        JSON.stringify(e.params.args?.[0]?.value),
    );
  step("no request left this computer", outside.length === 0, {
    requests: requests.length,
    outside,
  });
  step("no page errors", errors.length === 0, { errors });
  step("no sideways scrolling at 1280 or 390 wide", overflows.length === 0, {
    overflows,
  });
} catch (err) {
  step("run completed", false, { error: String(err) });
} finally {
  result.pass = !failed;
  result.passed = result.steps.filter((x) => x.ok).length;
  result.total = result.steps.length;
  writeFileSync(
    path.join(outDir, "click-through-result.json"),
    JSON.stringify(result, null, 2),
  );
  try {
    await send("Browser.close");
  } catch {
    proc.kill();
  }
  await sleep(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // Chrome may still be releasing the folder; it is in the temp directory.
  }
}
console.log(`${result.passed} of ${result.total} steps passed`);
process.exit(failed ? 1 : 0);
