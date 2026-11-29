// Run with: node --test tests/*.test.js
// Builds the segment form from the project's config against a small stand-in DOM, so a runtime
// error in the form code (not just a syntax error) fails here instead of in the browser.
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

// A tiny DOM: enough tree behaviour for FormView (append/prepend/remove, classes, attributes).
class El {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentElement = null;
    this.attrs = {};
    this.dataset = {};
    this.style = { setProperty() {}, removeProperty() {} };
    this.hidden = false;
    this._cls = new Set();
    this.textContent = "";
    this.value = "";
    const self = this;
    this.classList = {
      add: (...c) => c.forEach((x) => self._cls.add(x)),
      remove: (...c) => c.forEach((x) => self._cls.delete(x)),
      toggle: (c, on) => ((on ?? !self._cls.has(c)) ? self._cls.add(c) : self._cls.delete(c)),
      contains: (c) => self._cls.has(c),
    };
  }
  set className(v) { this._cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get className() { return [...this._cls].join(" "); }
  set innerHTML(v) { this.children.forEach((c) => (c.parentElement = null)); this.children = []; this._html = v; }
  get innerHTML() { return this._html || ""; }
  get childNodes() { return this.children; }
  get firstChild() { return this.children[0] || null; }
  get lastChild() { return this.children[this.children.length - 1] || null; }
  _adopt(c) { if (c.parentElement) c.parentElement.children = c.parentElement.children.filter((x) => x !== c); c.parentElement = this; }
  append(...cs) { for (const c of cs) if (c instanceof El) { this._adopt(c); this.children.push(c); } }
  appendChild(c) { this.append(c); return c; }
  prepend(...cs) { for (const c of cs.reverse()) if (c instanceof El) { this._adopt(c); this.children.unshift(c); } }
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((x) => x !== this); this.parentElement = null; }
  replaceWith(n) { const p = this.parentElement; if (!p) return; const i = p.children.indexOf(this); this.remove(); p._adopt(n); p.children.splice(i, 0, n); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener() {}
  getRootNode() { return { activeElement: null }; }
  closest() { return null; }
  get offsetWidth() { return 10; }
  _all() { return this.children.flatMap((c) => [c, ...c._all()]); }
  _match(sel) { return sel.split(",").some((s) => { s = s.trim(); const cls = s.split(".").filter(Boolean); const tag = s.startsWith(".") ? null : cls.shift(); return (!tag || this.tagName === tag.toUpperCase()) && cls.every((c) => this._cls.has(c)); }); }
  querySelectorAll(sel) { const last = sel.split(/\s+/).pop(); return this._all().filter((e) => e._match(last)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

function build(filterItems = (items) => items) {
  const root = path.join(__dirname, "..");
  const ctx = { console, setTimeout, clearTimeout, Object, Array, Set, Map, String, Number, JSON, Math };
  ctx.globalThis = ctx;
  ctx.document = { createElement: (t) => new El(t) };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, "extension/src/shared/config.js"), "utf8"), ctx);
  ctx.CL = { on() {}, onFieldKey() {}, STEP_KEYS: ["Ctrl+Shift+A", "Ctrl+Shift+S", "Ctrl+Shift+D"], guard: (f) => f };
  vm.runInContext(fs.readFileSync(path.join(root, "extension/src/content/form.js"), "utf8"), ctx);
  const form = ctx.CLConfig.buildForm(fs.readFileSync(path.join(__dirname, "fixtures", "config-cinnamon.xml"), "utf8"));
  const container = new El("div");
  const view = new ctx.CL.FormView(container, {
    items: filterItems(form.segment),
    onChange() {},
    extras: { onReplay() {}, loop: { get: () => true, set() {} }, onNext() {}, onDelete() {}, onBlur() {} },
  });
  view.render("seg1", { segment_country: ["Yemen"] });
  return container;
}
const kindsOf = (foot) => foot.children.map((c) => (c._match(".loop") ? "loop" : c._match(".nextbtn") ? "next" : c.tagName === "BUTTON" ? "replay" : c.tagName));

test("the segment form builds, with Replay, Loop and Next segment in its last row", () => {
  const container = build();
  const foot = container.querySelector(".ffoot");
  assert.ok(foot, "the form has a last row");
  assert.deepEqual(kindsOf(foot), ["replay", "loop", "next"]);
  assert.ok(!container.querySelector(".tbar"), "no Replay / Loop left under the transcript");
  const rail = container.querySelector(".rail");
  assert.ok(rail && rail.querySelector(".rdel"), "Delete is in the left column");
});

test("a form without a transcript box still gets Replay and Next segment in its last row", () => {
  const container = build((items) => items.filter((i) => i.kind !== "textarea"));
  const foot = container.querySelector(".ffoot");
  assert.ok(foot, "the form has a last row");
  assert.deepEqual(kindsOf(foot), ["replay", "next"]);
});
