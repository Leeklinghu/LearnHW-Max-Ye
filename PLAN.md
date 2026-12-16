# PLAN — Causal Web

**History learning widget · Design reference: Graph Studio, Social view**

## The question

Did it happen first, or did it cause what came next? Students often see dates on a timeline but have to explain causes in an essay. This widget puts both tasks in one place. Students can replay the order of events, then follow an arrow and read the argument for it. To draw their own arrow, they must explain **how one event changed what someone wanted, could do, or chose**.

## First visit

Start with an **empty Social canvas**, not a preloaded history lesson. No account is needed. Offer three ways to begin:

- **Create a new web** — name the web (optional) and enter the first event. Show it immediately. Add another event, choose the cause and effect, select a relationship type and explain the connection.
- **Load an example** — open **The road to World War I** with all dates visible and **Britain enters** selected. The original stays separate from student work. Ask: “Why did Britain enter the war? Which event was the immediate trigger, and what had been building for years?” Compare the two incoming arrows. The Titanic sank earlier but has no link. Its date alone is not evidence.
- **Import data** — choose a local JSON file or paste JSON. Validate the whole web before displaying it. Explain errors without replacing the current draft. No data is sent to a server.

**Input → validation → visualization.** Use the same Social graph and inspector for all three paths. Arrange student events automatically, including isolated events. Draw only explicitly supplied, explained links. Never infer causation from date order, placement or proximity. Returning students can resume a saved draft without loading the example. Confirm before replacing a draft. When example editing is enabled, the first edit makes a copy.

### Local JSON format

Use an object with an optional `title`, an `events` array (1–50 entries) and an optional `links` array. Each event has a unique string `id`, a `title`, and optionally `date` (use `?` for unknown), `end`, `description` and `source` (HTTP or HTTPS URL). Links reference event IDs in `from` and `to` and require `type` (`direct`, `trigger` or `condition`) and `reason`; `source` is optional. Reject invalid dates, missing endpoints, self-links, duplicate directed links and blank explanations. A file with events only produces **zero arrows**.

## Social: the primary workspace

- **Header:** red network mark, Causal Web, LearnHW / History, My webs and a red **+ Add event** button. Show the web title, example or draft status, and live counts of visible events and links. Group Search, Undo, Path, Connect and Help above the graph.
- **Canvas:** a large, lightly dotted white surface, not a grid of cards. An event is a circular grayscale image with a short bold caption. Use initials for student events without images. Show the full title and date on selection. Larger circles and count badges indicate more incident links, **not** greater historical importance. The selected event gets a red ring, red label and badge.
- **Arrows:** curved lines point from cause to effect. Keep arrowheads clear of photos and labels. The lower-left legend doubles as a filter; selecting the active type again restores all types. Use pattern and text as well as color.
- **Inspector:** a right panel on wide screens, a compact bottom bar and expandable sheet at narrower widths. Keep the selected event, Focus, Trace and Path accessible without covering the graph. Show date, description, source, and **All / Causes / Effects** with counts. Selecting a relationship reveals its explanation; selecting its other endpoint moves to that event.
- **Bottom controls:** Reflow, zoom out, current zoom, zoom in, Fit and Reset layout. Below them, keep the timeline player visible. Zoom reflects the actual viewport; the screenshot’s percentage is not a fixed setting.

| Relationship | Social line | Student-facing definition |
|---|---|---|
| Direct cause | Solid red | An action or decision that helped produce the outcome. |
| Trigger | Dotted gold | The immediate spark that set a change in motion. |
| Long-term condition | Dashed blue | A situation that made the outcome more likely over time. |

## Explore the network

1. **Select or hover** to highlight connected events and dim unrelated ones. Select any arrow to inspect the reason, type and source. Search by title, date or description.
2. **Focus** shows the selected event and its immediate neighbors in both directions. **+1 step** expands one layer at a time. Show all returns to the full graph.
3. **Trace** follows effects forward or causes backward in successive layers. Allow stopping and opening individual steps. Visit each event once so cycles cannot trap playback.
4. **Path** takes a start and destination. Highlight one shortest directed path using breadth-first search, with an explanation at each step. If none exists, say “No forward path in this web.” A path summarizes the author's reasoning; it does not establish historical truth.
5. **Move and navigate:** drag a node and let neighbors respond briefly. Drag empty space to pan; wheel, pinch or use buttons to zoom. Fit changes the camera only. Reflow spreads crowded nodes apart and draws linked nodes closer. Reset restores the initial layout without deleting work. Position is not a date or a causal claim.
6. **Play time:** play, pause or scrub through ordered events. Reveal a link only once both endpoints appear. Slider steps represent events, not equal durations. The list button opens a chronological list with manual controls for ties. Keep unknown dates in a separate tray and include them in All dates, never at an invented date.

## Build a web

- Create, rename, duplicate and delete local webs. Confirm destructive actions. Limit each web to 50 events.
- Add or edit an event: title (required, up to 60 characters), date or unknown, optional end date, description (up to 300 characters) and source. Warn on matching title and date without blocking. Deleting an event also removes its incident links; Undo restores the event and links together.
- Select the cause, choose **Connect**, then select the effect. Shift-drag is a desktop shortcut. **Add effect** creates a new event with its link in one operation. Require a relationship type and nonblank explanation. Block self-links and duplicate directed links; offer to edit an existing one.
- Warn about explanations under eight words, chronology-only reasoning, an effect clearly predating its cause, or a cycle. Do not infer a contradiction from overlapping or incomplete dates. These checks do not grade historical accuracy. No AI, server uploads or teacher dashboard.
- Accept year, year-month, full date, ranges, approximate dates and BCE; reject year zero and invalid dates. Order by start, then end, then manual order. Put less precise dates first within a period. Approximation does not change sort order. Order 1 BCE immediately before 1 CE.
- Batch entry: `time | title` per line, preview errors before saving. Support `1914`, `1914-06`, `1914-06-28`, `c. 1914`, `500 BCE`, `?`. Additional named-month and range parsing can follow.

## Example data: 13 events, 17 links

Each destination below represents one outgoing arrow. Store a separate written explanation for every arrow. Use the prototype’s source credits for the historical context and public-domain images. A portrait or document illustrates the event; it is not itself the event or proof of a connection.

| Date | Event | Direct cause → | Trigger → | Long-term condition → |
|---|---|---|---|---|
| 1882–1907 | Alliances form | — | — | German backing, Russia mobilizes, War on Russia |
| c. 1898–1914 | Arms race | — | — | Russia mobilizes, Britain enters |
| 1912-04-15 | Titanic sinks | — | — | — |
| 1914-06-28 | Sarajevo | — | German backing, Ultimatum | — |
| 1914-07-05 | German backing | Ultimatum, War on Serbia | — | — |
| 1914-07-23 | Ultimatum | Serbia replies, War on Serbia | — | — |
| 1914-07-25 | Serbia replies | — | War on Serbia | — |
| 1914-07-28 | War on Serbia | Russia mobilizes | — | — |
| 1914-07-30 | Russia mobilizes | War on Russia | — | — |
| 1914-08-01 | War on Russia | War on France | — | — |
| 1914-08-03 | War on France | Belgium invaded | — | — |
| 1914-08-04 | Belgium invaded | — | Britain enters | — |
| 1914-08-04 | Britain enters | — | — | — |

For example, **Belgium invaded → Britain enters** is a trigger: Britain had guaranteed Belgian neutrality, and the invasion helped settle a divided cabinet’s debate in favor of intervention. That is more informative than “Britain entered later.”

## Implementation and scope

- **Core:** Social, graph exploration, timeline, event and link editing, undo, local drafts, the example and both entry points. Use React, TypeScript and hand-written SVG in `app/src/widgets/history/causal-web/`. Lazy-load `/history/causal-web` in `App.tsx`; the existing `/history/**` Hosting rewrite covers it. Add a Featured widgets entry on Home and a card on History.
- Follow the LearnHW `/admin` style guide: Source Sans, HW colors, existing controls and SVG icons. Use the full canvas instead of a permanent left form column. Reuse `WidgetShell` where compatible. Provide keyboard selection, visible focus, labeled controls, 44 px touch targets, tap-to-move and reduced-motion alternatives. Do not require hover or dragging.
- Save versioned `localStorage` data after changes: web ID, title, timestamps, events, links, positions normalized to the canvas, and selection. Keep original example content separate. Handle storage failure visibly. Layout and camera changes must never rewrite dates or links.
- **Optional views:** Signals (glowing points), Archive (pinned photos), Metro (station routes) and Orbit (selected event at the center). Only show the header switcher when alternatives work. Reuse one web and selection across views; save layouts separately. Do not build five separate widgets.
- **Later:** area, group and duration tags and filters. Google sign-in, cloud save and read-only sharing require separate approval for the Firebase SDK and services. Offer one-time local import. Check serialized size before saving a web as one Firestore document at `users/{uid}/webs/{webId}`. Enforce owner-only access. Public copies at `shared/{shareId}` use random IDs, allow direct reads but not listing, and require an authenticated owner for creation, updates and deletion. Keep ownership immutable, omit author names by default, update published copies with edits and delete them on revocation. Start closed, test `firestore.rules`, configure and deploy rules separately from Hosting.

## Five development phases

1. **Visualization and initial input** — start empty. Create events and explained links, import local JSON, and load the WWI example on request. Render all three paths in Social with selection, highlighting, sources and the inspector. Protect one local draft between visits.
2. **Interactive exploration** — search, filter, Focus, Trace, Path, drag, pan, zoom, Reflow, Fit and Reset.
3. **Timeline and reasoning** — sort dates, handle unknowns and ties, and play or scrub through the events without inventing causal links.
4. **Full editing and persistence** — edit and delete, undo, duplicate, batch entry, reasoning warnings, editable example copies and multiple saved webs with layouts.
5. **Integration and delivery** — add Home and History entry points, check accessibility and mobile use, verify the assignment, then deploy and submit only after approval.

## Acceptance checks

1. Verify assignment wording, PR target and commit labels before submission. Proposed branch: `causal-web`; first commit only `PLAN.md` (`(Widget-1): Committed Plan`), before widget code.
2. On a fresh visit verify zero nodes and links. Create two dated events: confirm zero arrows until a typed, explained connection is added. Reload and resume; opening the example or rejecting a bad import must not damage the draft. Import a different web and check that counts, labels, layout and explanations reflect its data. Test date ordering, link validation, graph traversal, timeline visibility, local persistence and undo in Vitest as each phase lands.
3. Verify **Sarajevo → Focus** shows three events, then **+1 step** shows six. A path from Sarajevo to Britain enters takes seven links. Titanic sinks has no path to Britain enters. Britain enters shows one trigger and one long-term condition.
4. Check that editing a copy, moving a node and reloading preserve the draft without changing the original. Verify keyboard and phone use, reduced motion, legible labels, reset, search and undo. Test empty, disconnected, cyclic and 50-event webs.
5. From `app/`, run `npm test` and `npm run build`. Verify both entry points, direct reloads, and zero console errors. After approval, deploy to `learnhw-max-ye.web.app`, verify the live widget and open the assignment PR (`(Widget-2): Shipped Widget`, pending confirmation).
