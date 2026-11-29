// Run with: node --test tests/*.test.js
// The popup starts without errors (a startup error leaves it blank, showing no saved videos).
// Runs popup.js against small stand-ins for the page and Chrome's APIs.
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

test("the popup starts and lists saved videos", async () => {
  const root = path.join(__dirname, "..");
  const mk = (id) => {
    const e = {
      id, hidden: false, textContent: "", value: "", checked: false, disabled: false, title: "", innerHTML: "",
      dataset: {}, style: { setProperty() {} }, children: [], firstChild: null, get parentElement() { return mk("p"); },
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      addEventListener() {}, setAttribute() {}, removeAttribute() {}, getAttribute() { return null; },
      append(...c) { this.children.push(...c); if (!this.firstChild) this.firstChild = c[0]; }, appendChild(c) { this.append(c); return c; },
      prepend() {}, replaceChildren() {}, replaceWith() {}, remove() {}, focus() {},
      querySelector() { return mk("q"); }, querySelectorAll() { return []; }, closest() { return null; },
      get offsetWidth() { return 10; }, getBoundingClientRect() { return { left: 0, top: 0, width: 10, height: 10, bottom: 10, right: 10 }; },
    };
    return e;
  };
  const els = {};
  const store = { sync: {}, local: { clCacheIndex: { "https://x/cinnamon/data/local-files/?d=a.mp4": { size: 5e6, used: Date.now(), taskId: 101177, name: "a.mp4", url: "https://x/t" } }, clTaskStatus: { 101177: { status: "submitted", at: Date.now(), url: "https://x/t" } } } };
  const area = (a) => ({
    get(d, cb) { const out = { ...(typeof d === "object" ? d : {}), ...store[a] }; if (cb) cb(out); return Promise.resolve(out); },
    set(o, cb) { Object.assign(store[a], o); if (cb) cb(); return Promise.resolve(); },
  });
  const ctx = {
    console, setTimeout, clearTimeout, setInterval() {}, requestAnimationFrame(f) {}, Date, Math, Number, String, Object, Set, Map, Promise, JSON, AbortSignal,
    localStorage: { getItem() { return "saved"; }, setItem() {} },
    document: { getElementById: (id) => (els[id] ||= mk(id)), createElement: (t) => mk(t), querySelector: () => mk("q"), querySelectorAll: () => [], addEventListener() {}, body: mk("body"), documentElement: { clientWidth: 800 }, activeElement: null },
    chrome: { storage: { sync: area("sync"), local: area("local"), onChanged: { addListener() {} } }, runtime: { sendMessage() {}, lastError: null }, tabs: { create() {} } },
    fetch: () => Promise.reject(new Error("no network in harness")),
  };

  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ["extension/src/shared/util.js", "extension/popup/popup.js"]) vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f });
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(els.list.children.length, 1, "the saved video is listed");
  assert.equal(els.deleteDone.hidden, false, "Delete submitted shows for a submitted task");
  assert.match(els.deleteDone.textContent, /\(1\)/);
});
