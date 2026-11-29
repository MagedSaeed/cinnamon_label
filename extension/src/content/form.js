// Renders a form described by shared/config.js, arranged by CLConfig.layout():
//  - questions as aligned rows (label column | answers), headers become the labels;
//  - follow-up questions indented under the answer that reveals them;
//  - help text tucked behind an "i" next to its question;
//  - single on/off options as switches; the large text field (transcript) as its own card.
// The DOM is built once per form key (task, or a segment id) and then only updated, so a field
// being typed in is never replaced under the cursor.
(() => {
  const CL = globalThis.CL;
  const CFG = globalThis.CLConfig;

  CL.FORM_CSS = `
.rows{display:flex; flex-direction:column}
/* a group = a top-level question with its follow-ups; rules only between groups */
.grp{display:flex; flex-direction:column; padding:6px 0; border-top:1px solid var(--line)}
.grp:first-child{border-top:0; padding-top:0}
.grp > .q, .grp > .tg{border-top:0; padding:5px 0}
.grp > .tcard{margin:6px 0 2px}
.q{display:grid; grid-template-columns:minmax(130px,180px) 1fr; column-gap:14px; align-items:start; padding:9px 0; border-top:1px solid var(--line)}
.rows > .q:first-child, .rows > .tg:first-child{border-top:0; padding-top:2px}
/* Follow-up questions sit at the same level as the others, each separated by a hairline; they
   simply appear right after the question whose answer reveals them. */
.grp > .q + .q, .grp > .q + .tg, .grp > .tg + .q, .grp > .tg + .tg{border-top:1px solid var(--line); padding-top:9px}
.grp > [hidden] + .q, .grp > [hidden] + .tg{border-top:1px solid var(--line)}
.lab{display:flex; align-items:center; gap:6px; min-height:28px; font-size:13px; font-weight:600; color:var(--ink); line-height:1.3}
.lab .dot{width:6px; height:6px; border-radius:50%; background:var(--cinnamon); flex:none; visibility:hidden}
.need > .lab .dot, .tcard.need .dot{visibility:visible}
.info{width:17px; height:17px; padding:0; display:inline-grid; place-items:center; border:1px solid currentColor; border-radius:50%; background:none;
  color:var(--faint); font:italic 600 10px/1 Georgia,"Times New Roman",serif; flex:none}
.info:hover, .info[aria-expanded="true"]{color:var(--cinnamon)}
.ctl{min-width:0}
.help{margin:0; padding:8px 10px; border-radius:6px; background:var(--surface); color:var(--muted); font-size:12.5px; line-height:1.5}
/* notes: help texts from the config, always visible, at the end of the form */
.notes{display:flex; flex-direction:column; gap:8px; margin-top:12px}
.notes h5{margin:0; font-size:13px; font-weight:650; color:var(--ink)}
.notehead{display:flex; align-items:center; gap:6px; align-self:flex-start; margin:0; padding:2px 0; border:0; background:none; color:var(--ink); font-size:13px; font-weight:650; cursor:pointer}
.notehead .nc{display:none; color:var(--muted); font-weight:500}
.notehead svg{width:14px; height:14px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; color:var(--muted); transition:transform .15s}
.notes.folded .notehead svg{transform:rotate(-90deg)}
.notes.folded .notehead .nc{display:inline}
.notes.folded .help{display:none}
@media (prefers-reduced-motion:reduce){.notehead svg{transition:none}}
.notes .help{padding:10px 14px; border-left:4px solid var(--cinnamon); border-radius:0 8px 8px 0; color:var(--ink); background:#fbf3ee;
  font-size:14px; line-height:1.65; transition:background .3s}
.notes .help.flash{background:#f3dccd}
.chips{display:flex; flex-wrap:wrap; gap:6px}
.chip{padding:4px 11px; border:1px solid var(--line); border-radius:999px; background:var(--panel); color:var(--ink); font-size:13px; line-height:1.35}
.chip:hover:not(:disabled){border-color:#c9ced6}
.chip[aria-checked="true"], .chip[aria-pressed="true"]{background:var(--cinnamon); border-color:var(--cinnamon); color:#fff}
.fi{width:100%; padding:5px 9px; font:inherit; font-size:14px; color:var(--ink); background:var(--panel); border:1px solid var(--line); border-radius:6px; resize:vertical}
.fi:focus, .tx:focus{outline:none; border-color:var(--cinnamon); box-shadow:0 0 0 3px var(--cinnamon-soft)}
/* switch rows */
.tg{display:flex; align-items:center; gap:10px; padding:9px 0; border-top:1px solid var(--line)}
.sw{position:relative; width:32px; height:18px; flex:none; border:0; padding:0; border-radius:999px; background:#d5d9e0; transition:background .15s}
.sw::after{content:""; position:absolute; top:2px; left:2px; width:14px; height:14px; border-radius:50%; background:#fff; box-shadow:0 1px 2px rgba(0,0,0,.25); transition:transform .15s}
.sw[aria-checked="true"]{background:var(--cinnamon)}
.sw[aria-checked="true"]::after{transform:translateX(14px)}
.tg .tl{font-size:13px; font-weight:600; color:var(--ink); cursor:pointer}
/* transcript card */
.tcard{margin:10px 0 4px; padding:12px; border:1px solid var(--line); border-radius:10px; background:var(--panel)}
.thead{display:flex; align-items:center; gap:8px; margin-bottom:8px}
.thead .lab{min-height:0}
.thead .count{margin-left:auto; color:var(--faint); font-size:12px; font-weight:400; font-variant-numeric:tabular-nums}
.tx{display:block; width:100%; min-height:128px; padding:10px 12px; resize:vertical; color:var(--ink); background:#fff;
  border:1px solid var(--line); border-radius:8px; font-size:22px; line-height:1.85;
  font-family:"Noto Naskh Arabic","Amiri","Scheherazade New","Noto Sans Arabic","Segoe UI","Arial",serif}
.tbar{display:flex; align-items:center; gap:8px; margin-top:8px}
.ffoot{display:flex; align-items:center; gap:8px; margin-top:10px; padding-top:10px; border-top:1px solid var(--line)}
.nextbtn{margin-left:auto; flex:none}
.tbar:empty{display:none}
.keyhint{margin:8px 0 0; color:var(--faint); font-size:11.5px; line-height:1.6}
.keyhint kbd{padding:0 5px; border:1px solid var(--line); border-bottom-width:2px; border-radius:4px; background:var(--surface); color:var(--muted); font:inherit; font-size:11px}
/* Loop: a round button in a rail under the card's play button, in the same column */
.loop{display:flex; align-items:center; gap:6px; padding-left:4px; font-size:13px; color:var(--ink); cursor:pointer}
.hasrail{display:grid; grid-template-columns:34px minmax(0,1fr); column-gap:14px}
.hasrail > :not(.rail){grid-column:2}
.rail{grid-column:1; grid-row:1 / span 9; align-self:stretch; margin:-12px 0 -14px -14px; padding:6px 4px 0 8px; display:flex; flex-direction:column;
  align-items:center; gap:8px; border-right:1px solid #e9ecf0}
.rb{display:grid; place-items:center; width:26px; height:26px; padding:0; border-radius:50%; border:1px solid var(--line); background:var(--panel); color:var(--muted); flex:none}
.rb svg{width:13px; height:13px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round}
.rb:hover{border-color:var(--cinnamon); color:var(--cinnamon)}
.rb[aria-pressed="true"]{background:var(--cinnamon); border-color:var(--cinnamon); color:#fff}
.rb.rdel{color:var(--err); border-color:#efc7c2}
.rb.rdel:hover{background:#fdf3f2; border-color:var(--err); color:var(--err)}
.rb.rdel{position:relative}
.rb.rdel .ring{position:absolute; inset:-5px; width:36px; height:36px; transform:rotate(-90deg); pointer-events:none; visibility:hidden}
.rb.rdel .ring circle{fill:none; stroke:var(--err); stroke-width:2.2; stroke-dasharray:103.7; stroke-dashoffset:0}
.rb.rdel.armed{background:var(--err); border-color:var(--err); color:#fff}
.rb.rdel.armed .ring{visibility:visible}
.rb.rdel.armed .ring circle{animation:rdel-run 2s linear forwards}
@keyframes rdel-run{to{stroke-dashoffset:103.7}}
@media (prefers-reduced-motion:reduce){.rb.rdel.armed .ring circle{animation:none}}
.unsup{color:var(--muted); font-size:12.5px; padding-top:5px}
.chip{white-space:nowrap; max-width:100%; overflow:hidden; text-overflow:ellipsis}
/* A narrow side panel: each question's label goes above its answers, which then get the full width. */
.side.narrow .card .q, .side.narrow #taskForm .q{grid-template-columns:minmax(0,1fr); row-gap:6px}
.side.narrow .card .lab, .side.narrow #taskForm .lab{min-height:0}
@media (prefers-reduced-motion:reduce){.sw, .sw::after{transition:none}}
`;

  const list = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const textValue = (v) => list(v).join("");
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  // The project's notes (help texts of the questions), once, for a shared Notes block.
  CL.renderNotes = function renderNotes(container, items) {
    container.textContent = "";
    const seen = new Set();
    for (const row of CFG.layout(items || [])) {
      const text = (row.help || []).join(" ");
      if (!text || seen.has(text)) continue;
      seen.add(text);
      const p = el("p", "help", text);
      p.dataset.t = text;
      container.append(p);
    }
    container.hidden = !seen.size;
    if (!seen.size) return;
    // A header that folds / unfolds the notes; the choice is remembered in this browser.
    const head = el("button", "notehead");
    head.type = "button";
    head.innerHTML = `<span class="nt">Notes</span><span class="nc"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
    head.querySelector(".nc").textContent = `(${seen.size})`;
    container.prepend(head);
    const set = (folded) => {
      container.classList.toggle("folded", folded);
      head.setAttribute("aria-expanded", String(!folded));
      head.title = folded ? "Show the notes" : "Hide the notes";
    };
    container._unfold = () => {
      if (!container.classList.contains("folded")) return;
      set(false);
      chrome.storage.local.set({ clNotesFolded: false });
    };
    CL.on(head, "click", () => {
      const folded = !container.classList.contains("folded");
      set(folded);
      chrome.storage.local.set({ clNotesFolded: folded });
    });
    set(false);
    chrome.storage.local.get({ clNotesFolded: false }, (o) => set(!!o.clNotesFolded));
  };

  CL.FormView = class FormView {
    // items: from CLConfig.buildForm; onChange(name, value, { text }); extras: { onReplay, loop, onNext, onBlur }
    // notes: an element holding the notes shared by every segment (see FormView.renderNotes); the
    // form then shows no notes of its own, and each question's "i" jumps to its note there.
    constructor(container, { items, onChange, extras = {}, notes = null }) {
      this.el = container;
      this.sharedNotes = notes;
      this.items = items;
      this.rows = CFG.layout(items);
      this.onChange = onChange;
      this.extras = extras;
      this.key = null;
      this.nodes = [];
      this.readOnly = false;
    }

    // key: what this form is for (e.g. a segment id). values: { name: answer } incl. whole-task answers.
    render(key, values, { readOnly = false } = {}) {
      if (key !== this.key || readOnly !== this.readOnly) this._build(key, readOnly);
      this.values = values;
      for (const n of this.nodes) n.update(values);
    }

    // The visible transcript field (for focusing).
    firstBigText() {
      const n = this.nodes.find((x) => x.big && !x.root.hidden);
      return n ? n.input : null;
    }

    _build(key, readOnly) {
      this.key = key;
      this.readOnly = readOnly;
      this.el.textContent = "";
      const wrap = el("div", "rows");
      this.el.appendChild(wrap);
      // Help texts are shown at the end, always visible while their question is.
      const notes = el("section", "notes");
      notes.append(el("h5", null, "Notes"));
      this._notes = notes;
      this.nodes = this.rows.map((r) => this._row(r, readOnly));
      // Group each top-level row with the follow-ups below it.
      // The transcript card is a group of its own; a group that starts with a follow-up question
      // shows it un-indented (its parent is in an earlier group) and indents relative to it.
      const groups = [];
      let grp = null;
      let base = 0;
      let afterCard = false;
      this.nodes.forEach((n, i) => {
        const r = this.rows[i];
        const depth = r.depth || 0;
        if (!grp || afterCard || depth === 0 || r.type === "transcript") {
          grp = el("div", "grp");
          wrap.appendChild(grp);
          groups.push(grp);
          base = depth;
        }
        afterCard = r.type === "transcript";
        const rel = depth - base;
        n.root.classList.toggle("nested", rel > 0);
        if (rel > 0) n.root.style.setProperty("--d", String(rel - 1));
        else n.root.style.removeProperty("--d");
        grp.appendChild(n.root);
      });
      // Loop sits in a rail under the card's play button (same column), whether or
      // not the transcript is showing yet (so you can listen before choosing gender and dialect).
      // The rail also holds Delete (below Loop): a segment-level action, away from Next segment.
      const tc = this.nodes.find((n) => n.rctl);
      const canDelete = !!(this.extras.onDelete && !readOnly);
      this.el.classList.toggle("hasrail", !!tc || canDelete);
      if (tc || canDelete) {
        const rail = el("div", "rail");
        if (tc) rail.append(...tc.rctl.childNodes);
        if (canDelete) {
          const del = el("button", "rb rdel");
          del.type = "button";
          del.title = "Delete this segment (Undo brings it back)";
          del.setAttribute("aria-label", "Delete this segment");
          const BIN = `<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>`;
          const CHECK = `<svg viewBox="0 0 24 24"><path d="M5 12.5 10 17.5 19 7"/></svg>`;
          const RING = `<svg class="ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16.5"/></svg>`;
          del.innerHTML = BIN + RING;
          // Two clicks to delete: the first arms it for 2 s (a ring runs down around the button),
          // the second deletes. A single stray click never deletes.
          const ARM_MS = 2000;
          let armTimer = 0;
          const disarm = () => {
            clearTimeout(armTimer);
            armTimer = 0;
            del.classList.remove("armed");
            del.innerHTML = BIN + RING;
            del.title = "Delete this segment (Undo brings it back)";
            del.setAttribute("aria-label", "Delete this segment");
          };
          CL.on(del, "click", () => {
            if (!armTimer) {
              del.innerHTML = CHECK + RING;
              void del.offsetWidth; // restart the ring
              del.classList.add("armed");
              del.title = "Click again to delete this segment";
              del.setAttribute("aria-label", "Click again to delete this segment");
              if (this.extras.onDeleteArmed) this.extras.onDeleteArmed();
              armTimer = setTimeout(disarm, ARM_MS);
              return;
            }
            disarm();
            if (this.extras.onDelete) this.extras.onDelete();
          });
          rail.append(del);
        }
        this.el.prepend(rail);
      }
      this.nodes.push({ root: wrap, update: () => groups.forEach((g) => (g.hidden = [...g.children].every((c) => c.hidden))) });
      // A last row of its own: Replay segment and the Loop switch on the left, Next segment at the
      // right. Always there, after every question (whether or not the transcript box shows).
      if (this.extras.onNext || this.extras.onReplay) {
        const foot = el("div", "ffoot");
        const tcard = this.nodes.find((n) => n.big);
        const moved = tcard && tcard.bar && tcard.bar.children.length ? [...tcard.bar.children] : null;
        if (moved) {
          foot.append(...moved); // the transcript box's Replay + Loop (same buttons, same handlers)
          tcard.bar.remove();
        } else if (this.extras.onReplay) {
          const rep = el("button", "btn"); // no transcript box: Replay goes here directly
          rep.type = "button";
          rep.title = "Play this segment again";
          rep.innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v6h6"/></svg>Replay segment`;
          CL.on(rep, "click", () => this.extras.onReplay && this.extras.onReplay());
          foot.append(rep);
        }
        if (this.extras.onNext) {
          const next = el("button", "btn nextbtn");
          next.type = "button";
          next.title = "Open the next segment and play it";
          next.innerHTML = `Next segment<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>`;
          CL.on(next, "click", () => this.extras.onNext && this.extras.onNext());
          foot.append(next);
        }
        this.el.appendChild(foot);
      }
      if (!this.sharedNotes && notes.children.length > 1) {
        this.el.appendChild(notes);
        this.nodes.push({ root: notes, update: () => (notes.hidden = ![...notes.querySelectorAll(".help")].some((h) => !h.hidden)) });
      }
    }

    _set(name, value, text) {
      this.onChange(name, value, { text });
    }

    _row(row, ro) {
      const node = this._rowInner(row, ro);
      if (row._help) {
        const upd = node.update;
        node.update = (values) => {
          upd(values);
          row._help.hidden = node.root.hidden;
        };
      }
      return node;
    }

    _rowInner(row, ro) {
      const it = row.item;
      const vis = (values) => CFG.isVisible(it || row, values);
      const need = (values) => !!it && vis(values) && CFG.isRequired(it) && !CFG.isAnswered(it, values);

      if (row.type === "title" || row.type === "note") {
        const root = el("p", row.type === "title" ? "lab" : "help", row.text);
        if (row.type === "note") root.style.gridColumn = "auto";
        return { root, update: (values) => (root.hidden = !vis(values)) };
      }

      // Label with required dot and optional help toggle.
      const makeLabel = (cls = "lab") => {
        const lab = el("div", cls);
        lab.append(el("span", null, row.label));
        lab.append(el("span", "dot"));
        lab.lastChild.title = "Needs an answer";
        return lab;
      };
      // The help text goes to the Notes block (always visible while the question is); the "i" next to
      // the question jumps to it.
      const addHelp = (root, lab) => {
        if (!row.help.length) return;
        const text = row.help.join(" ");
        const shared = this.sharedNotes && [...this.sharedNotes.querySelectorAll(".help")].find((h) => h.dataset.t === text);
        const help = shared || el("p", "help", text);
        if (!shared) this._notes.append(help);
        const btn = el("button", "info", "i");
        btn.type = "button";
        btn.title = "See the note below";
        btn.setAttribute("aria-label", `Note about ${row.label}`);
        CL.on(btn, "click", () => {
          if (shared && this.sharedNotes._unfold) this.sharedNotes._unfold(); // a folded note opens first
          help.scrollIntoView({ block: "nearest", behavior: "smooth" });
          help.classList.add("flash");
          setTimeout(() => help.classList.remove("flash"), 1200);
        });
        lab.append(btn);
        if (!shared) row._help = help; // a shared note stays visible whatever this segment shows
      };
      const nest = (root) => {
        if (row.depth > 0) {
          root.classList.add("nested");
          root.style.setProperty("--d", String(row.depth - 1));
        }
      };

      if (row.type === "toggle") {
        const root = el("div", "tg");
        nest(root);
        const sw = el("button", "sw");
        sw.type = "button";
        sw.setAttribute("role", "switch");
        sw.setAttribute("aria-label", row.label);
        sw.disabled = ro;
        const value = it.options[0].value;
        const flip = () => {
          if (ro) return;
          const on = list(this.values && this.values[it.name]).includes(value);
          this._set(it.name, on ? [] : [value], false);
        };
        CL.on(sw, "click", flip);
        const tl = el("span", "tl", row.label);
        CL.on(tl, "click", flip);
        root.append(sw, tl);
        if (row.help.length) addHelp(root, root);
        return {
          root,
          update: (values) => {
            root.hidden = !vis(values);
            sw.setAttribute("aria-checked", String(list(values[it.name]).includes(value)));
          },
        };
      }

      if (row.type === "transcript") {
        const root = el("section", "tcard");
        const head = el("div", "thead");
        const lab = makeLabel();
        head.append(lab);
        const count = el("span", "count");
        head.append(count);
        root.append(head);
        addHelp(root, lab);
        const input = el("textarea", "tx");
        input.dir = it.dir;
        if (it.dir === "rtl") input.lang = "ar";
        input.placeholder = it.placeholder || "";
        input.spellcheck = false;
        input.setAttribute("aria-label", row.label);
        input.readOnly = ro;
        CL.on(input, "input", () => this._set(it.name, input.value, true));
        CL.on(input, "blur", () => this.extras.onBlur && this.extras.onBlur());
        CL.onFieldKey(input, () => {}); // typed keys stay in the field (never reach Label Studio)
        root.append(input);
        const bar = el("div", "tbar"); // Replay segment and the Loop switch, under the text
        root.append(bar);
        // While typing, Space types a space: these keys control playback from here.
        const [kA, kS, kD] = CL.STEP_KEYS || [];
        if (kA && !ro) {
          const kh = el("p", "keyhint");
          kh.innerHTML = `<kbd>${kS}</kbd> play / pause · <kbd>${kA}</kbd> back 2 s · <kbd>${kD}</kbd> forward 2 s`;
          root.append(kh);
        }
        const rctl = el("span"); // Loop; _build moves it to the rail under the card's play button
        // The same Replay and Loop also sit under the text, within reach while transcribing.
        if (this.extras.onReplay) {
          const replay = el("button", "btn");
          replay.type = "button";
          replay.innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v6h6"/></svg>Replay segment`;
          CL.on(replay, "click", () => this.extras.onReplay && this.extras.onReplay());
          bar.append(replay);
        }
        if (this.extras.loop) {
          // Loop: on, Replay keeps repeating the segment until paused; off, it plays once.
          // Two controls (rail button, switch under the text) for one setting, painted together.
          const lp = this.extras.loop;
          const rb = el("button", "rb");
          rb.type = "button";
          rb.setAttribute("aria-label", "Loop");
          rb.innerHTML = `<svg viewBox="0 0 24 24"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`;
          const wrap = el("label", "loop");
          const sw = el("button", "sw");
          sw.type = "button";
          sw.setAttribute("role", "switch");
          sw.title = "On: Replay segment repeats until you pause. Off: it plays once.";
          wrap.append(sw, el("span", null, "Loop"));
          const paint = (on) => {
            rb.setAttribute("aria-pressed", String(on));
            rb.title = on ? "Loop is on: play and Replay repeat the segment until you pause. Click to turn off." : "Loop is off: the segment plays once. Click to loop it.";
            sw.setAttribute("aria-checked", String(on));
          };
          paint(!!lp.get());
          const flip = () => {
            const on = rb.getAttribute("aria-pressed") !== "true";
            paint(on);
            lp.set(on);
          };
          CL.on(rb, "click", flip);
          CL.on(sw, "click", flip);
          rctl.append(rb);
          bar.append(wrap);
        }
        return {
          root,
          big: true,
          input,
          rctl: rctl.children.length ? rctl : null,
          bar, // Replay segment + Loop: _build moves them into the form's last row
          update: (values) => {
            root.hidden = !vis(values);
            const v = textValue(values[it.name]);
            if (input.getRootNode().activeElement !== input && input.value !== v) input.value = v; // never under the cursor
            root.classList.toggle("need", need(values));
            const words = input.value.trim() ? input.value.trim().split(/\s+/).length : 0;
            count.textContent = words ? `${words} word${words === 1 ? "" : "s"}` : "";
          },
        };
      }

      // question row: choices, a small text, or an unsupported field
      const root = el("div", "q");
      nest(root);
      const lab = makeLabel();
      const ctl = el("div", "ctl");
      root.append(lab, ctl);
      addHelp(root, lab);

      if (it.kind === "choices") {
        const chips = el("div", "chips");
        chips.setAttribute("role", it.multiple ? "group" : "radiogroup");
        chips.setAttribute("aria-label", row.label);
        const buttons = it.options.map((o) => {
          const b = el("button", "chip", o.label);
          b.type = "button";
          if (o.hint) b.title = o.hint;
          if (!it.multiple) b.setAttribute("role", "radio");
          b.disabled = ro;
          CL.on(b, "click", () => {
            const cur = list(this.values && this.values[it.name]);
            let next;
            if (it.multiple) next = cur.includes(o.value) ? cur.filter((v) => v !== o.value) : cur.concat(o.value);
            else next = cur.includes(o.value) ? [] : [o.value]; // clicking the chosen one clears it
            this._set(it.name, next, false);
          });
          chips.appendChild(b);
          return [o, b];
        });
        ctl.append(chips);
        return {
          root,
          update: (values) => {
            root.hidden = !vis(values);
            const cur = list(values[it.name]);
            for (const [o, b] of buttons) b.setAttribute(it.multiple ? "aria-pressed" : "aria-checked", String(cur.includes(o.value)));
            root.classList.toggle("need", need(values));
          },
        };
      }

      if (it.kind === "textarea") {
        const input = el(it.rows > 1 ? "textarea" : "input", "fi");
        if (it.rows > 1) input.rows = it.rows;
        input.dir = it.dir;
        if (it.dir === "rtl") input.lang = "ar";
        input.placeholder = it.placeholder || "";
        input.spellcheck = false;
        input.setAttribute("aria-label", row.label);
        input.readOnly = ro;
        CL.on(input, "input", () => this._set(it.name, input.value, true));
        CL.on(input, "blur", () => this.extras.onBlur && this.extras.onBlur());
        CL.onFieldKey(input, () => {});
        ctl.append(input);
        return {
          root,
          update: (values) => {
            root.hidden = !vis(values);
            const v = textValue(values[it.name]);
            if (input.getRootNode().activeElement !== input && input.value !== v) input.value = v;
            root.classList.toggle("need", need(values));
          },
        };
      }

      ctl.append(el("div", "unsup", `Edit “${it.name}” (${it.tag}) in the native UI.`));
      return { root, update: (values) => (root.hidden = !vis(values)) };
    }
  };
})();
