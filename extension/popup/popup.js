// Settings and the saved-videos manager.
// Saved videos live in the Label Studio site's storage, which the popup can't reach, so deletions
// are queued in chrome.storage.local ("clCacheDeletes") and applied by a Label Studio tab.
const U = globalThis.CLU;
const DEFAULTS = {
  enabled: true,
  connections: 3,
  cacheLimitGB: 2,
  noDrafts: true,
  prefetchNext: 1,
  closeUp: false,
  nudgeMs: 50,
  nudgeShiftMs: 250,
  splitGapMs: 100,
};
const el = (id) => document.getElementById(id);
// Saved videos state (used by the tab switcher at startup, so declared first).
let giveUp = null;
let lastStatuses = {};
let lastEntries = [];
let confirmDone = 0;
// "Click again" confirmations last this long, then the button goes back to normal.
const CONFIRM_MS = 2000;

// ---------- tabs ----------
const TABS = ["general", "saved"];
function selectTab(name) {
  if (!TABS.includes(name)) name = "general";
  for (const t of TABS) {
    el("tab-" + t).setAttribute("aria-selected", String(t === name));
    el("p-" + t).hidden = t !== name;
  }
  el("deleteAll").hidden = name !== "saved";
  paintDeleteDone();
  el("reset").hidden = name === "saved";
  localStorage.setItem("clPopupTab", name);
}
TABS.forEach((t) => el("tab-" + t).addEventListener("click", () => selectTab(t)));
el("p-general").parentElement.parentElement.addEventListener("keydown", (e) => {
  if (e.target.getAttribute("role") !== "tab" || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  const i = TABS.indexOf(e.target.id.slice(4)) + (e.key === "ArrowRight" ? 1 : -1);
  const next = TABS[(i + TABS.length) % TABS.length];
  selectTab(next);
  el("tab-" + next).focus();
});
selectTab(localStorage.getItem("clPopupTab") || "general");

// ---------- settings (autosave) ----------
function write(s) {
  el("enabled").checked = !!s.enabled;
  el("noDrafts").checked = !!s.noDrafts;
  el("closeUp").checked = !!s.closeUp;
  (document.querySelector(`input[name=prefetchNext][value="${s.prefetchNext}"]`) || document.querySelector('input[name=prefetchNext][value="1"]')).checked = true;
  const r = document.querySelector(`input[name=connections][value="${s.connections}"]`) || document.querySelector('input[name=connections][value="3"]');
  r.checked = true;
  el("cacheLimitGB").value = String(s.cacheLimitGB);
  if (document.activeElement !== el("nudgeMs")) el("nudgeMs").value = String(s.nudgeMs);
  if (document.activeElement !== el("nudgeShiftMs")) el("nudgeShiftMs").value = String(s.nudgeShiftMs);
  if (document.activeElement !== el("splitGapMs")) el("splitGapMs").value = String(s.splitGapMs);
  el("status").dataset.state = s.enabled ? "ok" : "off";
  el("statusText").textContent = s.enabled ? "Active" : "Off";
}
function read() {
  return {
    enabled: el("enabled").checked,
    noDrafts: el("noDrafts").checked,
    closeUp: el("closeUp").checked,
    prefetchNext: Number(document.querySelector("input[name=prefetchNext]:checked")?.value ?? DEFAULTS.prefetchNext),
    connections: Number(document.querySelector("input[name=connections]:checked")?.value) || DEFAULTS.connections,
    cacheLimitGB: Number(el("cacheLimitGB").value) || DEFAULTS.cacheLimitGB,
    nudgeMs: Math.max(1, Math.min(2000, Math.round(Number(el("nudgeMs").value)))) || DEFAULTS.nudgeMs,
    nudgeShiftMs: Math.max(1, Math.min(5000, Math.round(Number(el("nudgeShiftMs").value)))) || DEFAULTS.nudgeShiftMs,
    splitGapMs: Number.isFinite(Number(el("splitGapMs").value)) && el("splitGapMs").value !== "" ? Math.max(0, Math.min(2000, Math.round(Number(el("splitGapMs").value)))) : DEFAULTS.splitGapMs,
  };
}
let flashTimer;
function flash(text) {
  const s = el("saved");
  s.textContent = text;
  s.classList.add("flash");
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    s.textContent = "Changes save automatically";
    s.classList.remove("flash");
  }, 1500);
}
function save() {
  const s = read();
  chrome.storage.sync.set(s, () => {
    write(s);
    flash("Saved");
    renderSaved();
  });
}
document.addEventListener("change", (e) => {
  if (e.target.closest(".panel")) save();
});
el("reset").addEventListener("click", () => {
  write(DEFAULTS);
  chrome.storage.sync.set(read(), () => flash("Defaults restored"));
});

// ---------- saved videos ----------
function ago(ts) {
  if (!ts) return "";
  const d = (Date.now() - ts) / 1000;
  if (d < 90) return "just now";
  if (d < 3600) return `${Math.round(d / 60)} min ago`;
  if (d < 86400 * 2) return `${Math.round(d / 3600)} h ago`;
  return `${Math.round(d / 86400)} days ago`;
}

async function queueDelete(keys) {
  const { clCacheIndex: idx = {}, clCacheDeletes: q = [] } = await chrome.storage.local.get({ clCacheIndex: {}, clCacheDeletes: [] });
  const all = keys.includes("*");
  if (!all) keys.forEach((k) => delete idx[k]);
  await chrome.storage.local.set({ clCacheIndex: all ? {} : idx, clCacheDeletes: all ? ["*"] : [...new Set([...q, ...keys])] });
  el("queued").hidden = false;
  flash(all ? "All saved videos deleted" : "Deleted");
}

// Shows the confirm window running out: a line under the button that shrinks away (popup.css).
function arm(btn, on) {
  btn.classList.remove("arming");
  if (!on) return;
  void btn.offsetWidth; // restart the animation on a repeat
  btn.style.setProperty("--confirm", CONFIRM_MS + "ms");
  btn.classList.add("arming");
}
let confirmAll = 0;
el("deleteAll").addEventListener("click", () => {
  if (Date.now() - confirmAll > CONFIRM_MS) {
    confirmAll = Date.now();
    el("deleteAll").textContent = "Click again to delete all";
    arm(el("deleteAll"), true);
    setTimeout(() => {
      el("deleteAll").textContent = "Delete all saved videos";
      arm(el("deleteAll"), false);
    }, CONFIRM_MS);
    return;
  }
  confirmAll = 0;
  arm(el("deleteAll"), false);
  el("deleteAll").textContent = "Delete all saved videos";
  queueDelete(["*"]);
});

// Delete the saved videos of submitted tasks (they're no longer needed). Click twice to confirm.
// (A function declaration: the tab switcher runs at startup, before later consts exist.)
function doneKeys() {
  return lastEntries.filter(([, v]) => v.taskId != null && (lastStatuses[v.taskId] || {}).status === "submitted").map(([k]) => k);
}
function paintDeleteDone() {
  const n = doneKeys().length;
  el("deleteDone").hidden = !n || el("p-saved").hidden;
  if (Date.now() - confirmDone > CONFIRM_MS) {
    el("deleteDone").textContent = `Delete submitted (${n})`;
    arm(el("deleteDone"), false);
  }
}
el("deleteDone").addEventListener("click", () => {
  const keys = doneKeys();
  if (!keys.length) return;
  if (Date.now() - confirmDone > CONFIRM_MS) {
    confirmDone = Date.now();
    el("deleteDone").textContent = `Click again to delete ${keys.length}`;
    arm(el("deleteDone"), true);
    setTimeout(paintDeleteDone, CONFIRM_MS + 50);
    return;
  }
  confirmDone = 0;
  arm(el("deleteDone"), false);
  queueDelete(keys);
  flash(`Deleted ${keys.length} submitted video${keys.length === 1 ? "" : "s"}`);
});

// Is the saved video's task already submitted? Known statuses are kept in chrome.storage.local
// ("clTaskStatus"): written by a Label Studio tab when a Submit / Skip goes through, from its task
// list, and on request. The popup can't ask the server itself (its requests aren't signed in), so
// it asks an open Label Studio tab to look up the missing or old ones ("clStatusWanted").
const RECHECK_MS = 6 * 3600 * 1000; // a known status only changes on Submit / Skip, recorded at once
const badges = new Map(); // taskId -> paint(info, stale, failed)
const STATUS_TEXT = { submitted: "Submitted", skipped: "Skipped", open: "Not submitted" };

async function renderSaved() {
  const { cacheLimitGB } = await chrome.storage.sync.get(DEFAULTS);
  const { clCacheIndex: idx = {} } = await chrome.storage.local.get({ clCacheIndex: {} });
  const entries = Object.entries(idx).sort((a, b) => (b[1].used || 0) - (a[1].used || 0));
  const used = entries.reduce((t, [, v]) => t + (v.size || 0), 0);
  const limit = cacheLimitGB * 1e9;
  el("used").textContent = U.fmtBytes(used);
  el("limitTxt").textContent = U.fmtBytes(limit);
  el("countTxt").textContent = entries.length ? `, ${entries.length} video${entries.length > 1 ? "s" : ""}` : "";
  el("usedBar").style.width = Math.min(100, (100 * used) / limit).toFixed(1) + "%";
  const { clTaskStatus: statuses = {} } = await chrome.storage.local.get({ clTaskStatus: {} });
  lastStatuses = statuses;
  lastEntries = entries;
  badges.clear();
  const wanted = []; // tasks whose status is missing or old
  const list = el("list");
  list.textContent = "";
  for (const [key, v] of entries) {
    const li = document.createElement("li");
    const name = document.createElement("p");
    name.className = "name";
    name.textContent = v.taskId != null ? `Task ${v.taskId}` : "Video";
    if (v.taskId != null) {
      const badge = document.createElement("span");
      badge.className = "status";
      name.append(" ", badge);
      const known = statuses[v.taskId] || null;
      const linkTo = (url) => {
        if (!url || name.querySelector("a.task")) return;
        // The task name opens the task in a new tab.
        const a = document.createElement("a");
        a.className = "task";
        a.href = url;
        a.textContent = `Task ${v.taskId}`;
        a.title = "Open this task in a new tab";
        a.addEventListener("click", (e) => {
          e.preventDefault();
          chrome.tabs.create({ url });
        });
        name.firstChild.replaceWith(a);
      };
      // failed: nothing came back (no Label Studio tab open, or signed out).
      const paint = (info, stale, failed) => {
        badge.textContent = info ? STATUS_TEXT[info.status] : failed ? "Unknown" : "Checking…";
        badge.dataset.s = info ? info.status : failed ? "unknown" : "checking";
        badge.classList.toggle("stale", !!(info && stale));
        badge.title = info
          ? stale
            ? "Last known status; checking again"
            : ""
          : failed
            ? "Couldn't check. Keep a Label Studio tab open (signed in), then open this list again."
            : "Asking Label Studio whether this task is submitted";
        if (info) linkTo(info.url);
      };
      linkTo(v.url || (known && known.url)); // known without asking: shown at once
      const recent = known && Date.now() - (known.at || 0) < RECHECK_MS;
      paint(known, !recent);
      if (!recent) wanted.push(v.taskId);
      badges.set(String(v.taskId), paint);
    }
    const file = document.createElement("span");
    file.className = "file";
    file.textContent = `${v.name || key}, opened ${ago(v.used)}`;
    file.title = key;
    const size = document.createElement("span");
    size.className = "size";
    size.textContent = U.fmtBytes(v.size);
    const del = document.createElement("button");
    del.className = "link danger del";
    del.type = "button";
    del.textContent = "Delete";
    del.setAttribute("aria-label", `Delete the saved video of task ${v.taskId ?? ""}`);
    del.addEventListener("click", () => queueDelete([key]));
    li.append(name, size, file, del);
    list.appendChild(li);
  }
  if (wanted.length) {
    chrome.storage.local.set({ clStatusWanted: { at: Date.now(), ids: wanted } }); // an open Label Studio tab looks them up
    clearTimeout(giveUp);
    giveUp = setTimeout(() => {
      for (const id of wanted) if (!(lastStatuses[id] && Date.now() - (lastStatuses[id].at || 0) < RECHECK_MS)) badges.get(String(id))?.(lastStatuses[id] || null, false, true);
    }, 20000);
  }
  paintDeleteDone();
  el("empty").hidden = entries.length > 0;
  el("deleteAll").disabled = entries.length === 0;
}
// Statuses arriving from a Label Studio tab: update the badges in place.
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== "local" || !c.clTaskStatus) return;
  lastStatuses = c.clTaskStatus.newValue || {};
  for (const [id, info] of Object.entries(lastStatuses)) badges.get(id)?.(info, false, false);
  paintDeleteDone();
});
// Redraw when the saved videos change (not for the statuses this list itself stores).
chrome.storage.onChanged.addListener((c, area) => area === "local" && (c.clCacheIndex || c.clCacheDeletes) && renderSaved());

chrome.storage.sync.get(DEFAULTS, (s) => {
  write(s);
  renderSaved();
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("ready")));
});

// ---------- field help tooltips ----------
const tipBox = el("tooltip");
let tipFor = null;
let tipTimer;
function showTip(btn) {
  clearTimeout(tipTimer);
  if (tipFor && tipFor !== btn) tipFor.removeAttribute("aria-expanded");
  tipFor = btn;
  btn.setAttribute("aria-expanded", "true");
  btn.setAttribute("aria-describedby", "tooltip");
  tipBox.textContent = btn.dataset.tip;
  tipBox.hidden = false;
  const b = btn.getBoundingClientRect();
  const t = tipBox.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const m = 8;
  const left = Math.min(Math.max(b.left + b.width / 2 - t.width / 2, m), vw - t.width - m);
  const above = b.top - t.height - 8 >= m;
  tipBox.dataset.side = above ? "above" : "below";
  tipBox.style.left = left + "px";
  tipBox.style.top = (above ? b.top - t.height - 8 : b.bottom + 8) + "px";
  tipBox.style.setProperty("--ax", b.left + b.width / 2 - left + "px");
  requestAnimationFrame(() => tipBox.classList.add("show"));
}
function hideTip() {
  if (!tipFor) return;
  tipFor.removeAttribute("aria-expanded");
  tipFor.removeAttribute("aria-describedby");
  tipFor = null;
  tipBox.classList.remove("show");
  tipTimer = setTimeout(() => (tipBox.hidden = true), 150);
}
document.querySelectorAll(".tip").forEach((btn) => {
  btn.addEventListener("mouseenter", () => showTip(btn));
  btn.addEventListener("mouseleave", hideTip);
  btn.addEventListener("focus", () => showTip(btn));
  btn.addEventListener("blur", hideTip);
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    tipFor === btn ? hideTip() : showTip(btn);
  });
});
document.addEventListener("keydown", (e) => e.key === "Escape" && hideTip());
