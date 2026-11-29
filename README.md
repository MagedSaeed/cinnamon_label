# Cinnamon Label

A Chrome extension that gives Label Studio's video segmentation page (Cinnamon 2026 project) a smoother editor: one player with a waveform, drag-to-edit segments, and a roomy right-to-left transcript box.

It only changes the page's interface. It edits the annotation inside Label Studio and **never submits, updates, skips or deletes on its own**. Submitting stays a click on Label Studio's own **Submit** button, which stays visible and works as before.

## Install (load unpacked)

1. Download this repository (`git clone`, or **Code → Download ZIP** and unzip it).
2. Open `chrome://extensions` (also works in Edge and Brave).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the `extension` folder inside the repository.
5. Pin the Cinnamon Label icon so its settings are one click away.
6. Open (or reload) a task in Label Studio.

**Updating:** pull the latest code (or unzip the new version into the same folder), click the reload ↻ icon on the Cinnamon Label card in `chrome://extensions`, then reload your Label Studio tabs. Your settings and saved videos are kept.

## Using it

- A task opens in Label Studio's own interface. Click **Use Cinnamon Label** (bottom of the editor) to switch. Your choice is remembered; **Switch to native UI** in the header goes back. Put the button away with ✕ if you work in the native interface; the small logo in the corner brings it back.
- **Video:** the video streams while it downloads and is saved in the browser, so it opens instantly next time. The bar along the waveform shows what has downloaded; playing beyond it may pause briefly.
- **Segments:**
  - Drag on an empty part of the waveform to create a segment (works in either mode).
  - The button beside the play controls adds segments in one of two modes, chosen with its ▾ menu (remembered):
    - **Mark segment:** press it where the speech starts, then **Mark end** where it ends, while playing.
    - **Draw segment:** press it, then drag across an empty part of the waveform (Esc or ✕ to stop).
  - If the playhead is inside a segment, a yellow note above the button says so.
  - Drag a segment's edge to move it. Segments are always separate: only that segment changes, and an edge stops at its neighbour's edge instead of pushing it. Shift turns snapping off.
  - Hold **Ctrl** (⌘ on a Mac) and drag a segment's middle to slide the whole segment left or right, keeping its length. Without the key a click only selects, so a segment never shifts by accident.
  - Fine-tune start and end with the − / + buttons or by typing a time.
  - **Split at playhead**, **Merge with next**, **Delete**, **Undo** and **Redo** are in the toolbar.
  - Segments never overlap. **Split at playhead** leaves a small gap (100 ms by default, set in the popup) and the new part starts with empty answers; merging keeps the first segment's answers and joins the transcripts.
- **Reviewing:** each segment card shows a small waveform of its segment, shaded by loudness. While the video plays, the part already played fills in with a moving playhead; with no segment selected, the segment being played is also lit on the main waveform and its card stays in view. Click a card's waveform to move the playhead to that point.
- **« / »** on either side of **Mark segment** step back / forward 2 seconds (also **Ctrl+Shift+A** / **Ctrl+Shift+D**, even while typing; **Ctrl+Shift+S** plays / pauses).
- **Set default answers** (above the segment list) opens a dialog where you pick default answers for the dialect, micro-dialect and code-switching questions. When you create or open a segment, any of those questions that's still empty gets the default (one Undo removes them); answers already there are never replaced. The line under the button shows the defaults; **Clear** (there or in the dialog) removes them, and also takes them back out of the segments they filled in this task, as long as you haven't changed those answers (one Undo restores them). Defaults are kept per project in this browser.
- **Replay segment** (under the transcript) plays the open segment once; turn on **Loop** to repeat it until you pause. Loop is also a round button (⇄, filled when on) right under the open segment's play button, so you can set it before choosing gender and dialect; the two stay in sync, and the segment's play button loops too while it is on. Closing the segment ends the replay and the video plays on. A round **Delete** button sits under Loop in the open segment's left column: click it once and it turns red with a ring running down for 2 seconds; click again within that time to delete (Undo brings the segment back). The form ends with a row of its own: **Replay segment** (while the transcript box is still hidden) and **Next segment**, which opens the next segment and plays it (looping too if Loop is on).
- **Questions and transcript:** the open segment's card shows its questions and the transcript box (with a reminder of the Ctrl+Shift+A / S / D playback keys under it). The whole-video questions are at the top of the side panel, followed by the project's notes, shown once for all segments (the ⓘ next to a question jumps to its note). Click **Notes** to fold or unfold them; the choice is remembered in this browser.
- **Screen space:** Cinnamon Label also covers Label Studio's Info / Regions panel on the right (the segment cards show the same); **Switch to native UI** brings it back. Label Studio's Submit / Update bar stays visible.
- **Task list:** each row has a small button: ↓ downloads that task's video now, ✓ means it is saved (click to download again), and a percentage shows a running download (click to stop).
- **Before submitting:** edits are written into Label Studio as you work; the Submit button waits for the last one. Label Studio's draft saving is turned off on this server (it is refused), so the extension keeps a local backup of unsubmitted work and offers to restore it if the task is reopened empty.

## Keyboard

The **?** button next to the Cinnamon Label name in the editor's header (or the **?** key) shows a short description of the extension, these shortcuts and a few tips.

| Key | Action |
| --- | --- |
| Space | Play / pause |
| ← / → | Back / forward 5 seconds |
| Esc | Cancel **Mark segment** / **Draw segment**, or unselect the segment |
| Ctrl+Shift+A / S / D (⌘⇧ on a Mac) | Back 2 seconds / play-pause / forward 2 seconds, also while typing |
| Ctrl (⌘) + drag | Move a whole segment |

Keys typed into text boxes stay in the text box, except Ctrl+Shift+A / S / D. Other Ctrl / Cmd shortcuts are left to the browser and Label Studio.

## Settings (extension icon)

- **General:**
  - turn the extension on or off;
  - stop Label Studio's draft auto-save;
  - parallel connections (1–4);
  - download the next 1 or 2 tasks ahead;
  - editing options: the close-up waveform, the nudge steps for the − / + buttons, and the split gap.
- **Saved videos:** see what is saved and how much space it uses; delete one or all. The oldest are removed automatically above the size limit. Each video links to its task and shows whether it is submitted (the last known status appears at once, faded while it is checked again; a task you submit or skip is marked right away). Statuses are looked up through an open Label Studio tab, so keep one open. **Delete submitted** removes the saved videos of submitted tasks (click twice to confirm).

## Development

- Plain JavaScript, Manifest V3, no build step. Content scripts are in `extension/src/content`, the page bridge (which talks to Label Studio's annotation state) in `extension/src/page/bridge.js`, pure logic in `extension/src/shared`.
- Tests: `node --test tests/*.test.js`
- Icons: `python3 tools/make_icons.py extension/icons` (needs Pillow) draws the PNG icons to match `extension/icons/logo.svg`.
