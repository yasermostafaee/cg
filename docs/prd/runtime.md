# Runtime — backlog

Features for the playout controller (`apps/runtime`). The CasparCG control path
itself lives in `caspar.md`. See `README.md` for the format.

## [x] R-001 — Import a `.vcg` template (upload) ⟨priority: medium⟩ — merged (#216, `5a0329d`) + archived

<!-- change: openspec/changes/archive/2026-07-07-import-vcg-template/ -->

**What:** Let the operator upload a `.vcg` file to register it as an available
template in the Runtime.
**Why:** The sidebar still says "drop a `.vcg` into the watched folder" — an
Electron-era flow. Browsers have no watched folder, so there's no way to add a
template today.
**Acceptance:**

- WHEN the operator uploads a `.vcg` THEN it is verified (`@cg/vcg-format.verify`)
  and added to the template registry
- WHEN a registered template is selected THEN it can be loaded onto the stack
  with its field schema in the Inspector
- WHEN a `.vcg` fails verification THEN the operator sees a clear error and
  nothing is registered
  **Notes:** `@cg/vcg-format` is isomorphic; extend the template registry in
  `apps/runtime/src/platform/MockRuntime.ts` (and the real registry later). Replace
  the sidebar placeholder copy in `App.tsx`.

## [ ] R-002 — Settings panel UI ⟨priority: low⟩

**What:** A settings view exposing the operator toggles (telemetry mode to start).
**Why:** The `settings` bridge (get/set/onChanged) is wired but has no UI.
**Acceptance:**

- WHEN the operator opens Settings and changes telemetry mode THEN it persists
  (localStorage) and survives reload
  **Notes:** `bridge.settings.*` already implemented in the mock; pairs with P-002
  (routing) if Settings becomes its own route. Extended by [[R-010]] (server
  connection settings panel), which is where the settings view's real payload
  lives.

## [x] R-003 — stage Inspector edits locally; only the Update button applies them to air ⟨priority: medium⟩ — merged via `stage-inspector-edits`, archived

<!-- change: openspec/changes/archive/2026-07-08-stage-inspector-edits/ -->

> **CLOSED — live-validated.** Inspector edits stage in a per-item draft overlay
> and reach the bridge only on an explicit Update (stack row + Inspector header)
> as ONE atomic `stack.update`; nothing is sent on change/blur/Enter. Discard
> reverts, dirty state is shown per-field + as a row/inspector "● draft" chip,
> drafts are per-item and survive selection switches, and Take/Out/Remove never
> auto-apply drafts. The recorded remount hazard is removed (controlled fields,
> no `JSON.stringify(value)` key). Operator-validated live on **CasparCG 2.5.0**
> (`69e8ad5`, 2026-07-08): all 7 checklist points pass, no regressions.

**What:** Change the Inspector's commit model for a live item: field edits (text,
list items, …) stage locally and are sent via `stack.update` ONLY when the operator
clicks **Update**; blur/Enter merely stages the value.
**Why:** Today every blur/Enter commits immediately and reaches the on-air output
at once (observed in the 2026-07-07 live session, CasparCG 2.5.0 `69e8ad5`) — a
half-finished or accidental edit goes straight to air. On-air safety needs an
explicit apply step.
**Acceptance:**

- WHEN the operator edits a field of an on-air item and blurs/Enters THEN the value
  is staged locally (visibly pending) and NO `stack.update` is sent
- WHEN the operator clicks Update THEN all staged edits are applied in one
  `stack.update` and the pending indication clears
- WHEN the operator re-selects the item without applying THEN staged edits are
  either kept (still pending) or discarded explicitly — never silently half-applied
  **Notes:** Interacts with B-044's pending-update status machine (the sticky
  "updating" badge) — design them together, ship separately. This is a dedicated
  future change, NOT part of the B-040 list-editor fix (which deliberately keeps
  the current commit semantics).
  **Known hazard this design must remove or explicitly handle** (found in the
  B-040 adversarial review, 2026-07-07): the Inspector's blur-commit triggers a
  whole-editor REMOUNT via the value-signature `key`
  (`key={fieldId-JSON.stringify(value)}`, `Inspector.tsx`); on the synchronous
  mock path the remount detaches the mousedown'ed node so the FIRST click on the
  list editor's ↑/↓/×/Add buttons is silently swallowed, and on the live bridge
  the delayed state push re-seeds the editor and can DISCARD keystrokes typed
  into another item's row between commit and push. Staged edits (no commit on
  blur) removes the trigger — but the chosen design must state how upstream
  value changes reconcile with in-progress local edits without a destructive
  remount.

## [x] R-004 — every panel labels a template by the imported file name, never the raw id ⟨priority: medium⟩ — Library half merged via `runtime-library-display-name` (#306, archived); REOPENED and completed on `fix/runtime-ux-batch-2` — merged (#317) + archived: `openspec/changes/archive/2026-07-18-runtime-item-label-from-file/`

<!-- change: openspec/changes/archive/2026-07-14-runtime-library-display-name/ -->
<!-- change: openspec/changes/runtime-item-label-from-file/ -->

**Reopened (2026-07-14).** The first pass looked right in testing because the bundled
starters carry real labels, and was wrong on the packages operators actually import:

- Only ONE human name survives into a `.vcg` — the entry COMPOSITION's (the export
  projection overwrites the scene name with it; the project name never enters the package).
  For a real package that is frequently a Designer-internal label like "Comp 1", and since
  `ManifestSchema.name` permits a blank, the rule could fall all the way back to the UUID.
- The STACK row and the INSPECTOR were never in scope: both labelled a row
  `fields['title'] ?? item.itemId` — a field most templates lack — and printed the raw
  `templateId` beneath it.

The fix: the label is the **imported file name** (cleaned; case preserved for Persian/mixed
script), else the manifest name, else "Unnamed template" — on all three panels, and the raw
id is never rendered as text (tooltip only). `TemplateInfo` gains an optional
`sourceFileName`, captured from `File.name` at import.

**What:** Every operator-facing panel — the Library card, the stack row, the Inspector
header — labels a template by the **imported file name** (cleaned), else the manifest name,
else "Unnamed template". The raw `templateId` is never rendered as text; it stays reachable
as the row's tooltip.
**Why:** The Library rendered a UUID (observed in the 2026-07-07 live session), and the
first fix only half-solved it. The manifest name is the entry COMPOSITION's — often a
Designer-internal label, and permitted to be blank — while the stack row and the Inspector
were never in scope at all and still labelled a row `fields['title'] ?? item.itemId`, i.e.
`item-<uuid>`. The file name is the one string the operator chose and recognises.
**Acceptance:**

- WHEN a `.vcg` is imported THEN all three panels show its cleaned file name
  (`news-lower-third.vcg` → `news lower third`), not the manifest's internal comp name
- WHEN the file name is cleaned THEN the case is PRESERVED — these names are Persian, or
  mixed Persian/English, and there is no correct "capitalize" for an Arabic-script string
- WHEN a bundled starter (which has no source file) is shown THEN it keeps its manifest name
- WHEN a template has neither a file nor a usable name THEN it reads "Unnamed template" —
  never the id, never blank
- WHEN any panel renders a template THEN the raw `templateId` appears nowhere as text; it is
  reachable only as the row's tooltip
  **Notes:** `TemplateInfo` gains an optional, display-only `sourceFileName`, captured from
  `File.name` at import (`templateDelivery.ts`) and carried through both registries — no new
  channel, no new bridge op, and `templateId` remains the sole identity. The stack row joins
  `templateId` against the registry (`useTemplateIndex`) because `StackItemState` carries no
  label and must not.

## [x] R-005 — delete a template from the Library ⟨priority: medium⟩ — remove BUTTON + refuse-while-referenced merged (#306); the context-menu half merged (#346, `feat/runtime-context-menu`) once the Runtime gained a context-menu primitive (#326) + archived: `openspec/changes/archive/2026-07-18-runtime-library-remove-template/`

**What:** Let the operator remove a registered template — a per-row delete button
AND a context-menu entry.
**Why:** The Library only grows; a mis-imported or stale `.vcg` cannot be removed
(observed in the 2026-07-07 live session).
**Acceptance:**

- WHEN the operator deletes a template (button or context menu) THEN it disappears
  from the Library and from `templates.list`
- WHEN a template is deleted THEN the backend registry drops it too — incl. the
  bridge `TemplateRegistry` retained HTML and its served `/template/<id>` endpoint
- WHEN a stack item still references the template THEN deletion is REFUSED with a reason
  naming how many items use it — never silently broken stack rows
  **Notes:** Needs a new `templates.remove` channel in `@cg/shared-ipc`, removal
  semantics in `tools/caspar-bridge` (`template-registry.ts` + the HTTP serve list),
  the `MockRuntime` equivalent, and the `LibraryPanel` UI (button + context menu).

  **Recon corrections (2026-07-13), both load-bearing:**
  1. **Refuse-while-referenced is RESOLVED, not an open question.** The original
     "warns or is refused (decide in the change)" is settled: **refuse**. Deleting a
     referenced template does NOT take the graphic off air (CasparCG already fetched the
     self-contained HTML into CEF) and nothing appears to break — but the item's next
     `out()` → `take()` hits the `unknown-template` guard
     (`caspar-runtime.ts` `take()`, B-039 re-ADD) and the row can NEVER come back, while
     `setPosition`'s re-ADD stops silently. The predicate is **any** reference, not just
     on-air: an `idle`/`loaded` row is poisoned exactly as badly. Mirror R-010's
     on-air-block shape (`#onAirCount` → `{ ok, reason, message }`); the unblock path is
     the same (`stack.remove` / Remove-All).
  2. **The retained-payload resurrection path.** `WebSocketRuntime` keeps a page-lifetime
     `#retained` map of every `templates.import` payload and **re-delivers the whole set on
     every reconnect** (that is what heals a bridge restart). Pruning it on a confirmed
     removal is **required**, or the template resurrects on the next bridge blip. A
     **refused** removal must leave it intact.

  Un-serving needs **no** serve-side change: `TemplateHttpServer` holds no map, it reads
  through the injected `getHtml` per request, so dropping the registry entry 404s
  `GET /template/<id>` on its own.

## [x] R-006 — the Runtime never pretends to be on air: no silent mock, refuse offline, explicit test mode ⟨priority: high⟩ — merged (#312, `fix/offline-mock-safety`) + archived: `openspec/changes/archive/2026-07-18-runtime-offline-safety/`

**What:** Four parts, all required — this is a **broadcast-safety** item, not a
visibility nit:

1. **No silent fallback.** An unreachable bridge NEVER becomes the mock. The app
   lands in an explicit, loud DISCONNECTED state that keeps reconnecting.
2. **Refuse the on-air verbs while no server is reachable.** `take`/`update`/`out`
   are refused (`errorCode: 'disconnected'`) BEFORE any intent is applied, so no
   optimistic status can exist. Refuse, never defer — a queued command would be
   stranded (reconnect-reconciliation replays template HTML, not stack intents).
3. **Test mode is an EXPLICIT operator switch** with a loud, persistent indicator. _(Superseded in part
   2026-10-04 by `R-087`: the operator's switch into test mode is gone; the mode stays for the test harness.)_
   Never entered automatically, never mid-show.
4. **No fake ON AIR / no fake HEALTHY.** A simulation may simulate playout; it may
   not claim the broadcast-red ON AIR badge or a healthy link to hardware that is
   not there.

**Why:** Escalated from ⟨low⟩ after it was hit as a **safety failure** (2026-07-13):
the operator pressed PLAY, the row went solid-red **ON AIR**, both servers read
**HEALTHY** — and nothing was on air. The bridge had not been reachable at boot, so
`createRuntimeBridge` silently pinned the session to `MockRuntime`, which _simulates a
successful playout_ (`take()` → `playing` → `on-air`, `accepted: true`) and seeds both
servers `healthy`. The only tell was one amber pill sitting beside a green
"PRIMARY A HEALTHY" that contradicted it — and the reassuring claim won. Meanwhile
nothing anywhere refused a command because the server was absent (a repo-wide grep for a
`disconnected`/`offline` refusal reason returned zero hits), even though the orphan sweep
had gated on exactly that predicate all along.

This is the same incident the original R-006 recorded ("commands _never reached
CasparCG_") — it was simply scoped to visibility and left at ⟨low⟩.
**Acceptance:**

- WHEN the bridge probe fails at boot THEN the app stays on the live backend in a loud
  DISCONNECTED state — it does NOT construct the mock, does NOT report any server healthy,
  and shows no item as on air
- WHEN the operator issues take/update/out while no declared server is reachable THEN the
  bridge refuses with a clear reason, no intent is recorded, the item's status is unchanged,
  and the command is NOT queued for later
- WHEN a mirror pair's PRIMARY is down but a BACKUP is healthy THEN the verbs still work
  (the command reaches a real, rendering server — refusing would deny air that exists; see
  [B-056](bugs-runtime.md))
- WHEN the operator enters test mode THEN it is a deliberate act, a persistent full-width
  TEST MODE banner states nothing is on air, and no CasparCG server is reported healthy
- WHEN an item is "played" in test mode THEN its badge reads SIM, visually distinct from the
  broadcast-red ON AIR badge a real on-air item carries
  **Notes:** The mock stays a valuable test tool — it keeps its state machine, so the on-air
  gates (R-010's block, R-011's position lock, the B-044 badge settle) remain exercisable
  offline. What it loses is the ability to make a claim the operator would trust: real air.
  Related: [B-079](bugs-runtime.md) — the second, independent path to a false ON AIR (a
  failed take outranked by stale OSC), fixed alongside.

## [x] R-007 — Runtime control styling + interaction feedback ⟨priority: medium⟩ — merged via `polish-runtime-controls`, archived

<!-- change: openspec/changes/archive/2026-07-08-polish-runtime-controls/ -->

> **CLOSED — operator-validated.** A real design-system layer for the Runtime: a
> `controls.css` class stylesheet driven by `--r-*` custom properties mirrored
> from `theme.ts` (no new dependency), the `Button`/`AsyncButton`/`StatusBadge`/
> `DraftChip` primitives, and the `.cg-field` class applied directly to the
> existing controlled inputs. Every control now shows hover / active-pressed /
> focus-visible / disabled; bridge-round-trip buttons show press → busy (spinner
> after ~150ms, held ≥300ms) → success / inline error, decoupled from the B-044
> badge; every badge state (incl. UNCONFIRMED) + the R-003 dirty-dot / `● draft`
> have a coherent visual; `prefers-reduced-motion` honored; **TAKE renamed to
> PLAY** (label + aria only). Styling-only — no behavior/verb/lifecycle/escaping/
> schema/bridge change; R-003 input wiring untouched. A jsdom-StrictMode
> `dom.test` + per-surface dispatch e2e guard against severed clicks (a real bug
> caught + fixed during the slice). Operator-validated live on **CasparCG 2.5.0**
> (`69e8ad5`, 2026-07-08): all surfaces read well, controls fire on first click,
> inputs type smoothly (multi-digit numbers, staged edits, textarea newlines), no
> state visual regressed. Follow-up: R-008 (field sizing/density pass).

**What:** Give the Runtime a real design-system layer: professional, legible
controls with unmistakable interaction feedback (hover / active-pressed /
focus-visible / disabled), an async-feedback contract for every button whose
action is a bridge round-trip (instant press → busy-while-in-flight → success →
inline error on rejection), and a coherent visual language for every status /
badge / chip state. Includes the **TAKE → PLAY** button label rename (label +
aria text only — IPC channels and API names stay as-is) and styling the R-003
dirty-dot / "● draft" chip / Discard control and the B-044 UNCONFIRMED badge.
**Why:** Styling today is per-component inline `const styles` objects. Inline
styles cannot express `:hover` / `:active` / `:focus-visible`, so controls feel
dead — no press feedback, no hover, no focus rings — and there is no busy or
success signal when a command round-trips to the bridge (observed across the
2026-07-07/08 live sessions). The operator can't tell a click registered, can't
tell a command is in flight, and a rejection is easy to miss.
**Acceptance:**

- WHEN the operator hovers / presses / tab-focuses any control THEN it shows a
  distinct hover, pressed, and visible focus-visible state (no layout shift
  between states)
- WHEN a bridge-round-trip button is clicked THEN it shows instant pressed
  feedback, becomes busy (disabled + `aria-busy`, double-fire guarded) while ITS
  OWN request is in flight — a spinner-or-equivalent appearing only if the
  request exceeds ~150ms and held ≥300ms once shown — a brief success affordance
  on resolve, and a visible error near the control on rejection (never
  console-only)
- WHEN a request's WS ack clears the button's busy state THEN the stack badge may
  still be settling (B-044) — the two are decoupled and read as distinct
- WHEN every stack badge state renders (ON AIR / READY / IDLE / UPDATING /
  UNCONFIRMED / ERROR / EXIT / TAKING) plus the R-003 dirty-dot and "● draft"
  chip THEN each has a coherent, legible visual with adequate dark-theme contrast
- WHEN `prefers-reduced-motion` is set THEN spinners / transitions are replaced
  by a static busy affordance
- WHEN the change ships THEN the "TAKE" button reads "PLAY" (label + aria); no
  behavior changes (R-003 semantics, the B-044 lifecycle, verbs, escaping all
  stay exactly as-is), and the existing Playwright specs stay green (the PLAY
  selector update is the one deliberate change)
  **Notes:** Introduces a styling MECHANISM (a global stylesheet with classes +
  CSS custom properties fed from `theme.ts`, or shared styled primitives — no new
  UI framework / styling dependency) and shared primitives (Button variants,
  TextInput, TextArea, NumberField preserving R-003's in-progress-text behavior,
  StatusBadge, DraftChip). Give PLAY / UPDATE / OUT / REMOVE a deliberate visual
  hierarchy (an on-air action must not look like a neutral sibling of Remove).
  Keeps the dark broadcast-console look and the sacred air-state colors.
  Cross-refs: R-003 (dirty/Discard affordances), B-044 (UNCONFIRMED badge).

## [~] R-008 — Runtime field sizing and compact Inspector ⟨priority: medium⟩ — `openspec/changes/compact-runtime-inspector/`

**What:** Revisit the dimensions of the Runtime's input controls — text fields,
the number field, and the ticker item textareas — plus their min-heights and the
overall Inspector/Library density, now that the shared control primitives are in
place (R-007).

**Approved Inspector design:** Give every available top-level section its own disclosure and
provide one header button to collapse all or expand all. Keep the row name, template and current
status visible. A collapsed Position shows the effective anchor and offsets
and still marks unapplied changes. Align the labels and values of simple Fields in compact rows.
Keep space for text areas, item editors and grouped fields. The footer stays at the bottom.
Each section ends with one divider. Expanded fields are indented from their heading on the logical start side.
Timing precedes Position. The independent Effects section puts Preset effect and Input effect
together. Use the approved blue-gray fill and outline for the Position and effect controls.
Preset buttons leave room for their title and a second Programme or Preview
status line.

**Why:** After the R-007 design-system rollout the controls read well
stylistically, but the operator finds the inputs still too small / cramped
(final-pass feedback, 2026-07-08). This is a focused sizing-and-spacing
follow-up, not a restyle.
**Acceptance:**

- WHEN the operator edits text / number / ticker-item fields THEN the fields are
  comfortably sized (readable height + padding) without wasting vertical space
- WHEN the sizing changes land THEN they build on R-007's `.cg-field` /
  `--r-space-*` tokens (adjust the shared tokens/class, not per-component inline
  styles) and no interaction state or R-003 input behavior regresses
- WHEN the operator collapses a section or uses Collapse all sections THEN the current row and
  its state remain visible, and staged edits stay available through Update or Discard.
- WHEN the operator selects another layer or changes the Inspector layout THEN the disclosures
  keep their expansion state for the session, and their values follow the selected layer.
- WHEN the operator edits complex Fields THEN their editors and grouped content remain available
  in the compact form, including on narrow panels.
- WHEN the operator scrolls the Inspector THEN only its body moves and its scrollbar ends at the footer.
  **Notes:** Builds directly on R-007 (`.cg-field`, the `--r-*` spacing/type
  scale). Symptom-level for now; measure comfortable field metrics during the
  change.

## [x] R-009 — surface layer occupancy outside the stack with an explicit per-layer Clear control ⟨priority: medium⟩ — merged via `surface-orphan-layers`, archived

<!-- change: openspec/changes/archive/2026-07-10-surface-orphan-layers/ -->

**Occupancy wording follow-up** — `openspec/changes/clarify-orphan-layer-occupancy/`.
An HTML warning names the channel-layer and says it has an HTML producer outside the operator's
stack. OSC reports producer kind and location. Output visibility and producer origin are unknown.
The warning asks the operator to check Program before clearing. Clear confirmations name the
affected layers and describe removal of their producers.

> **CLOSED — implemented + mock/integration-validated 2026-07-11.** Built as
> the operator-decided PERIODIC OCCUPANCY SWEEP, with the instrument
> corrected by a read-only live capture on the actual build (CasparCG 2.5.0
> `69e8ad5`): AMCP `INFO <channel>` returns NO per-layer data on the 2.3+
> lineage, so the sweep samples a passive **`OscOccupancyTap`** instead —
> one line in the OSC transport AFTER parsing, BEFORE the interest drop, so
> it sees every layer WITHOUT widening interest; the B-044 firehose
> protections are byte-for-byte untouched (asserted by a dedicated
> independence test). Sweep: 5 s cadence, current-primary only (dynamic —
> follows failover/setConfig), skips unless healthy (warnings FREEZE while
> disconnected), 2-consecutive-sweeps surface / 1-sweep resolve,
> change-only publishes, zero added AMCP traffic. Channels `layers.orphans`
> / `layers.orphans-changed` / `layers.clear`; Clear refuses owned layers,
> sends an urgent `CLEAR <ch>-<layer>`, marks adoption on primary success,
> resolves only on the next sweep's observed empty; NEVER auto-clears.
> Amber `OrphanLayersBanner` above the stack, idle-quiet, confirm-gated
> per-row CLEAR. **The sketch below is superseded where it names signals:**
> the diagnosis proved `unexpected-onair` structurally cannot see
> never-loaded layers (interest drops them upstream of the Reconciler), so
> it, `observe`/`collision`, `beginResync`, and `HeartbeatService` all STAY
> DEAD — C-010 unchanged. **Live smoke (optional, non-gating): partially
> run on 2.5.0 `69e8ad5`** — the foreign `PLAY 1-99 RED` + cleanup
> `CLEAR 1-99` halves verified live over AMCP; the orphan-surfacing half was
> environment-blocked (the operator's RUNNING pre-R-009 bridge held UDP
> 6250, the OSC ingest) — to complete it: stop the old bridge, run the new
> build, leave a graphic via a second AMCP client, watch the banner name it
> within ~10 s, Clear, confirm idle-quiet. Mock/integration validation
> stands regardless (the mock's OSC emitter reports per-layer producers
> truthfully; the foreign-session scenario is integration-tested).

**What:** Make server-side layer occupancy the bridge does NOT own visible to
the operator, with an explicit, per-layer **Clear** affordance. Wire the
already-emitted-but-unheard signals — `Reconciler`'s `unexpected-onair` and
`LayerManager.observe`/`collision` (both currently have no production caller;
see C-010) — over a new `@cg/shared-ipc` publish channel into a Runtime warning
surface that names the occupied layer, where the operator can
Clear that layer deliberately.

**Why:** `reconnect-reconciliation` (B-048) deliberately ships **no blind
startup CLEAR** — an orphan from a dead bridge session stays on air until a
Load happens to target its layer (on-air safety: a cold bridge cannot tell junk
from a graphic ridden through a controller restart). The flip side, confirmed
in the 2026-07-10 live session: an orphan on a layer no Load targets stays up
INDEFINITELY with zero operator visibility or control. The decision belongs to
the operator, not to a heuristic.

**Acceptance (sketch — refine when scheduled):**

- WHEN OSC reports a non-empty producer on a layer the bridge does not own
  THEN the Runtime surfaces a visible occupancy warning naming the
  channel-layer (never silently, never auto-clearing)
- WHEN the operator invokes Clear on a surfaced layer THEN the bridge sends
  `CLEAR <ch>-<layer>` and the warning resolves on the observed empty
  transition
- WHEN no untracked producer is observed in the applicable layer range THEN no warning surface is shown (no idle
  noise)
  **Notes:** interest-gating today drops OSC for never-loaded layers — the
  design must widen interest (or add a periodic occupancy sweep) WITHOUT
  regressing the B-044-era firehose protections. Builds on C-010's dead wiring;
  C-011's persisted occupancy would upgrade "unknown layer" to "layer X held
  template Y last session — resume or clear?". Cross-refs: [[B-048]] (the
  designed stay-on-air behavior this makes controllable), [[B-053]] (fixing the
  producer⇒on-air mapping helps this warning's precision).

## [x] R-010 — server connection settings panel: configure primary (+ optional backup) CasparCG from the Runtime UI ⟨priority: medium⟩ — merged via `runtime-server-settings`, archived

<!-- change: openspec/changes/archive/2026-07-10-runtime-server-settings/ -->

> **CLOSED — implemented + mock/integration-validated 2026-07-11.** No live
> remote smoke was run (no second machine in the session); the optional
> checklist is recorded in the change's `design.md` and the change is fully
> validated against `amcp-mock` regardless. What shipped:
> `connections.set-config` applies a new `ConnectionConfig` to the RUNNING
> bridge (sessions/adapter/template-serve rebuilt, land-on-new-config failure
> semantics, an unreachable host is honest-not-fatal), REFUSED while anything
> is on air or unsettled (playing/on-air/updating/exiting/unconfirmed or
> pending — bridge-authoritative, mirrored in the panel); **Remove-All**
> (`stack.remove-all`, confirm-gated REMOVE ALL in the stack header) OUTs +
> REMOVEs every item as the sanctioned unblocking path — folded into this
> entry rather than a separate PRD line (it shipped as this change's
> companion; the OpenSpec requirement carries its scenarios);
> `ServerSettingsPanel` (StatusBar SERVERS button) edits primary + optional
> backup + strategy + auto-failover with the LAN-exposure warning; the config
> persists bridge-side (`~/.cg-runtime/bridge-connection.json`, CLI flags >
> file > default). **Bonus gap closed:** OSC ingest was hardcoded to bind
> loopback — a remote CasparCG would render but never confirm; the bind now
> derives per server locality like the serve path. **SECURITY invariant
> asserted by test:** the control WebSocket stays loopback-bound regardless
> of server config; only the data plane (template HTTP, OSC ingest) goes
> routable for a declared remote server.

> Filed 2026-07-11 from the B-046 fix (`harden-redundancy-single-and-two-server`).
> Extends the thin R-002 "Settings panel UI" (telemetry toggle) with the
> connection page it was always going to need. Symptom/feature-level — do not
> start without scheduling.

**What:** A Runtime settings view for the CasparCG connection: edit the
primary server's host / AMCP port / OSC port, optionally ADD or REMOVE a
backup server (the B-046 declared shape — `servers: { A, B? }`, no mode
enum), and push the resulting `ConnectionConfig` to the bridge at runtime.
This includes pointing the bridge at a REMOTE CasparCG on another machine,
not just `127.0.0.1`.

**Why:** Today the connection is fixed at bridge boot: the config shape,
validation, and remote-host plumbing all exist, but the only way to change
servers is restarting the bridge with CLI flags — invisible to the operator.
The B-046 change made the config shape UI-ready (primary + optional backup);
this item is the UI plus a runtime path to apply it.

**Infrastructure that already exists (this item is UI + one channel):**

- `ConnectionConfig` in `@cg/shared-ipc` (Zod-validated; `servers.B`
  optional since B-046) and the read-only `connections.config` channel.
- The bridge CLI already builds arbitrary hosts/ports: `--caspar-host` /
  `--amcp-port` / `--osc-port` and (B-046) `--backup-host` /
  `--backup-amcp-port` / `--backup-osc-port`.
- `deriveServeOptions` (`tools/caspar-bridge/src/template-http-server.ts`)
  already derives the routable template-serve host when CasparCG is remote —
  the serve path is solved; the panel only changes where the config comes
  from.
  🔴 **That last clause was FALSE for a BACKUP and stayed false for months** —
  the derivation read `servers.A.host` alone, so a remote backup behind a
  loopback primary was served an address it could not fetch and showed live
  sources with no graphic. Corrected 2026-08-23; see [[B-162]]. Left in place
  rather than rewritten, because "the serve path is solved" is exactly the
  belief that let the gap survive, and a reader arriving here should meet it
  together with its correction.

**Missing:** the settings UI itself and a `connections.configure`-style
channel that applies a new `ConnectionConfig` to a RUNNING bridge
(tear down / rebuild the declared sessions safely — never mid-Take).

**Acceptance (sketch — refine when scheduled):**

- WHEN the operator edits the primary host/ports and applies THEN the bridge
  reconnects to the new server and `connections.health` reflects it, without
  a bridge process restart
- WHEN the operator adds a backup THEN a B session appears (health shows it;
  failover enabled); WHEN they remove it THEN the runtime returns to declared
  single-server (no phantom churn — the B-046 guarantees hold)
- WHEN the primary host is a remote machine THEN templates still render
  (the serve path derives a routable host as it does for `--caspar-host`)
- WHEN a config is invalid or unreachable THEN the operator gets a visible
  error and the previous connection keeps running (never silently dropped)
  **Notes:** cross-refs [[B-046]] (the config shape + single-server semantics
  this panel edits), R-002 (this page lives in / supersedes that settings
  view), R-006 (boot-time backend choice surface — adjacent but distinct).
  Apply-while-on-air policy needs design care (likely: defer apply or require
  confirmation while anything is ON AIR).

---

## [x] R-011 — operator-chosen on-air POSITION for a loaded graphic ("author small, place anywhere" — the runtime half) ⟨priority: medium⟩ — merged via `runtime-onair-positioning`, archived; **live-confirmed on CasparCG 2.3.2 / `4de6d18f`** (2026-07-13)

<!-- change: openspec/changes/archive/2026-07-12-runtime-onair-positioning/ -->

> **Implemented + mock/integration/e2e-validated 2026-07-12** as **Option A
> (runtime offset)** — a `MIXER` path was REJECTED (hard requirement: no new
> hardware-gated AMCP verb; the corner math lives where the footprint is
> known; MIXER resamples the rendered raster). What shipped: an optional
> scene-level `defaultPosition: Position` (9-point anchor + output-space
> pixel offset, `@cg/shared-schema`, backward-compatible);
> `applyOutputPosition` in `@cg/template-runtime` called ONLY from the
> exported single-file boot (the one page CasparCG loads — bridge-served AND
> file-drop) — effective = URL-query override
> (`?pos=<anchor>&dx=<x>&dy=<y>`) ?? `scene.defaultPosition` ?? CENTERED
> (never 0,0), placed by sizing the page to the 1920×1080 reference frame +
> translating the scene-sized `.cg-stage` (the Designer preview never calls
> it — regression-guarded untouched); `stack.set-position` + a per-item
> Inspector picker (3×3 anchor grid + dx/dy) seeded from the manifest
> default recorded at import, LOCKED while on air (bridge-authoritative
> refusal, mirrored in the UI); the bridge stores per-item overrides
> (`#positions`), re-serves a loaded-not-taken item invisibly, appends the
> query onto the RESOLVED served URL in `#sendAdd` ONLY (the B-064
> serve-down/bare-id contract byte-for-byte; take's B-039 re-ADD inherits
> it), keeps overrides across `setConfig`, and drops them at remove.
> Residuals (change `design.md` §8): non-1080 channels are future work
> (offsets author against 1920×1080); no on-air repositioning by design;
> overrides are process-memory. The later in-place update for compatible resident pages is tracked in [[R-117]].
>
> **Live smoke — PASSED on CasparCG 2.3.2 (build `4de6d18f`), 2026-07-13**: on a
> real 1920×1080 CasparCG channel, a small-comp template renders **CENTERED** with
> no override (the "never 0,0" default holds on hardware) and at the **chosen
> anchor + offset** when an override is applied before take; the Designer preview
> shows the comp unchanged at its own resolution (the preview never calls
> `applyOutputPosition`, as designed). Both halves of the effective-position chain
> are confirmed live. The read-back half was a separate defect — see [[B-072]],
> also live-confirmed on this build.

**What:** A manifest default position, an operator per-item position picker

- override, and RUNTIME-SIDE application of the position (no CasparCG MIXER
  — positioning stays out of AMCP).

**Why:** A small-canvas template (e.g. a 300×300 comp) renders at output
(0,0): the served page's stage sits at the top-left of the 1920×1080 CEF
frame and the bridge applies no positioning. "Author small, place anywhere"
needs the runtime half: place the authored footprint at an operator-chosen
anchor+offset on the output.

**Acceptance:**

- WHEN a small-comp template with no default and no override is loaded THEN
  it renders CENTERED on the output (never 0,0)
- WHEN the scene carries `defaultPosition` THEN the output honors it and
  the picker seeds from it
- WHEN the operator applies an anchor+offset override THEN the served URL
  carries it as a query and the output renders there (load AND retake)
- WHEN the item is on air THEN `stack.set-position` is refused and the
  picker is locked; editable while loaded-not-taken and idle
- WHEN the Designer previews the same scene THEN no positioning applies

**Notes:** cross-ref **D-119** (the Designer half: auto-populates
`defaultPosition` from the nested-instance position and switches to
small-comp export — depends on this change's schema field + runtime
application). The reference output frame is 1920×1080; non-1080 channels
are a documented follow-up.

## [x] R-012 — Clear-All: take every on-air item off air, and keep it on the stack ⟨priority: medium⟩ — merged (#317, `fix/runtime-ux-batch-2`) + archived: `openspec/changes/archive/2026-07-18-runtime-stack-clear-all/`

<!-- change: openspec/changes/runtime-stack-clear-all/ -->

**What:** A **Clear-All** control beside Remove-All in the stack header. It sends the
per-item CLEAR to every ON-AIR item and leaves every row on the stack, idle and
re-takeable.
**Why:** The stack's only bulk escape hatch is Remove-All, which is the wrong shape for what
operators need in a hurry. "Get it off the screen" is not "throw it away": Remove-All OUTs
**and** REMOVEs, so recovering from it means re-importing the templates and re-typing every
staged field. The one control available for "everything off, now" therefore charges a
rebuild for a moment of panic. And there is no bulk way to do the safe half — clearing five
on-air graphics means pressing Clear on five rows, one at a time, while they are on air.
**Acceptance:**

- WHEN the operator confirms Clear-All THEN every on-air item receives a
  `CLEAR <channel>-<layer>` and every item REMAINS on the stack (the cleared ones settle to
  idle; a merely-loaded item is untouched)
- WHEN a cleared item is taken again THEN the bridge re-ADDs it onto its still-reserved slot
  and it renders
- WHEN no item is on air THEN Clear-All is not offered (Remove-All still is)
- WHEN the confirmation is shown THEN it counts only the ON-AIR items, and says they stay on
  the stack
- **(broadcast safety)** WHEN Clear-All runs THEN every command sent is a per-layer
  `CLEAR <channel>-<layer>` for an item's OWN slot — NEVER a channel-level `CLEAR <channel>`,
  which would wipe the whole channel including the program/background feed this app does not
  manage. A producer on a layer we never allocated stays on air, untouched; an item holding
  no slot gets no CLEAR; an empty stack sends no command at all
  **Notes:** NO new AMCP verb — `clearAll()` reuses the same per-item `out()` (`CLEAR`) the
  row's Clear button sends. One shared `isOnAir` predicate (not `idle`, not `loaded`) backs
  the row's Clear gating, the header's count, and the bridge, so Clear-All means exactly
  "press Clear on every row where Clear is enabled". Implemented on both backends so the
  B-074 parity + route-coverage guards stay green.

## [x] R-013 — right-click a stack row for its actions ⟨priority: medium⟩ — merged (#346, `feat/runtime-context-menu`) + archived: `openspec/changes/archive/2026-07-18-runtime-stack-row-context-menu/`

<!-- change: openspec/changes/runtime-stack-row-context-menu/ -->

**What:** Right-click on a stack row opens a menu of that row's own actions — PLAY, UPDATE,
CLEAR, REMOVE — mirroring the row's buttons exactly. Completes the context-menu half of the
in-app-menu work whose modal half merged as #325 and whose primitive (`ui/ContextMenu`,
`useContextMenu`, app-wide native-menu suppression) merged as #326 but was wired to nothing.
The Library's half of the same work is [[R-005]] task 5.2.
**Why:** The primitive shipped unwired, so right-click across the whole operator surface does
nothing at all: the native menu is suppressed and nothing replaces it. On a playout console
the row actions are the things an operator reaches for under time pressure, and the buttons
are small targets in a dense row.
**Acceptance:**

- WHEN the operator right-clicks a stack row THEN a menu opens with that row's four actions
- WHEN a row's button is disabled THEN the matching menu item is disabled too — the same
  gate, including the R-006 link-down refusal on PLAY/UPDATE/CLEAR and [[B-085]]'s on REMOVE
- WHEN a menu item is chosen THEN it runs the SAME handler the button runs — never a second
  command path
- WHEN a menu action is refused THEN the reason reaches the operator through the command
  TOAST, worded exactly as the button's refusal
- WHEN the menu is open THEN outside-click, Escape, scroll and running an action all dismiss
  it, and it never opens off-screen
- WHEN the operator right-clicks a text field THEN the browser's own menu still appears, so
  cut/copy/paste and the BiDi services stay available for Persian copy

**Notes:** No new command path, no new gate, no new state — the menu is an ALTERNATE ENTRY
POINT. The row declares its four actions ONCE (`ui/rowAction.ts`) and renders them twice, as
buttons and as menu items, so "the menu mirrors the buttons" is structural rather than two
code paths that have to keep agreeing. FROZEN: on-air refusal (R-006), the linkDown gates
themselves, [[B-085]]'s browser-local library, [[B-086]]/[[B-087]]'s `unverified` badge, and
[[B-092]]'s stack restore are all untouched.

## [ ] R-014 — Persian / localised numerals: numbers DISPLAY in Persian digits ⟨priority: medium⟩

**What:** Numeric display is localised: numbers shown in the operator UI are DISPLAYED in
Persian digits. The UI already carries Persian text throughout — the displayed numerals are the
missing half. (The INPUT half — accepting Persian-typed digits — is owned by [[R-020]].)
**Why:** Mixed Latin digits inside Persian text read as a seam in what is otherwise a
Persian-first product.
**Acceptance:**

- WHEN a number is displayed in the operator UI THEN it renders in Persian digits (scope: see the
  open questions — recorded, not decided)
- WHEN a numeric value reaches a machine consumer (AMCP on the wire, stored data, exported files)
  THEN it is normalised to ASCII digits — localisation is presentation-layer and never leaks into
  a protocol or format

**Notes:** OPEN QUESTIONS recorded rather than decided: (a) which fields — ALL numeric fields, or
only operator-facing ones? (b) the normalisation boundary — AMCP presumably still needs ASCII
digits on the wire, so this is a presentation-layer concern with a conversion edge that has to be
placed precisely; (c) is the numeral locale a setting, or fixed to Persian? — The INPUT half is
precisely filed AND implemented as [[R-020]] (accept ۰–۹/٠–٩, normalize on input, canonical
storage/wire); THIS item keeps the DISPLAY half and the open questions.

## [x] R-015 — protect VIDEO layers: a graphics operator can never clear one, and a video layer reads as NORMAL ⟨priority: high⟩ — merged (#365) + archived: `openspec/changes/archive/2026-07-19-runtime-protect-video-layers/`

**What (the owner's settled rule):** a graphics operator must never be able to clear a VIDEO
layer. Sharper than the originally-filed "not-ours", and it dissolves the [[R-009]] tension
without guessing, because the discriminator is OBSERVABLE rather than inferred: OSC reports the
producer KIND per layer, and this system only ever places `html` producers. So a non-`html`
producer (`ffmpeg`, and any unrecognised kind — "not html" fails safe, video kinds are never
enumerated) is PROVABLY not ours → clearing it is impossible: no confirm, no heavier gate — the
affordance does not exist, and the bridge refuses `layers.clear` besides (a UI-only gate is not a
prohibition). An orphaned `html` producer is plausibly our own graphic riding through a dead
bridge session — exactly [[R-009]]'s case — so its confirm-gated Clear SURVIVES unchanged.
**Why:** Observed symptom: adding a video on layer 1 warned that the operator could clear
layer 1. Protection was a warning; a warning still leaves one click between the operator and
taking a program feed off air.
**Acceptance:**

- WHEN a layer's fresh observation reports a non-`html` producer (a video, regardless of layer
  number) THEN no Clear affordance exists for it anywhere, and `layers.clear` refuses it
  (`reason: 'foreign'`) from ANY caller with nothing sent to the wire
- WHEN a layer has NO fresh observation (blind tap, aged-out entry) THEN `layers.clear` refuses
  it too — silence is evidence of nothing and cannot license a CLEAR
- WHEN an orphaned layer's fresh observation reports `html` THEN its [[R-009]] confirm-gated
  Clear works unchanged
- WHEN a video layer is shown THEN it reads as a NORMAL state in a neutral tone (never amber,
  never the on-air red): the operator sees the layer is occupied and by what kind, and the clear
  action is simply absent

**Notes:** PRESENTATION REQUIREMENT from the owner: an occupied video layer is a normal fact of
the console — there is essentially always one in play, so warning amber would permanently imply
something is wrong when nothing is. — KNOWN LIMITS recorded in the change's `design.md`: the
blind-tap install fails DARK (prohibition holds, occupancy display cannot — [[B-094]]'s NO OSC
indicator explains why), and [[B-092]]'s restart misadoption (a foreign producer landing on a
retained-intent layer while the bridge was dead is adopted as ours; the honest refusal needs a
second `unverifiable` cause — structural, recorded not fixed). — The allocation-path hole (an
ordinary Add can adopt-CLEAR an in-range foreign producer) is filed separately as [[C-014]].

## [ ] R-016 — reorder stack items, preferably by dragging ⟨priority: medium⟩

**What:** The operator can reorder the rows of the stack — preferably by dragging a row to a new
position — and the new order is a real, persistent order.
**Why:** The stack's order is the operator's running order; today items sit wherever they were
added, and the operator cannot arrange them to match the rundown.
**Acceptance:**

- WHEN the operator drags a stack row to a new position THEN the list immediately reflects the
  new order
- WHEN the stack is re-rendered, the page reloads, or the bridge reconnects THEN the chosen order
  survives — it is a real ordering, not a render artifact

**Notes:** CONSTRAINT recorded: today's ordering is render-only (`[...items].reverse()` in
`StackPanel`) — no persistent reorder operation exists, so this introduces a real ordering
concept that has to LIVE somewhere. Consider alongside where stack state now lives after
[[B-092]] (browser-retained intent + occupancy-aware reconcile-on-connect).

## [ ] R-017 — an ON-AIR item cannot be REMOVEd — take it off air first (STOP or CLEAR) ⟨priority: high⟩

**What:** REMOVE is refused while a stack item is on air; the operator takes it off air first via
[[C-012]]'s STOP (graceful outro, producer stays resident) or CLEAR, and only then removes the
row. Same rule in bulk: Remove-All is DISABLED while anything is on air. Affordances stay visible
and disabled with a title naming the remedy; the bridge refuses independently.
**Why:** REMOVE is the only row verb with no opinion about on-air state. PLAY and UPDATE gate on
the narrow local `onAir` (`'on-air' || 'playing'`, `StackRow.tsx:97`); STOP and CLEAR gate on the
shared `isOnAir`; REMOVE gates on `linkDown` ALONE ([[B-085]], `StackRow.tsx:197` —
`disabled: linkDown,`). On a live graphic it is therefore enabled, unconfirmed, and does two
irreversible things at once: destroys the producer and drops the row with its staged fields. Same
shape [[R-015]] closed for video layers, minus even the warning. The remedy only became KIND this
week — before [[C-012]] there was no non-destructive way off air, so "clear it first" meant
"destroy it first".
**Acceptance:**

- WHEN an item is on air THEN its REMOVE affordance is disabled as a button AND as a menu item,
  with a title naming the remedy
- WHEN `stack.remove` is invoked for an on-air item by ANY caller THEN the bridge refuses with a
  legible reason and NOTHING reaches the wire — a UI-only gate is not a prohibition
- WHEN any item is on air THEN Remove-All is DISABLED (visible, titled) and `stack.remove-all` is
  refused bridge-side with nothing on the wire
- WHEN one item is on air and four are idle THEN those four are still individually removable —
  only the BULK action is withheld
- WHEN a refusal happens THEN it reaches the operator through the command toast, worded the same
  however it was issued
- WHEN the item has been STOPped (resting at `loaded`, producer resident) THEN REMOVE is available
  again and still CLEARs before dropping the row, exactly as today
- WHEN nothing is on air THEN Remove-All behaves exactly as today, confirm and all
- WHEN an item is not on air THEN nothing changes — the ordinary path is untouched

**Notes — OWNER'S DIRECTION (decided, not open):**

- **ONE PREDICATE.** Read the EXISTING shared `isOnAir`
  (`renderer/features/stack/onAir.ts:18-20` — `status !== 'idle' && status !== 'loaded'`) — never
  a second definition of "on air"; a parallel definition is how [[B-086]]/[[B-087]]'s honesty work
  gets quietly undermined. **The consequence, stated from the recon rather than assumed:**
  `unverified` sits INSIDE that predicate (it is a two-item denylist, so `unverified` falls
  through), so an unverified item is NOT directly removable. That is the opposite of the
  "merciful" branch the direction anticipated, so the escape route is what carries the mercy, and
  it exists: STOP and CLEAR gate on the same predicate and are therefore ENABLED on exactly those
  rows, and a CLEAR settles the item to `idle`, where REMOVE returns. Note also that on a
  genuinely dead link nothing is newly stranded — [[B-085]]'s `linkDown` gate already disables
  REMOVE there. The case where this rule newly bites is [[B-093]]'s OSC-blind `unverified` (AMCP
  alive, OSC dead), where the link is UP: two clicks instead of one, never a dead end. Changing
  `isOnAir` itself is a different decision, out of scope.
- **ONE AUTHORITY for both scopes** — with a conflict the implementation must resolve first.
  [[R-010]]'s `#onAirCount` (`caspar-runtime.ts:1511-1523`) counts
  `pending || playing | on-air | updating | exiting | unconfirmed`, which is **not the same set**
  as the renderer's `isOnAir`: it EXCLUDES `unverified`, `error` and `disconnected`, which
  `isOnAir` includes. Mirroring `#onAirCount` bridge-side while gating the UI on `isOnAir` would
  therefore produce exactly the two-mechanisms-that-must-agree failure this note exists to
  prevent — the UI would disable REMOVE on an `unverified` row that the bridge would happily
  accept. Pick ONE set and use it on both sides, and say which in the change's design. Do not
  invent a third vocabulary: the refusal shape stays [[R-010]]'s
  `{ ok: false, reason, message }`.
- **ONE DECLARATION:** the per-row gate goes in the row's single `RowAction[]` declaration
  ([[R-013]]; `StackRow.tsx:133`, rendered as buttons at `:246` and projected through
  `toMenuItems(actions)` at `:261`), so button and menu item inherit it structurally rather than
  by two code paths agreeing.
- **DISABLED, NOT ABSENT** — deliberately unlike Clear-All, which is genuinely not rendered when
  nothing is on air (`StackPanel.tsx:128`). Recorded so nobody later "harmonises" them: Clear-All's
  absence is honest because there is genuinely nothing to clear; a Remove-All that VANISHED
  mid-show reads as a lost feature. A disabled control with a title teaches the rule; a missing one
  teaches nothing.
- **NOT "SKIP THE ON-AIR ONES"** (rejected): silently removing four of five rows breaks the
  action's own name and leaves the operator believing the stack is empty while a graphic is live.
- **THE PAIR BECOMES COMPLEMENTARY** — Clear-All offered only when something is on air, Remove-All
  only when nothing is. The header always presents exactly one bulk action, and the remedy for the
  disabled one is the enabled one.
- **THE BRIDGE HALF IS NEW CAPABILITY, not a tightening.** Today neither channel can refuse:
  `stack.remove` answers a bare `{ accepted: boolean }` and `stack.remove-all`
  `{ ok, removed }` — no `errorCode`/`reason` on either (`shared-ipc/src/channels/stack.ts`) — and
  neither implementation refuses anything. `remove` does not even carry the bridge-side
  `#linkDown()` guard its button implies. So this adds the first refusal to both, across two
  different response shapes; follow [[B-070]]'s `errorCode` precedent.
- **RIPPLE THE IMPLEMENTATION OWES.** [[R-010]]'s blocked-Apply recovery runs through Remove-All
  today, and under this rule that path changes — and gets SHORTER, since Apply gates on the on-air
  COUNT (not stack emptiness), so CLEAR-ALL ALONE unblocks it. The copy currently naming Remove-All
  as the remedy, all of which becomes self-contradictory (it would name a control that is disabled
  precisely because of the condition being reported): `ServerSettingsPanel.tsx:308`,
  `MockRuntime.ts:301`, the bridge's own message at `caspar-runtime.ts:1389`, and the assertion of
  that literal string in `serverSettingsPanel.dom.test.ts`. The Playwright e2e to rewrite is
  `apps/runtime/tests/e2e/server-settings.spec.ts` — its step 2 clicks Remove-All to unblock
  Apply and then asserts "No items loaded"; after Clear-All the rows correctly REMAIN (idle), so
  that assertion changes shape too. [[R-010]]'s own gate is FROZEN — only the remedy wording and
  the recovery path move.
- **FROZEN when implemented:** [[R-006]], [[B-085]]'s REMOVE link-gate (this ADDS a condition, it
  does not replace it), [[R-015]]'s `foreign` prohibition, [[B-086]]/[[B-087]]'s `unverified`
  badge, [[B-092]]'s restore, [[C-012]]'s STOP, Clear-All's behaviour.
- **Tidy-up available while in here** (not required): the row's prose still says "four actions" in
  three places (`StackRow.tsx:128`, `:216`, its docstring) and `rowAction.ts:16-17` still lists
  PLAY/UPDATE/CLEAR/REMOVE — [[C-012]]'s STOP made it five.

⭐ **DESIGNED 2026-08-15 alongside [[R-021]] / [[R-028]] / [[R-031]] / [[R-032]] / [[R-033]] as ONE
surface — `openspec/changes/operator-surface/`. DESIGN ONLY; no code changed. Re-verified against
`ec65480`** (an earlier pass measured a tree 68 commits stale and was discarded — see the change's
`design.md` `§0.2a`).

**THE FINDING IS CONFIRMED, and every file reference above is STALE**: `StackRow.tsx` no longer
exists (R-028 part B deleted it with `StackPanel`, `LibraryPanel`, `FixedLayersPanel` and
`FixedRow`). Re-measured at `ec65480`, locating by symbol rather than by line:

- **the row** is `features/layers/layerRowActions.ts`, where the REMOVE half of the LOAD/REMOVE
  toggle is `act('load-remove', 'REMOVE', false, …)` — its only gates are the ones `act` ORs in
  centrally, `linkDown || awaiting`.
- **the bulk** is `features/layers/LayersPanel.tsx` — `disabled={linkDown || items.length === 0}`,
  with no `onAirCount` term although `onAirCount` is computed a few lines above and already gates
  STOP ALL.
- **the bridge** is unchanged: `stack.remove` answers `{ accepted }` and `stack.remove-all`
  answers `{ ok, removed }` — neither response shape has anywhere to put a reason.

🔴 **AND THE GAP HAS WIDENED SINCE THIS ITEM WAS FILED.** [[R-021]] stage 4 added a FIFTH verb
gate — `blocked` (`restoreBlocked`: the row's layer is held by a producer that is not ours) — and
wired it into PLAY, NEXT, SOURCE and AUDIO. **REMOVE did not get that one either.** Re-counted at
`ec65480`: PLAY gates on `empty || playing || rehearsing || blocked || needsCaspar`; NEXT on
`empty || !onAir || !hasNext || blocked || needsCaspar`; STOP and UPDATE on `!onAir || …`; CLEAR
on `needsCaspar || awaiting`; SOURCE and AUDIO on `empty || blocked || needsCaspar`. **REMOVE is
the only verb on the row with no state condition whatsoever** — and the only irreversible one.

🔴 **THE ONE-AUTHORITY NOTE ABOVE NEEDS RE-DECIDING, and the design says so rather than quietly
following it.** This item directs "read the EXISTING shared `isOnAir`". Since it was filed,
**`B-122` rewrote that predicate's CONTRACT** — `onAir.ts` now says in its own text _"THIS IS NO
LONGER CLEAR-ALL'S PREDICATE, AND MUST NOT BE MADE ONE AGAIN … it gated the EMERGENCY control on
the believed status — precisely the value that may be wrong in the emergency … ⚠ It must never
gate a clear path again, on either side of the bridge seam."_ In the same span the bridge grew
its own canonical `isOnAirStatus(status, pending)` (`caspar-runtime.ts`), extracted under
CLAUDE.md golden rule 6 with four consumers, whose doc states the principle this item needs:
_"Unknown must count as on air in every one of these gates, because each one's failure mode is
acting on a live graphic."_ **Neither predicate is a superset of the other** — the renderer's
never reads `pending`; the bridge's omits `unverified` / `error` / `disconnected`. `design.md`
`§5` sets out four candidates with their costs and recommends promoting `isOnAirStatus` into a
shared package so BOTH sides import ONE predicate. The item's ONE-AUTHORITY _principle_ survives
intact; its named answer does not.

**One question this item asked is already ANSWERED and needs no work:** how a disabled REMOVE
composes with [[R-033]] point 10's neutral buttons. `controls.css` already splits the two disabled
treatments deliberately — `.cg-btn--verb:disabled` drops the fill AND the border (the row's
icon-only verbs, so disabled reads as disabled by SHAPE, without colour), while `--neutral` /
`--icon` KEEP their boundary at 0.45 opacity because they stand alone rather than in a column of
peers. The row REMOVE inherits the first, REMOVE ALL the second.

**R-017 is SEPARABLE and is wave 1 of that design's landing order** — it touches nothing in the
column grid, the sticky header, the channel/tab axes or the PLAYOUT tab, and changes neither
`VERB_COUNT` nor `VERB_HEADS` (both verified unmoved). It is also the only on-air-safety item
among the six.

## [x] R-018 — feed field values from a text file (whole-text default, OPTIONAL split; manual reload) ⟨priority: medium⟩ — manual-reload half SHIPPED and archived: `openspec/changes/archive/2026-08-11-runtime-field-from-file/` (living spec `runtime-ui`); local gate green; no CasparCG hardware pass owed (renderer-only over the EXISTING field-update path — same `stack.update` wire and value shapes as hand edits, no new AMCP verbs, `@cg/template-runtime` untouched); OWES one Linux `pnpm gate:e2e` (FULL suite — a Linux run is owed for any UI/layout/rendering change, not only spec edits: the new FromFileControl mounts inside the Inspector and changes its content height, and nine existing specs interact with the Inspector plus the content-height-sensitive `panel-scroll.spec.ts`; DISCHARGED 2026-08-08 by a COMPLETED, GREEN `e2e` job on `ubuntu-latest` for commit `a344cd2`, which carries the change: <https://github.com/yasermostafaee/cg/actions/runs/31252541925> — run `conclusion: success`, `E2E (Playwright)` job conclusion `success`, runtime 62 passed / designer 237 passed, including the named-risk `panel-scroll.spec.ts` and `inspector-open-close.spec.ts`); the Windows `gate:e2e` 22/22 (0 cached) pass is recorded as non-authoritative EVIDENCE, not discharge (~19px render-geometry delta); the WATCH half remains OPEN as [[R-026]] (recon-first) and is NOT part of this closure

**What:** At playout, a text-carrying field takes its value from a chosen text file: whole-file
verbatim by default, an OPTIONAL delimiter split into list items, and a manual RELOAD. The
Designer track covers the one-shot authoring load separately ([[D-138]] by title: "load ticker /
sequence / text content from a text file"); THIS item is the RUNTIME half. Automatic WATCHING is
deliberately NOT in this item — it is [[R-026]], recon-first, because its architecture (browser
FSA re-read vs the bridge watching a path) is an open decision this item must not block on.
**Why:** The client's newsroom workflow keeps the crawl/subtitle copy in a text file that other
staff update. The INCUMBENT Cinegy workflow — honor it as the default — is that the TYPIST embeds
the separators inside the text and the whole file IS the content, fed verbatim; splitting into
discrete items is OUR optional convenience.
**Acceptance:**

- WHEN the operator clicks From file on a granted field THEN the file picker opens from the
  Inspector that received the click, whether it is docked or floating. After docking or detaching
  the Inspector, the next click opens the picker from its current window.
- WHEN the operator cancels the picker THEN the field keeps its current value and file
  attachment. A later click can open the picker again.
- WHEN the operator chooses "from file" on a text-type field with split OFF (the DEFAULT) THEN
  the ENTIRE file content becomes the field value verbatim — applied through the normal
  field-update path, so a live item updates exactly as a hand-edited field would
- WHEN the target is a ticker's content with split OFF THEN the entire file becomes ONE list
  item's text, so the crawl renders the author's own embedded separators exactly as typed —
  VERIFIED model at filing (2026-07-22): a ticker's content is fielded as a `list`, never a
  single text value — the element's authored `items: { id, text }[]` are replaced at playout by
  a bound `list` field (`packages/shared-schema/src/elements.ts`, `fields.ts`; "the ticker reads
  `text`" per item)
- WHEN the operator enables SPLIT THEN they define a delimiter (free text; sensible suggestions
  offered) and the content splits into a list value for list-type fields (ticker / sequence
  items); entries empty after trimming are skipped
- WHEN the target is a SEQUENCE's list field THEN split defaults ON (a sequence shows discrete
  items); WHEN split is OFF there THEN the whole text becomes ONE item and the UI says so
  explicitly — the split default is per-TARGET (crawl parity keeps the ticker whole-text), not
  per-field-type, since ticker and sequence content are BOTH `list` fields under the real model
- WHEN the operator triggers RELOAD THEN the file is re-read and the field re-applies — manual
  reload is the v1 baseline and must work everywhere
- WHEN the file is UTF-8 Persian/RTL THEN content survives verbatim through shaping/bidi
- WHEN the file is missing/unreadable at reload THEN the CURRENT on-air value is KEPT and the
  operator sees a legible error — never a blank crawl on air because a share went away

**Notes:** this feeds the EXISTING field-update path — no new content pipeline; the file is just
an input method for field values. The ticker field model was verified at filing and the item is
worded against it (see the second Acceptance bullet). Cinegy parity is the NEED, not the UI.
Pairs with the Designer-track authoring-load item ([[D-138]], cross-referenced by title). The
WATCH half is [[R-026]] — recon-first because bridge involvement is an open architecture call;
the `TextFileSource` abstraction this half ships is what keeps that follow-up cheap.

## [ ] R-019 — modal editor for list-type field values: add / edit / delete / drag-reorder ⟨priority: medium⟩

**What:** A button on list-type fields opens a modal editor: add items, edit them, delete them,
reorder via drag & drop. Changes apply through the NORMAL field-update path, so a live item
updates exactly as hand-edited fields do.
**Why:** Ticker/sequence list fields currently render as stacked inputs that eat Inspector
space; editing a long crawl in-place is cramped and reordering is impossible.
**Acceptance:**

- WHEN a `list`-type field is shown THEN a button opens a modal covering add / edit / delete /
  drag-reorder of its items
- WHEN changes are applied THEN they go through the existing field-update path — a live item
  updates exactly as hand-edited fields do
- WHEN item text is Persian/RTL THEN it survives verbatim
- WHEN [[R-018]]'s from-file mode is ACTIVE on that field THEN the modal is read-only and
  points at the file as the source
- WHEN operated by keyboard THEN the modal is accessible per the design system's
  interactive-control rules

**Notes:** the list-field item shape was verified at [[R-018]]'s filing and this item is worded
against it: a `list` field's items are ordered and extensible, `{ id, text }[]`, and the ticker
reads `text` per item (`packages/shared-schema/src/elements.ts`, `fields.ts`). Cross-ref
[[R-018]].

## [x] R-020 — Persian-keyboard digits accepted in numeric inputs, normalized to canonical digits ⟨priority: medium⟩ — archived: `openspec/changes/archive/2026-08-08-runtime-persian-digit-input/`; no on-air behavior change (wire values unchanged) so no CasparCG hardware pass was owed; the owed Linux `gate:e2e` is DISCHARGED — the edited spinbutton→textbox role assertion in `stage-inspector-edits.spec.ts` executed and passed on `ubuntu-latest` in a COMPLETED, GREEN run for commit `a344cd2` (<https://github.com/yasermostafaee/cg/actions/runs/31252541925>), which is what closed this item rather than the WSL install it was waiting for. Residual, deliberately NOT held open: the owner has not yet exercised Persian digit entry on their own machine with a real Persian keyboard — a usability confirmation, not a correctness gate, and the behaviour is pinned by unit, DOM and Linux E2E coverage

**What:** With a Persian keyboard active, numeric inputs (offsets, counts, ports, numeric field
values) reject Persian digits (۰–۹). They must be accepted and normalized to canonical digits
for the stored value; text fields keep them verbatim (display text is display text).
**Why:** An operator on a Persian keyboard should never have to switch layouts to type a
number, and silent rejection reads as a broken input.
**Acceptance:**

- WHEN the operator types Persian digits (۰–۹) or Arabic-Indic digits (٠–٩) into ANY Runtime
  numeric input THEN they are accepted, normalizing on input
- WHEN the value is stored or transmitted THEN it is canonical digits
- WHEN [[B-077]]'s pattern validation lands THEN a numeric pattern must not reject Persian
  digits
- WHEN the field is text-type THEN its content is untouched — verbatim

**Notes:** Runtime half only — the Designer half is [[D-130]] ("Persian/Arabic-Indic digit
input in numeric fields", filed on the Designer track in #387, merged while this batch was
being written). Small, no recon. RELATIONSHIP TO [[R-014]] (judged at filing):
R-014 already records the broader localisation item — input acceptance AND Persian DISPLAY,
with its scope questions recorded, undecided. THIS item is the INPUT half made precise and
independently shippable (both digit ranges, normalize-on-input, canonical storage/wire,
text-verbatim, the B-077 interaction); implement the input half ONCE, under this number —
R-014's input-side acceptance reads as satisfied by this item, and R-014 keeps the DISPLAY
half and its open questions.

⭐ **AMENDED 2026-09-27 by `openspec/changes/archive/2026-09-27-template-value-digits/` (`PERSIAN-DIGITS-01`) — for
TEMPLATE VALUES only.** The owner's rule: a template value takes digits exactly as the keyboard
types them. So the Inspector's template `number` field no longer DISPLAYS Latin: it keeps `۱۲٫۵`
on screen and reads it through `@cg/text-shaping`'s one reader, while the staged and transmitted
value is still the canonical NUMBER (this item's wire half is unchanged). Every CONSOLE number —
ports, device indexes, layers, position offsets, timing overrides, the lock PIN — keeps this
item's normalise-and-display-Latin behaviour exactly. The change also closed a defect this item
left open: the number field staged the last PREFIX that parsed, so `۱٬۲۳۴` reached air as 1 and
`۱۲a` as 12; a text that is not a number now withdraws the draft, and an impossible one is refused
in one line.

⭐ **AMENDED AGAIN 2026-09-27 by `openspec/changes/archive/2026-09-27-field-digits/` (`FIELD-DIGITS-01`).** A Windows
keyboard types Latin digits whatever its layout, so a template FIELD now says which digits its value
is written in, and the Inspector writes each digit in that choice as it is typed. The number field's
box is in the field's digits — Latin for a number field that carries no setting (what air draws for
it), as typed only while the template schema is unresolved. Console numbers are unchanged.

⭐ **AMENDED A THIRD TIME 2026-09-27 by `openspec/changes/archive/2026-09-29-text-digits/` (`TEXT-DIGITS-01`, archived 2026-09-29).**
"As typed" is now **Keyboard**: a TYPED digit in a text field is written in the digits of the keyboard
language active as it is typed (Persian → Persian, English → Latin; unknown → left as the key sent it),
and a paste keeps its digits — so this item's "text-type content is untouched" holds for a paste and
for a language that cannot be known, not for a digit typed on a known layout. A list field's cells now
write their list's Digits choice as typed. Console numbers are still unchanged.

## [~] R-021 — fixed operator layers: aliased pre-defined slots with on-row import+load and layer-level control ⟨priority: high⟩ — STAGES 1 + 2a landed (`openspec/changes/runtime-fixed-layers/`, see its STAGE MAP). Stage 1: install config + the LayerManager fixed mechanism + the R-009 orphan-sweep exclusion. Stage 2a (wire contract): the five `fixedLayers.*` channels (config read/update with the validator's own reason codes, single-sourced; per-slot state as FACTS — observed occupancy per the D3 honesty rules + a stage-3 `binding` field), bridge routes + publish-on-change from the existing sweep tick, LIVE bank changes via `LayerManager.applyFixed`, persistence on applied change, the typed `RuntimeBridge.fixedLayers` seam + `WebSocketRuntime` impl + `MockRuntime` parity (offline occupancy honestly UNKNOWN). Still no renderer/UI, still no on-air behaviour change (no bank ⇒ config null / state [] / zero publishes, test-pinned), R-015's clear refusal untouched. No CasparCG hardware pass and no Linux `gate:e2e` owed for the 2a slice — every touched path checked against `UI_RENDER_PATTERNS` in `tools/gate-hook/src/gate-decision.mjs`, none matches (packages/shared-ipc, packages/caspar-client, tools/caspar-bridge, apps/runtime src/shared + src/platform + non-e2e tests, docs, openspec). **Stage 2b (renderer) landed:** the fixed-bank panel above the stack (idle-quiet — no bank, no panel, byte-identical column), permanent rows with alias + layer number and honest occupancy (explicit UNKNOWN never shown as empty, B-094; a dead SPA↔bridge link masks EVERY row to unknown over the frozen snapshot, the B-087 class), verb derivation as the ONE pure `fixedRowActions` declaration point — stage 2b's ONLY verb is a confirm-gated layer CLEAR on an OBSERVED `html` producer (the b1 blind-Clear-under-silence and the non-html carve-out are DELIBERATELY stage 4/task 4.3: today's bridge refuses both and an enabled control must never invite a click that only rejects), the declaration-time confirm gate (`withConfirm` + the `cancelled` async path — cancel is no success flash and no toast) shared by buttons and context menu, the bank config modal (count/aliases live; channel/start read-only; refusals surface the validator's mapped reason + its message), the b′ same-bank invariant documented (operator guide + `fixed-layers-store.ts` header; the divergence HINT is deferred to stage 3 — with `binding` null, every html producer is indistinguishably foreign and the hint would carry no information), and the `CG_E2E_FIXED_BANK` mock seed + unit/DOM/E2E coverage (the "import+load lands on the exact slot" E2E moved to stage 3 beside 5.3). **Stage 2b OWES, recorded as OWED not done:** (1) a Linux `gate:e2e` run — this slice touches `apps/runtime/src/renderer/**` + `tests/e2e/**`, which match `UI_RENDER_PATTERNS`; the Windows `gate:e2e` result is a Windows signal only, NON-authoritative for render geometry (~19px delta class); (2) a real-hardware pass on the production CasparCG 2.5.0 for the one on-air path this stage adds — with a bank declared and a foreign html graphic on a bank layer, the fixed row's Clear takes it off air, the row settles to empty on the next sweep, and nothing else on the channel is disturbed. **Stage 3 (the exact-slot import+load chain) landed** — see the change's STAGE MAP. **Stage 4 (the restore branch) landed 2026-08-14:** `#slotForRestore` now BRANCHES — a declared row is bound exactly or the item is skipped (`fixed-slot-taken`), and `#allocate()` is unreachable for one, so a bridge restart can no longer bring an operator's row back on some dynamic layer (D11's warning, and under R-028's declared model it would have misplaced EVERY row rather than an unlucky one — which is why R-028 §1.1 named this Blocking); a declared row observed holding a NON-html producer parks in the named `restore-blocked` state with ZERO wire traffic (no adopt — that is B-092's misadoption lie; no auto-CLEAR — automatic paths never destroy), exiting only by the operator's explicit Clear-then-take or by the foreign producer vacating; the row shows BOTH facts and BLOCKED outranks the item's retained (usually `on-air`) status, and every verb that would COMMAND that layer is held while CLEAR/REMOVE stay live; task 4.3's dialog now branches on what the wire actually said (unknown → says it cannot tell · producer → names the kind · empty → says so), every branch naming the layer number. **Found and fixed in passing (D12):** B-114 had replaced `reserve()` with `bindFixed()` instead of branching, so every DYNAMIC retained coordinate had silently lost its exact-slot restore — pinned now by design §d test 5, verified failing first. **Stage 4's Linux `gate:e2e` is DISCHARGED** — https://github.com/yasermostafaee/cg/actions/runs/31760214543 (run 31760214543, `dev` HEAD `6ee4c5d4` which contains `e326a962`; completed + success, with the `e2e` job itself having RUN rather than skipped). **Stage 4 still OWES:** the real-hardware pass (7.3), which also still carries 4.3's UNRUN RECON (`CG STOP` on a non-html layer on the production 2.5.0 — nothing shipped depends on its answer, since STOP is withheld for any non-html observation). Remaining: 7.3 (hardware) and the archive.

⭐ **Cross-referenced 2026-08-15 into `openspec/changes/operator-surface/` (design ONLY, no code),
which designs this surface as ONE surface with [[R-017]] / [[R-028]] / [[R-031]] / [[R-032]] /
[[R-033]]. Verified at `ec65480`: every stage of this item has landed, stage 4 included, with all
task boxes ticked** — recorded because an earlier pass of that design read a 68-commit-stale tree
and reported stage 4 as outstanding; that finding was discarded, not softened.

**One consequence of stage 4 belongs to [[R-017]] and is easy to miss:** stage 4 added a FIFTH
verb gate, `blocked` (`restoreBlocked`), and wired it into PLAY, NEXT, SOURCE and AUDIO — but not
into REMOVE. So the one verb this project has never gated on air state is now also the only verb
on the row with no state condition of ANY kind. See R-017's own note.

**What:** A Cinegy-parity operating model IN PARALLEL with the dynamic stack: a fixed set of
pre-defined CasparCG layers (default TEN at 70–79 — chosen because the default policy's dynamic
ranges end at `custom` 60–69 and nothing uses 70–89; configurable per install, extendable ONLY
at the end up to 89, never renumbered mid-session), each rendered as a permanent row. Each
layer takes an optional ALIAS (config map layer→name) shown on the row. The row's import button
does the FULL chain in one action: pick a `.vcg` → import into the library (it stays there for
reuse) → create an item BOUND to that exact slot → Load.
**Why:** With multiple Runtime stations on one CasparCG, a known layer is always manageable
from any station — "layer 72 is the clock, whoever loaded it". The dynamic stack cannot promise
that; fixed, aliased slots can.
**Acceptance:**

- WHEN the install config declares fixed slots (start/count/aliases) THEN they are implemented
  as the LayerManager's pinned mechanism, so dynamic allocation NEVER lands on them
- WHEN the operator uses a row's import button THEN one action performs import + create + Load
  onto that exact slot (exact-slot binding via the existing `reserve()`-class path)
- WHEN the resident item is THIS bridge's THEN the row exposes the full item verb set
  (Take/Update/Stop/Clear) declared ONCE via the [[R-013]] rowAction pattern
- WHEN the layer is occupied by anything else (another station's html graphic, or a non-html
  producer) THEN the row shows occupancy honestly and offers LAYER verbs only — hard Clear and
  graceful Stop — never Take/Update (no field schema for a foreign item)
- WHEN the bridge restarts with an item on a fixed layer THEN the item survives ON THE SAME
  layer — restore must adopt-in-place, never fall through to allocate-elsewhere
- WHEN multiple stations drive one CasparCG THEN fixed rows and their verbs behave identically
  whichever station issued the original load

**Notes:** **THE structural risk, flagged loudly:** inside the fixed range, operator Clear
works on ANY producer INCLUDING non-html — a deliberate, owner-approved carve-out of
[[R-015]]'s foreign-refusal, justified because the fixed range is explicitly
operator-designated territory ("always able to manage or clear a known layer"). Outside the
range, R-015 is untouched. This is the THIRD ownership notion next to the producer-kind
discriminator ([[R-015]]/[[C-014]]/[[R-009]]) and [[C-015]]'s Live Source layer ledger — the
three MUST be designed to compose, and this item's design.md owns that composition. Restore
interaction with [[B-092]]/#368's narrowing needs its own tests: restore reaches `reserve()`
first, and #368 made a quarantined retained slot fall through to allocate-elsewhere — exactly
the fall-through this item's adopt-in-place FORBIDS on fixed slots. Needs design.md.
**Design phase done (2026-07-23):** `openspec/changes/runtime-fixed-layers/` — design-only
change dir (proposal + design.md resolving the composition/restore questions + specs delta +
fully-unchecked tasks.md). The four flagged decisions (a1/b1/d1/e1) were ANSWERED by the
owner the same day and are encoded in the change; no open decision blocks implementation,
which remains a later PR.

## [ ] R-022 — in-app template preview via the shared renderer (no CasparCG involvement) ⟨priority: medium⟩

**What:** See a graphic BEFORE take. The Runtime mounts the item's template with the CURRENT
field values using `@cg/template-runtime` — the same renderer the Designer preview uses — in a
preview pane. No CasparCG involvement, no second channel.
**Why:** Today the first time an operator sees a filled-in graphic is on program output; a
local preview catches wrong values and broken layouts before air.
**Acceptance:**

- WHEN an item is previewed THEN its template renders with its current field values and
  re-renders on edits
- WHEN previewing THEN the intro/lifecycle plays, so motion is assessable
- WHEN the preview is shown THEN the stage's accessible description explains that browser
  rendering may differ from programme output and live plates are labelled placeholders
- WHEN the rehearsal has a live plate too narrow to show its placeholder label THEN the canvas
  displays the live-source note. Other rehearsals leave the picture clear of a general stamp
- WHEN using the local preview THEN preview actions do not send anything to CasparCG. Separate, explicit Play and Update on air actions follow [[R-117]].

**Notes:** deliberately NOT a server-side PVW channel — that would require solving [[C-016]]'s
return problem twice; a server-true preview can be a later item if ever needed. Implementation
touches renderer surfaces → `gate:e2e` owed at implementation time.

## [~] R-023 — per-fixed-layer keyboard shortcuts (Play / Next / Stop / Clear; PAUSE recon-first) ⟨priority: medium⟩ — `openspec/changes/fixed-layer-keyboard-shortcuts/`

**What:** Operator keys per fixed layer (depends on [[R-021]]). For example, the defaults for
layer 99 are F1 for Play and Ctrl+F1 for Stop. A management dialog lists the fixed layers,
captures key combinations per action, prevents conflicts, and saves bindings with the fixed layers.
The operator enables shortcuts for the current console session from Layers or the shortcuts dialog.
Both switches use the same on and off treatment as the layer visibility switches.

The keyboard configuration is available when CG Bridge advertises shortcut storage. A shortcut
targets the active channel and uses the same guard and confirmation as the layer button.
**Why:** Under time pressure an operator fires known layers by muscle memory, not by mousing to
a row — this is the Cinegy operating rhythm the fixed layers exist for.
**Acceptance:**

- WHEN the management modal is used THEN shortcuts are assignable per fixed layer for Play,
  Next, Stop (graceful) and Clear. Next is offered when the Bridge can store its binding.
- WHEN shortcuts are enabled and the operator presses an assigned Next key THEN the same guarded
  row action advances a template step or a book page, including when the row is filtered out.
- WHEN a combo is assigned THEN conflicts are prevented at assignment time — a combo can bind
  once
- WHEN the Bridge supports Space THEN an admin can assign the physical Space key to Play, Next,
  Stop or Clear. With shortcuts enabled and the assigned action available, Space triggers it once
  per press.
- WHEN an admin records a shortcut THEN the shortcut table keeps its row and column sizes. Empty
  cells show an em dash, and narrow windows can scroll the table horizontally.
- WHEN a channel has no saved assignments THEN layers 99 through 88 default to F1 through F12
  for Play, Ctrl+F1 through Ctrl+F12 for Stop, Shift+F1 through Shift+F12 for Clear, and
  Alt+F1 through Alt+F12 for Next. Space is unassigned by default. Other layers start unassigned.
- WHEN an admin presses Apply in Layer shortcuts THEN its draft is saved immediately. Revert
  restores the last applied assignments. Pending visibility and name edits are independent.
- WHEN an admin undoes a pending assignment or removal in a shortcut cell THEN only that cell
  returns to its saved value. Escape and Cancel recording preserve the cell's value while capturing.
- WHEN focus is in any text input THEN shortcuts are inert
- WHEN the console opens or restarts THEN shortcuts are off. Saved combinations remain configured.
- WHEN the operator turns shortcuts off THEN assigned keys invoke no layer action in any workspace
  window, including a detached panel. The layer action buttons remain available.
- WHEN shortcuts are off and the operator presses an assigned key outside an editor or an open
  overlay THEN a message in the feedback language points to the Layer shortcuts switch in the
  Layers toolbar. Holding the key produces no repeated notices.
- WHEN the modal lists layers THEN each number comes before its name in the interface's reading
  direction, and the action headings use the interface language.

**Notes:** The existing R-028 Next button already advances steps and the R-100 book button turns
pages. The shortcut invokes that same control. PAUSE is still recon-first for html producers. Combos
match the PHYSICAL key (`e.code`) per the design-system keyboard rule, so a Persian layout
never breaks them. Cross-ref [[R-021]].

## [~] R-024 — save/load operator rundowns as files (JSON export/import of the prepared stack) ⟨priority: medium⟩ — `openspec/changes/operator-layer-profiles/`

**What:** Each operator saves their prepared list and re-loads it on demand. Export/import as a
FILE (JSON) so rundowns move between stations.
**Why:** Cinegy parity, newsroom workflow: shows are prepared in advance and re-used; today the
prepared stack lives only in one browser's retention.
**Acceptance:**

- WHEN loading a profile THEN show which channel is affected and ask before replacing its prepared
  layers. A layer on air or transitioning prevents the load. Each newly restored row is Ready.
- WHEN CG Bridge accepts Load profile THEN close the dialog and show the result in CG Control.
  Keep individual skipped layers and shortcut problems visible until dismissed. Cancelling file
  selection, choosing an invalid file, or receiving a load refusal keeps the dialog open with feedback.
- WHEN the operator exports THEN the file captures the stack: items referencing library
  templates by id, field values, position overrides, fixed-layer bindings, order, and the
  selected channel's keyboard shortcut settings
- WHEN the operator selects Save profile in CG Control THEN a file chooser opens and the
  dialog confirms the filename after writing. Closing the chooser cancels the save. Browsers
  without a file chooser start a download and show that status.
- WHEN the operator imports THEN the stack is rebuilt from the file
- WHEN a station admin imports a profile with shortcut settings THEN those settings replace the
  destination channel's keyboard shortcuts. Profiles saved with virtual defaults restore defaults.
- WHEN an older profile omits shortcut settings THEN the destination channel keeps its current
  shortcuts. When shortcuts cannot be restored, valid rows still load and CG Control reports why.
- WHEN a referenced template is missing from the library THEN a legible PER-ITEM error is shown
  and the REST of the rundown still loads — never a silent drop and never a whole-file failure
- WHEN the file carries Persian text THEN it round-trips verbatim
- WHEN a rundown has loaded THEN its items behave as ordinary items afterwards — retention,
  restore, verbs unchanged

**Notes:** embed-template-content-vs-reference is a design.md decision (reference is the v1
default; record the portability trade-off). Cross-refs [[B-092]] (retention is today's
implicit persistence — this makes persistence explicit and named), [[R-021]] (fixed-layer
bindings are part of the captured shape), [[C-002]] (the preset/rundown control-surface stub:
THIS item is the file half over today's stack; the two must converge, not fork).

## [ ] R-025 — named, device-level position presets in the PositionPicker ⟨priority: low⟩

**What:** Save a position override (e.g. "top-right, dx=-200, dy=100") under a name and reuse
it across projects. Device-level (the [[D-126]] shared-library class, `designer.md`), so
presets survive projects and tabs.
**Why:** Stations converge on a handful of house positions; re-nudging them per item per
project is repeated work and drifts.
**Acceptance:**

- WHEN using the PositionPicker THEN the operator can create / apply / rename / delete named
  presets
- WHEN a preset is applied THEN it goes through the normal setPosition path ([[R-011]]), so
  on-air behaviour is identical to a manual nudge
- WHEN presets are stored THEN they persist device-level (bridge-side store, shared across
  operator tabs) and survive restarts
- WHEN a preset name is Persian THEN it renders fine

**Notes:** storage shape/location is a design.md decision — alongside the existing bridge
persistence class (the `connection-store` precedent). Cross-ref [[B-072]] (the picker must
show preset-applied state truthfully — the same honesty bar).

## [ ] R-026 — WATCH a field's source text file: auto re-apply on change (RECON-FIRST) ⟨priority: medium⟩

**What:** The automatic half split out of [[R-018]]: when a field has a file source attached,
file CHANGES re-apply the field automatically with a debounce — no operator Reload click. The
ARCHITECTURE is the open decision this item exists to settle, and it is RECON-FIRST: no
implementation before the recon verdict is recorded in design.md.
**Why:** [[R-018]]'s manual reload covers the newsroom loop but still needs an operator
keypress per update; the incumbent workflow expects the crawl to follow the file. Split from
R-018 so the settled manual half could ship without blocking on this architecture call.
**Acceptance:**

- WHEN recon completes THEN design.md records the architecture decision with trade-offs:
  (a) BROWSER re-read — poll/re-read the retained FSA handle (or use FSA change observers
  where available): no bridge involvement, but the watch DIES WITH THE TAB and FSA is
  Chromium-only; vs (b) BRIDGE (Node) watching a PATH and pushing values: survives
  operator-tab reloads, works in any browser — but requires bridge involvement and requires
  the operator to RE-SPECIFY the file BY PATH, because an FSA handle cannot be converted to a
  filesystem path (the handle≠path consequence, recorded at [[R-018]]'s split)
- WHEN watching is enabled on a field THEN file changes re-apply it automatically, debounced
  (rapid successive writes coalesce; no partial-write flicker on air)
- WHEN the file becomes missing/unreadable while watched THEN the current on-air value is KEPT
  and a legible error is shown — [[R-018]]'s missing-file safety, unchanged
- WHEN watching stops (tab reload under a browser watch; bridge restart under a bridge watch)
  THEN the operator can SEE that the field is no longer following the file — a silently dead
  watch is the failure mode this item must not ship with
- WHEN content is Persian/RTL THEN it survives verbatim — never digit-normalized (the
  [[R-018]] rule)

**Notes:** [[R-018]]'s `TextFileSource` abstraction
(`apps/runtime/src/renderer/features/inspector/textFileSource.ts` — a `read(): Promise<string>`

- display name behind the FSA handle) is the seam that keeps EITHER outcome cheap: a
  bridge-fed or observer-fed source drops in as a second implementation without touching the
  split/apply/error logic or its tests. Bridge involvement (option b) is what made the original
  combined item recon-first. Cross-refs [[R-018]] (the manual half + verbatim rules), the
  Designer-track [[D-138]] (authoring-time load, one-shot — no watch there).

## [ ] R-027 — operator pause/resume control for a playing template (and the D-128 §3.5/§3.5b on-air verification it unblocks) ⟨priority: medium⟩

**What:** Give the Runtime an operator affordance to PAUSE a playing template and RESUME it —
today `@cg/runtime` has none, at any surface (stack row, fixed-layer row, keyboard). Scope
(control surface, whether it is browser-side clock suspension or an AMCP verb, and which layers
it applies to) is part of this item, not assumed by it.
**Why:** Two independent reasons. (1) Operators ask for it — a held graphic that must wait on a
live event has no "hold here" control today, only Stop/Clear. (2) It is the missing TRIGGER for a
verification the platform owes: the Designer-track seek/resume-elimination work (`RESUME GRACE`,
the large-gap policy, `CONVERTER_REVISION` 2026-07-25.5's alignment fix) is verified only
off-hardware, because D-128's Phase-6 on-air smoke could not run §3.5/§3.5b — there was no way to
pause anything on air. That verification stays owed until this control exists.
**Acceptance:**

- WHEN a template is playing and the operator invokes pause THEN the graphic freezes on air and
  the surface shows it as PAUSED — never as playing, and never as stopped
- WHEN the operator invokes resume THEN playback continues from where it froze, with no visible
  jump, restart, or re-entry of the intro
- WHEN a template with a VIDEO element (D-128) is paused and resumed on real CasparCG 2.3.x CEF
  THEN D-128's runbook §3.5 (pause/resume) and §3.5b (background-throttle soak) can be executed,
  and both pass — no drift stutter, no black frame, no desync from the composition clock
- WHEN a scene carries TWO video elements THEN the "clean pause/resume" half of D-128's §3.6
  (untested for the same reason) also passes
- WHEN the affordance does not exist for a given layer/producer kind THEN no control is offered
  for it (never an enabled control that can only reject — the R-021 stage-2b rule)

**Notes:** **Filed 2026-07-27 as an INDEPENDENT follow-up when D-128 was archived — its status
has no bearing on D-128's, in either direction.** D-128 shipped and archived
(`openspec/changes/archive/2026-07-27-video-import-element/`) with §3.5/§3.5b recorded as NOT
EXECUTED rather than passing or waived; the owner decoupled the case rather than block the change
on a Runtime capability with no timeline. The remaining work here is a Runtime capability plus,
once it lands, an on-hardware re-run of those three D-128 cases against the already-shipped
feature — see the archived change's `design.md` ("Phase 6 — FINAL verdict (2026-07-27)") for the
exact cases and their preconditions. RECON-FIRST on the AMCP half for the same reason [[R-023]]
records: what AMCP `PAUSE` actually does to an html-producer layer on the production 2.5.0 is UNVERIFIED —
probe first, never assume; a browser-side clock suspension may be the honest answer. Cross-refs
[[R-023]] (per-layer shortcuts — its PAUSE key depends on this item existing), [[R-021]]
(fixed-layer rows are one candidate surface). Cross-track filing: raised from the Designer track
(the `cg-designer` worktree) because that is where the gap surfaced; the item itself is
Runtime-track work.

## [~] R-028 — one layer surface: declared rows replace the dynamic stack (supersedes R-021's parallel-bank framing) ⟨priority: high⟩ — PARTS A + B landed (see `openspec/changes/runtime-unified-layer-rows/`); §§6–7 landed 2026-08-14. **§6 — retiring the dynamic path:** the sweep's narrowing is now written against ONE canonical enumeration of the THREE declared classes (`CasparRuntime#declaredLayerClass` → `playout | live-source | operator-row | null`), each arm delegating to that class's existing single source and re-deriving none of them. It returns a CLASS and not a boolean deliberately: the three make DIFFERENT claims, and an `isDeclared()` would have collapsed them into the strongest one — silently excluding the operator bank from the sweep, which is the two-of-three narrowing 6.5 was written to prevent. C-015 phase 5's three doors (the `#liveLayers` ledger, the R-009 sweep exclusion, the C-014 quarantine skip, `clearLayer`'s distinct `live-source` refusal) were PRESERVED, not rewritten: all seven door tests re-run and green by name. 6.1 is TWO tests because the claim has two halves — no OPERATOR-graphic caller of `allocate()` (renderer source scan, plus a guard that the exact-slot row load still exists so the absence cannot be met by deleting the feature), AND a declared non-operator caller still allocating across the freed 10–59 span, which is the half that keeps C-015's third ownership class legal. 6.4's ranges are DESCRIPTIVE, recorded beside both the policy and `TemplateTypeSchema`: `logo-bug`'s range moved (90–99 → 40–49) and the TYPE did not go with it — it travels in every `.vcg`. **One divergence from §6.2's wording, stated rather than coded around:** "candidates become layers nobody declared" would exclude the operator bank, and DECLARED ≠ OWNED — a row declares the layer is the operator's to USE, so a producer there we did not put there is an orphan, and since an unbound row now reads EMPTY unconditionally, excluding it would report it NOWHERE. **§7 — migration:** items on old dynamic layers are NOT auto-relocated (asserted as a behaviour, not trusted to the absence of migration code), and the operator guide gains an "Upgrading from the old dynamic stack" note; two adjacent falsehoods in that section were fixed in passing (the bridge-restart warning R-021 stage 4 retired, and "the slot count can GROW", false since part A's `resize-refused`). **Linux `gate:e2e` DISCHARGED** for the §6/§7 slice — https://github.com/yasermostafaee/cg/actions/runs/31760214543 (run 31760214543, `dev` HEAD `6ee4c5d4` which contains `25c21420`; completed + success, `e2e` job RAN). **OWED:** 8.1's wider operator-guide rewrite (the guide still describes a FIXED LAYERS panel part B deleted) and 9.3's hardware pass. Remaining: §8 docs, §9 gate/hardware

> 🔴 **`FOLLOWUPS-01` B (the owner, 2026-09-28) — part B's deliberate CLEAR is retired BELOW LAYER 50.** Rule 3 (C5): nothing of ours touches layers 1–49, the Playout's span. `playoutLayers.clear`
> and `layers.clear` now take a layer from 50 up (`FIRST_ALLOCATABLE_LAYER`), so a request below it
> meets the socket's shape error before any gate runs — no new reason word, because the console
> never offers it; the Station layers tab lists a reserved row below 50 with what is on it and no
> CLEAR, and its CLEAR ALL leaves such a row out. A CLEAR of a reserved layer in 50–99 is unchanged.
> Tests: `low-layer-clear.integration.test.ts` (both doors refused at the socket, nothing sent, the
> same door still clearing 60), `stationLayersPanel.dom.test.ts`, `runtime-channels.test.ts`.

CG Control calls the low-bank rows **Live layers**. An unaliased row is
named **Live layer N** using its real CasparCG layer number. The same term appears in Layers,
Station setup, dialogs and notices. Operator-configured aliases keep their original text.

**What:** Merge the fixed-layer bank and the dynamic stack into ONE operator surface — a single
list of DECLARED layer rows, ordered descending by layer, each with an alias, the real CasparCG
layer number, its template, a description and a state indicator. One Load button does the whole
chain (pick a `.vcg` → register → bind to that exact slot → load). No Library panel, no separate
Stack panel. Config declares a FIXED ceiling of candidate layers with a per-layer visibility tick;
every candidate is fenced from automatic allocation regardless of its tick. Verbs are LOAD · PLAY
· NEXT · UPDATE · STOP · CLEAR · REMOVE with THIS project's C-012 semantics. Ranges: playout
60–69, Runtime rows 70–99.
**Why:** The owner has seen R-021 stage 3 running (#419) and rejected its core premise. R-021 was
designed as a fixed bank running BESIDE the dynamic stack — two surfaces, two ownership models,
one operator. The deployment reality is ONE bridge with MANY browsers (two operators on different
machines, or the same operator on a different browser tomorrow), so an item another browser loaded
is NOT foreign: the bridge loaded it and knows its template. And three writers touch layers, not
two — our Runtime, the PLAYOUT system sending `CG ADD`/`PLAY` directly, and anything else. A
surface built around per-browser dynamic allocation cannot express any of that. Reference product:
Cinegy CG (its LAYOUT, never its vocabulary — see the verb trap below).
**Acceptance:**

- WHEN the operator loads from a row THEN the item binds that row's EXACT layer via the
  exact-slot path, never automatic allocation
- WHEN any row is displayed THEN its REAL CasparCG layer number is REACHABLE from that row without
  leaving it — the row's `title` and `aria-label`, and the Inspector — and a display index may sit
  beside it, never instead of it; and WHEN a surface names a row in a SENTENCE (the audit log, the
  emptied-air notice, the orphan banner) THEN the number is VISIBLE there, never behind a hover.
  **AMENDED 2026-09-07 — see the supersession note below.** The original read _"its REAL CasparCG
  layer number is visible … an operator may need it to clear that layer by hand"_
- WHEN a candidate layer is unticked THEN its row hides AND the layer stays fenced — unticking
  never returns a layer to an allocatable pool
- WHEN the operator tries to untick a row that is occupied, OR whose occupancy is UNKNOWN THEN it
  is refused (fail closed — unknown is never treated as empty)
- WHEN a second browser connects to the same bridge THEN it shows the same rows, the same
  template identity and the same verbs — "not remembered" applies only across a BRIDGE restart
- WHEN a row is in the declared playout range THEN it is visible and labelled playout-owned with
  honest occupancy and NO operator verbs, and R-009's sweep never surfaces it as an orphan
- WHEN the operator invokes STOP THEN the outro runs and the producer stays resident (C-012) —
  the reference product's inverted labels are NOT adopted
- WHEN the loaded template has no next step THEN NEXT is not offered as an enabled control
- WHEN the bridge restarts THEN every item returns to its OWN row's layer, never another
- WHEN an install with items on dynamic layers is upgraded THEN nothing on air is auto-relocated

**Notes:** **DESIGN ONLY so far** — see `openspec/changes/runtime-unified-layer-rows/`
(`proposal.md`, `design.md`, spec delta, `tasks.md` all unchecked). Filed as a NEW change rather
than a revision of `runtime-fixed-layers`, because that change has FOUR stages already merged
(1, 2a, 2b, and stage 3 via #419) and revising it would rewrite the recorded intent of shipped
work. **#419's plumbing STAYS** and is this model's foundation — `bindFixed`, the
`fixedLayers.load` channel, the exact-slot import chain. **[[R-021]] stage 4 is NOT superseded and
becomes load-bearing:** with every item on a declared row, task 3.1's restore fall-through would
misplace EVERY item after a bridge restart rather than an edge case — it is a prerequisite here.
Two owner calls are OPEN and block implementation: where template files live under many browsers
(the library is BROWSER-LOCAL today, so operator B cannot see what operator A imported), and
whether the `CG NEXT` wire gap is in scope (`command-builder.ts` has no NEXT verb — the template
contract has `window.next`, the bridge cannot send it). Verified during design, not assumed:
layers 90–99 are free at runtime (`pinned` is declared but NEVER populated by any caller), though
`logo-bug` remains a `templateType` in the scene schema even when its range is freed;
`reservedLayers` (C-015) is the only possible mechanism for the playout split because OSC reports
producer KIND, not identity — without declaration R-009 flags healthy playout graphics as orphans.
**C-015 stops being distant** — it is a prerequisite. One RECON owed: whether the production CasparCG 2.5.0
exposes template identity beyond producer kind, via `tools/caspar-amcp-probe` on real hardware.

⭐ **RE-MEASURED 2026-08-15 at `ec65480` (`openspec/changes/operator-surface/design.md` `§0`),
designed as ONE surface with [[R-017]] / [[R-021]] / [[R-031]] / [[R-032]] / [[R-033]].** Parts A
and B shipped and `§§6–7` landed (`25c2142`), so the surface half of this item is complete.

🔴 **ONE ACCEPTANCE BULLET OF THIS ITEM IS CURRENTLY NOT MET, and it is not an oversight — it was
superseded by a later owner decision that never came back here.** _"WHEN any row is displayed
THEN its REAL CasparCG layer number is visible (a display index may sit beside it, never instead
of it) — an operator may need it to clear that layer by hand."_ `layerTable.ts` removed the LAYER
column altogether; the number now lives in the row's `title` and `aria-label`, and in the
Inspector. The argument for the removal is sound as far as it goes (the fact moved somewhere
always reachable rather than being deleted) — but "visible" and "reachable by hovering" are
different claims, and this bullet names the exact scenario that separates them: an operator
reaching for the number in order to clear that layer BY HAND, which is done when the console is
NOT helping. Resolved either way by `design.md` `§2`; whichever candidate the owner picks, **this
bullet's text must move**, because shipping against an unmet criterion is worse than either
answer.

✅ **RESOLVED 2026-09-07 by `STALE-CLAIMS-02` §4 — the owner answered `§2` with (A), the
supersession STANDS, and the bullet above has been amended. That amendment was the DELIVERABLE,
not a side effect of it.** Recorded here rather than only in the change, because this is the
document that carries the criterion.

- **What was decided:** tooltip + `aria-label` + Inspector are enough for the layer TABLE. The
  LAYER column does not come back. `layerTable.ts`'s density ladder keeps the width it bought.
- **What the amendment does NOT concede**, and this is the half that stopped it being a plain
  retreat: the number stays VISIBLE wherever a row is named in a SENTENCE. `operatorRowName`
  returns the coordinate as a quiet secondary and `EmptiedAirNotice` renders it, because a notice
  is read once under pressure and a hover needs a working pointer and a dwell. So the amended
  bullet is two clauses, not one weakened clause.
- ⚠ **The cost is NAMED, not hidden.** The scenario the original bullet cited — an operator
  reaching for the number in order to clear that layer BY HAND, which is done precisely when the
  console is not helping — is slower now on the layers table: a hover, or the Inspector. The owner
  weighed that and chose it. It is written down so the next reader does not "restore" the column
  believing nobody considered the case, and does not delete the coordinate from the notices
  believing the tooltip covers it.
- ⚠ **Two places MISCITED this answer and have been corrected.** `operatorNaming.ts` and
  CLAUDE.md's golden rule 11 both said `operator-surface` `§2` _"declined to hide the number
  behind a tooltip"_ — the opposite of the recorded answer. The RULE they state is right and
  unchanged; only the citation was wrong, and it was wrong in the direction that would have made a
  later reader re-litigate a settled decision.

**Also confirmed here rather than assumed:** the PLAYOUT tab does not leak ownership class three.
It reads `playoutLayers.state` — the declared RESERVED set only — and there is no `liveLayers()`
accessor in the tree. `design.md` `§0.8` names the mechanism that WOULD create the leak, as a
standing constraint: declaring Live Source layers by adding them to `reservedLayers`, the only
existing "layers we do not allocate" list.

## [~] R-031 — the operator surface, as the owner described it: one Layers section, no Library, verbs on the row ⟨priority: high⟩

**What:** The concrete UI shape [[R-028]] resolves to, stated by the owner in review and filed
here because it was decided in chat and would otherwise exist only in a prompt. (1) The NUMBER of
layers and which are active is set in Settings. (2) The Library panel is DELETED — not hidden,
not collapsed. (3) Fixed Layers and Stack MERGE into one list, and what remains is the layer
list. (4) The section is called just **Layers** — with one list, "Fixed" distinguishes nothing.
(5) **Load means import + load together, in one action.** (6) Nothing is ever appended to a list
below — the stack model goes away entirely. (7) The verb buttons live on the layer ROW. (8) The
buttons MAY be present before a load, rendered DISABLED when that layer has no template.
**Why:** R-028's design settled the model; this is the owner's own description of what the
operator actually sees, and several points are not derivable from the design (the deletion of the
Library rather than its demotion, the section's NAME, and point 8's disabled-not-absent rule).
Point 8 is the one that looks like a contradiction and is not: [[R-021]] stage 2b forbids an
ENABLED control that can only reject, which a DISABLED button is not. A fixed control set that
lights up as state changes is legible under time pressure; controls that appear and disappear
move the target under the operator's hand. **Point 8 wins as written — do not "correct" it back
to hiding the buttons.**
**Acceptance:**

- WHEN the Runtime is opened THEN there is ONE section named Layers, and no Library panel exists
  anywhere in the product
- WHEN a row has no template THEN its verb buttons are present and DISABLED (never absent, never
  enabled-and-rejecting)
- WHEN the operator uses a row's Load THEN one action imports the `.vcg` AND loads it onto that
  row's exact layer
- WHEN an item is loaded THEN it appears on its own row and nothing is appended to any list below
- WHEN the candidate layers are configured THEN that happens in Settings, not on the row

**Notes:** Implemented in R-028 part B (`dev-r028-b`): `features/layers/LayersPanel.tsx` +
`LayerRow.tsx`, with `LibraryPanel`, `StackPanel`, `StackRow`, `FixedLayersPanel` and `FixedRow`
DELETED. Template REMOVAL was re-homed into the template picker dialog — it had no other surface
once the Library panel went, and losing a shipped capability (R-005) silently would have been
worse. Settings-side candidate-layer editing is the existing bank config modal, reached from the
Layers header. See `openspec/changes/runtime-unified-layer-rows/DEBT.md` for what part B left
owed (E2E suite, hardware pass).

⭐ **ALL EIGHT POINTS VERIFIED TRUE AT `ec65480`, point by point, in
`openspec/changes/operator-surface/design.md` `§0.3`** — designed 2026-08-15 alongside
[[R-017]] / [[R-021]] / [[R-028]] / [[R-032]] / [[R-033]] as ONE surface. Seven of the eight rest
on files with ZERO commits since `2a44247`; the eighth (point 7, verbs on the row) rests on
`layerRowActions.ts`, which changed three times, so it was re-read rather than assumed — the
verb declaration's SHAPE rule is intact, with two conditional MENU entries added beside it and
the six-button block untouched.

Point 8 is not merely satisfied but ARGUED in code, at the exact place a later reader would undo
it (`layerRowActions.ts`, "THE SHAPE NEVER CHANGES"), including the NEXT case the owner caught in
review — a verb that vanished when a single-step template landed and shifted its neighbours under
the operator's finger.

**Point 2's cost is PAID, not pending** — this was the open worry, and the recon closes it. What
was deleted is the PANEL. The template REGISTRY survives with six working consumers, enumerated
in `§0.3`: `useTemplatePicker` (list / remove / import), the Inspector (`templates.get` for the
field schema), `useTemplateIndex` → the row's template label, `PreviewPanel` and `RehearsalStage`
(`templates.html`), `SourcesModal` (Live Source plate assignments) and `fixedSlotLoad`. R-005's
remove-a-template — which had no other surface once the panel went — was re-homed into the picker
rather than lost. **The one residual question is `design.md` `§1`:** whether "the Library is
DELETED" extends to the template PICKER dialog, the last surface still showing a LIST of
templates. Recommended answer is that it stays (a list reached inside one action is a step, not a
panel), and the cost of the alternative is spelled out there.

This item is a candidate for `[x]` on the recon alone, once `§1` resolves.

## [~] R-032 — a PLAYOUT tab: see and clear what the playout system has on the reserved layers ⟨priority: high⟩

**What:** A second tab beside Layers, listing the DECLARED reserved (playout-owned) layers and
what is on each. When something is present on a reserved layer a **yellow indicator appears on
the tab** so the operator knows without opening it. Opening the tab lists the occupants and
allows clearing — individually and all at once. **This REVERSES [[R-028]] task 5.3's "playout
rows offer NO operator verbs"**: the main Layers list still offers none, but this tab does.
**Why (the owner's reasoning, which IS the specification):** the original rule against clearing
layers that are not ours existed to prevent accidentally killing the antenna layer itself, or a
live channel. Now that the graphics layers are declared in advance, even a graphic the playout
system put on 60–69 is something the operator should be able to see and clear.
**Acceptance:**

- WHEN something is on a declared playout layer THEN a yellow indicator appears on the tab, and
  opening it lists every reserved layer with what is observed on it
- WHEN an occupant is an `html` producer THEN a clear is offered, individually and via clear-all
- WHEN an occupant is ANY other producer kind (video, route, decklink, unrecognised) THEN NO
  clear control is offered at all and the row says why — the bridge refuses it independently
- WHEN a layer's occupancy cannot be verified THEN it reads as UNKNOWN in its own right (never as
  empty), and no clear is offered
- WHEN clear-all is invoked THEN it is confirm-gated, names how many and WHICH layers, states
  plainly that these are not our layers, and EXCLUDES every non-html and unverifiable occupant
- WHEN the R-009 orphan sweep runs THEN reserved layers are still excluded from it, and
  `layers.clear` still refuses them — automatic paths never touch these layers

**Notes:** The three constraints are not optional and are what make the reversal safe: **(1)
automatic never, deliberate yes** — part A's sweep exclusion and `layers.clear` refusal stand
UNCHANGED; this is a separate channel (`playoutLayers.clear`) reachable only from a labelled tab
the operator opens on purpose. **(2) html only** — the reservation is a claim about who owns the
LAYER, never about what is on it; a video landing there (including by the playout operator's own
mistake) is exactly the antenna/live-channel accident the reservation exists to prevent. **(3)
unknown is not empty** — fail closed, as [[R-028]]'s untick refusal and task 3.3 already do.
**The kind gate's boundary, stated honestly:** it guarantees "never a non-graphic". It does NOT
guarantee "never something important" — an html producer on a playout layer may well be the
station's own on-air graphics package, and clearing it takes real graphics off air. That is
accepted and intended; the wording must not imply a stronger promise. **Premise verified on the
station's running CasparCG 2.3.2** (R-028 task 1.3's recon, finally run): producer kind IS legible
for layers this bridge did not create — four foreign `html` producers observed via both the OSC
tap and AMCP `INFO` — and the occupancy tap stores the kind verbatim with no defaulting, so a
non-html producer cannot be misread as html. Still owed: observing the NEGATIVE case (a video on a
reserved layer) on hardware. Implemented in R-028 part B.

⭐ **EVERY ACCEPTANCE BULLET VERIFIED TRUE AT `ec65480`, bullet by bullet, in
`openspec/changes/operator-surface/design.md` `§0.4`** — designed 2026-08-15 alongside
[[R-017]] / [[R-021]] / [[R-028]] / [[R-031]] / [[R-033]] as ONE surface. `PlayoutPanel.tsx`,
`playoutOccupancy.ts` and `shared-ipc/channels/playoutLayers.ts` are all byte-identical since
`2a44247`, so this section was confirmed by tree hash plus a re-read of the badge condition in
`LayersPanel.tsx` (which did change, for an unrelated reason).

The yellow indicator is a `badge: { tone: 'warn' }` on the PLAYOUT tab, and it is correct on the
hard case: it fires on `kind === 'producer'` ONLY, so an `unknown` never raises it — the absence
of a claim is not a claim — and `linkDown` masks it, because a frozen snapshot cannot back a
warning. **The R-028 `§5.3` reversal is quoted VERBATIM in two places in the tree**
(`PlayoutPanel.tsx`'s module doc and `packages/shared-ipc/src/channels/playoutLayers.ts`), the
owner's reasoning intact, with the honest limit beside it in both — `html` means "not a video
feed", never "unimportant".

**ONE GAP, and it is a collision with [[R-033]] rather than a defect in this item
(`design.md` `§0.9` C5 → `§3`):** the PLAYOUT tab's rows are laid out with
`gridTemplateColumns: 'auto 1fr auto'`, the exact `auto`-sizing pattern `layerTable.ts` exists to
replace, and they have no sticky header and no density ladder. R-033's rigid-grid rule governs
the LAYERS tab and never reached the tab one click away — the tab an operator opens when ANOTHER
system's graphic is on air, which is where a surprise is least welcome. One rule, applied to one
of two surfaces.

**Checked and clean:** the tab does NOT list Live Source layers. It reads `playoutLayers.state`,
which is the declared RESERVED set only; there is no `liveLayers()` accessor in the tree. The
exposure is FUTURE and its mechanism is named in `§0.8` — declaring Live Source layers by adding
them to `reservedLayers` would put ownership class three into class two's surface.

This item is a candidate for `[x]` once `§3` resolves.

## [ ] R-033 — the Layers surface as a table: neutral controls, state carried by icon, channel as the outer axis ⟨priority: high⟩

**What:** The owner's visual review of the R-028 part B surface, filed because it was given in
chat and would otherwise be lost. Twelve items: (1) **row number** 1..n is the primary
identifier, left-aligned, with the REAL layer number kept on the row as a small fixed-width
secondary; (2) **alias is the row title**, template name and description beneath it; (3) a rigid
column grid — nothing moves horizontally when any text changes length, ellipsis inside the
column; (4) **channel tabs as the OUTER axis**, LAYERS/PLAYOUT inside a channel (one channel for
now, assume channel 1); (5) graceful degradation under panel drag — verbs collapse to icon-only,
text truncates, the row never wraps, no horizontal scrollbar; (6) **one tooltip mechanism**
inherited by default, matching the Designer; (7) **PGM/Preview reserved now** as labelled
not-connected panels, resizable and fullscreen-able; (8) the Configure modal scales to the
configured layer count and scrolls; (9) the **whole row is the click target**, edge to edge,
controls excepted; (10) **neutral buttons, colour on hover only** — row state carried by a large
coloured icon; (11) a real **table with a sticky header** plus icon-only verbs; (12) the
**fullscreen affordance as a property of the panel primitive**, so every panel has it.
**Why:** the reference is Cinegy's CG panel. The through-line is that in a control room the one
question that must be answerable at a glance is _what is on air_ — and today five competing
button colours per row leave that question nowhere to shout from. Making the controls neutral
gives the state hues back their meaning.
**Acceptance:**

- WHEN any row's alias, template name or state text changes length THEN no other element on any
  row moves horizontally
- WHEN the operator clicks anywhere on a row except a control THEN that row is selected —
  including the extreme left edge, and including empty rows
- WHEN a button is hovered THEN its treatment comes from OUTSIDE the state hues (or is a
  brightness/elevation change) — hovering PLAY must never flash the red that means ON AIR
- WHEN a row is disabled versus enabled THEN the two are obviously different on the dark
  background at a glance, without colour doing the work
- WHEN a row state is shown THEN icon AND colour distinguish it — on air, cued, empty, error and
  unknown are each distinct, and `unknown` never reads as `empty`
- WHEN the panel is dragged narrow THEN columns drop in the order description → template name →
  layer number; the verb columns NEVER drop, the row never wraps, and no horizontal scrolling is
  needed to reach a control
- WHEN a verb is icon-only THEN a visible column header names it, it keeps an `aria-label`, and
  it keeps a hover tooltip — three complementary channels, not one substituting for another
- WHEN the hit target is measured under a dense table THEN it still meets the declared minimum

**Notes:** **Two items are structural and must come FIRST because retrofitting them is
expensive.** (a) Channel is the OUTER tab level with LAYERS/PLAYOUT inside it — "Channel 1 |
Channel 2 | Playout" in one strip is ambiguous about whose playout it means, and the reservation
is per-channel so the yellow indicator must be attributable to a channel; invisible at one
channel, a correctness bug at two. (b) Fullscreen and tooltips belong to a shared panel/control
primitive, so PGM, Preview and anything added later inherit them instead of being hand-wired and
missed. Also: item 10's "destructive stays neutral" is deliberate and must not be
"fixed" back to a red REMOVE — the confirm gate is what protects that action, and red is
reserved for air. Item 11's icon-only verbs are only safe BECAUSE the sticky header carries the
label; do not ship one without the other. **Open config question for the owner, not for CC:** the
candidate ceiling is currently four layers (70–73) while R-028's design records 70–99 as
available — if the demo needs more than four simultaneous rows that is a config decision to take
before the demo. Filed from `dev-r028-b2`; see `openspec/changes/runtime-unified-layer-rows/DEBT.md`.

⭐ **TEN OF TWELVE POINTS ARE ALREADY TRUE AT `ec65480`; TWO WERE SUPERSEDED; TWO REAL GAPS
REMAIN.** Point-by-point citations in `openspec/changes/operator-surface/design.md` `§0.5` —
designed 2026-08-15 alongside [[R-017]] / [[R-021]] / [[R-028]] / [[R-031]] / [[R-032]] as ONE
surface. **This item reads as unbuilt and is mostly built**, which is exactly what filing a
visual review from chat produces.

**TRUE:** 3 (`layerTable.ts` — every column a fixed px width or an explicit `minmax(floor, Nfr)`,
never `auto`), 4 (`ChannelScope` wraps the whole workspace; LAYERS/PLAYOUT nest inside), 5
(`resolveDensity` / `minWidthFor`, three densities, the verb block never drops), 6
(`ui/Tooltip.tsx` — delegated off any `title`, ported from the Designer's `InputTooltip`), 7
(`MonitorStrip`, resizable, fullscreen-able), 8 (88vh, scrolling body), 9 (`role="button"` on the
row, controls excluded via `closest(...)`, keyboard parity), 10 (`--r-verb-*` hover fills; **and
its hardest half — disabled vs enabled legible without colour — is done by SHAPE**:
`.cg-btn--verb:disabled` drops fill AND border, so enabled is a raised chip and disabled a bare
dimmed glyph), 11's icon-only verbs under a sticky header that names each, and 12
(`ui/Panel.tsx` — which is how the Inspector finally got one). Every one of those files has ZERO
commits since `2a44247`, so the confirmation is a tree-hash comparison plus a read, not a
re-assertion.

**SUPERSEDED by a later owner decision recorded in `layerTable.ts` — now `design.md` `§2`:**
point 1's real-layer-number secondary and point 2's description were removed as COLUMNS; both
facts moved to tooltips (the row's own `title`/`aria-label`, and the state cell's tooltip) and to
the Inspector. 🔴 **Point 1's supersession collides with a SHIPPED [[R-028]] acceptance bullet** —
_"WHEN any row is displayed THEN its REAL CasparCG layer number is visible … an operator may need
it to clear that layer by hand"_ — and "visible" is not "reachable by hovering", in precisely the
scenario that bullet names. Three sources, two answers: whichever way `§2` resolves, R-028's
acceptance text must move, because shipping against an unmet criterion is worse than either
answer.

**GAPS:** (a) point 11's "a real table" is true visually and FALSE semantically —
`LayerTableHeader.tsx` carries `role="row"` with **no table-role ancestor** (an orphan role) and
the body rows carry `role="button"`, so no table structure reaches assistive technology and the
header words are announced as loose text rather than as the column headers of the glyphs beneath
them. That matters more here than on an ordinary table: the header word is the third channel that
retires the icon-only misread, and this product's STOP and CLEAR are inverted from the reference
product's. (b) point 3's rigid grid never reached the PLAYOUT tab (see [[R-032]]). **Both land in
ONE commit** — the only hard coupling in that design's landing order — because doing either first
means the ARIA roles get written twice or written for one table and immediately extended.

## [~] R-029 — cueing a graphic puts its audio on air before the operator takes it ⟨priority: high⟩ — CONTAINMENT LANDED 2026-08-14 in `openspec/changes/live-source-multibox/` (task 6.5a); the HEAD bullet is NOT discharged and this item stays `[~]` for it alone, see below

**What:** Make template audio start at the **take**, not at the **cue**. Today `CG ADD` with no
`PLAY` already produces audio on the channel, so an operator preparing a graphic is heard on air
while the graphic itself is still hidden. Decide and implement the containment; the three
candidate mechanisms are recorded below and **none is chosen yet**.
**Why:** Cue-then-take is the core operator gesture — the whole point of loading ahead is that
nothing reaches air until the take. Audio that ignores that boundary makes cueing unsafe, which
in practice means operators stop cueing and start taking blind. It also lands directly on
[[C-019]]: authoring audio into templates ships this defect to every template that has sound, so
this is an INPUT to that item, not a follow-up to it.
**Acceptance:**

- WHEN a template carrying audio is cued (`CG ADD`, not yet played) THEN nothing from it is
  audible on the channel output
- WHEN that cued item is then taken (`PLAY`) THEN its audio is audible, from the start of the
  audio — containment must not eat the head
- WHEN the containment mechanism is chosen THEN this item records WHICH mechanism, and states
  in words which command sources it does NOT cover
- WHEN the template-side option is part of the chosen mechanism THEN it is enforced at
  export/validate time, not left to authoring convention

**Evidence:** measured by the [[C-018]] recon at **0.24 s after `CG ADD`**, while the page was
still stage-loaded and hidden — `/channel/1/mixer/audio/volume` nonzero with no `PLAY` sent.
Confirmed by ear at the box on **2026-07-28** during the same owner checklist that confirmed
audible audio and working `MIXER VOLUME` (see [[C-018]]'s owner-checklist results). This is
2.5.0 behaviour and it is a direct consequence of the fix C-018 wants: on 2.3.x template audio
never reached the channel at all, so the defect could not exist there.

**LANDED 2026-08-14 (task 6.5/6.5a).** The mute is emitted in `#sendAdd` — the SINGLE `CG ADD` emit
chokepoint — so all four of its callers are covered by one implementation rather than by three
remembered guards, and `live-add-mute.integration.test.ts` pins each site individually **on the AMCP
trace**. A mute that FAILS does not proceed to the ADD (`add-mute-failed`): the mute is not a
courtesy step around the load, it is the condition under which loading is safe.

**MECHANISM CHOSEN 2026-08-08 — option 2, bridge-side, inside `live-source-multibox`.** The owner
folded this item, [[R-042]] and [[B-121]] into one wave (`live-source-multibox` design.md §7 and
§12.4): **every producer the bridge creates is created muted; audio is raised only by an explicit,
recorded intent naming the layer.** For `CG ADD` the `MIXER … VOLUME 0` lands **BEFORE the ADD** on
the wire (an ADD-then-mute is the same leak, shorter — [[R-042]]). The unmute is not newly built:
`take()` already re-asserts `INTENDED_VOLUME` unconditionally on every take
(`caspar-runtime.ts:1597-1601`), and that re-assert IS the explicit intent.

**Command sources it does NOT cover, stated as this item's third acceptance bullet requires:** the
company's PLAYOUT system sends `CG ADD` / `PLAY` to CasparCG directly, on layers this bridge never
touches. Nothing bridge-side can mute those, and no template-side convention binds a template we did
not author. That is option 3's gap and it remains open by construction.

🔴 **NOT DISCHARGED — the second acceptance bullet, the head.** _"WHEN that cued item is then
taken THEN its audio is audible, from the start of the audio — containment must not eat the head."_
A bridge-side mute cannot deliver this and `live-source-multibox` does not claim it: on 2.5.0 the
audio is **already running** at `CG ADD` (that is the defect), so a mute held from ADD to take
unmutes **mid-stream** — the head is eaten by however long the operator cued ahead. Closing it needs
**option 1**, gating audio on the template's own `play()` lifecycle and **enforcing that at
export/validate time**, which is a `@cg/template-runtime` + exporter change and is deliberately out
of `live-source-multibox`'s scope. **This item therefore stays `[~]` carrying exactly that residual**
— read the `[~]` as "the leak is contained", never as "the audio question is answered".

**Containment options — recorded, NONE chosen:**

1. **Template-side** — gate audio on the template's own play lifecycle rather than on load
   (start on `play()`, not on DOM/stage load). This is the RIGHT fix in the sense that the
   template is where the lifecycle actually lives, and it is the only option that survives any
   command source. But it binds **only templates we author**, so it is worth nothing as a
   convention: it must be **ENFORCED at export/validate time** — a template that starts audio
   on load fails to export — or it will hold until the first template authored elsewhere.
2. **Runtime/bridge-side** — `MIXER <layer> VOLUME 0` on ADD, restore on PLAY. **Technically
   confirmed to work** (the same MIXER control validated in C-018's checklist). Covers every
   template regardless of who authored it, but only for commands **we** send.
3. **Neither option covers the PLAYOUT system**, which sends `CG ADD`/`PLAY` directly from
   outside our code — the three-writers finding in [[R-028]]'s design
   (`openspec/changes/runtime-unified-layer-rows/design.md`). A graphic cued by the playout
   system carries whatever the template does on load, so option 1's export gate is the only one
   that reaches it — and only for templates that went through our exporter.

**Notes:** Filed from the C-018 hardware pass; no code rides this item yet. Sequencing matters
more than usual: if [[C-019]] ships template audio before this is decided, every audio template
authored in the meantime bakes in whichever behaviour the exporter allowed at the time.

## [ ] R-030 — output placement must know the channel raster ⟨priority: medium⟩ — the raster is REPORTED, not set: `Station setup ▸ Channel` shows it read-only beside Outputs (`STATION-CHROME-01` §4, 2026-09-07). `STATION-SETUP-02` briefly gave `channelSettings.set` its first UI and the owner’s response was «I don’t know what this is for»; the facts agreed — the configured value reaches AIR through the served URL’s `?cw=&ch=`, and both the page and the console can already derive it from the server. ⚠ ONE GAP IS OPEN: the stored raster defaults to 1920×1080 and only a writer changes it, so a non-1080 install now shows a standing mismatch with no in-console remedy. The fix belongs in the bridge — adopt `observed` when the verdict is `mismatch` and the mode was readable, one change in `channel-settings-store.ts`

**What:** Give play-out placement the real channel geometry, and scale the stage to it. R-011's
"author small, place anywhere" is already implemented — but against a **hardcoded 1920×1080
output frame**, so on any other channel raster the anchors are computed against the wrong frame
and the scene overflows. The approach is DECIDED (below): keep 1920×1080 as the reference frame
and apply one uniform scale at play-out.
**Why:** The [[C-018]] recon hit exactly this — the rebuilt 2.5.0 config is stock **720p5000**
while the plant runs **1080i5000**, and a 1920×1080 scene overflowed the 720p channel. It was
worked around with `CG 1-10 INVOKE 0 "scrollTo(0,360)"`, which is a diagnostic trick, not
something that can be on air. Any channel-format decision — and the 2.5.0 cutover forces one —
currently changes where every graphic lands.
**Acceptance:**

- WHEN a scene plays on a 1920×1080 channel THEN the output is pixel-identical to today
  (`scale` = 1 — the no-regression bullet)
- WHEN a scene plays on a 1280×720 channel THEN the stage root is uniformly scaled and every
  anchor and offset lands proportionally correct, with no overflow and no `scrollTo` workaround
- WHEN the bridge supplies channel geometry as a query parameter THEN that is used; WHEN it is
  absent THEN `window.innerWidth`/`innerHeight`; WHEN neither is available THEN 1920×1080
- WHEN the channel is not 16:9 THEN the `min()` rule letterboxes rather than distorting
- WHEN the Designer preview renders THEN it still never calls the placement path — the author
  keeps seeing the comp at its own resolution

**What already exists** (`packages/template-runtime/src/position.ts`): a scene is built at its
own `scene.resolution` and translated onto the output frame by one of nine anchors, with the
operator override arriving as a bridge-appended query. The Designer preview never calls it, so
placement is output-only **by construction**.

> **PROSE CORRECTED 2026-08-02 — the paragraph that stood here described code that no longer
> exists.** It read: "`OUTPUT_FRAME` is hardcoded `{ width: 1920, height: 1080 }` at
> `position.ts:25`, and `applyOutputPosition` force-sizes `html`/`body` to it at
> `position.ts:110-111`." **`OUTPUT_FRAME` no longer exists anywhere in the code.** The two roles
> it used to conflate are now separate and separately named:
>
> - **`REFERENCE_FRAME`** (`position.ts:41`) — the authored coordinate space, deliberately a
>   constant 1920×1080. This is the reference the author sees, exactly as the DECIDED approach
>   below requires, and a test pins it (`tests/output-position.test.ts:232`).
> - **`resolveChannelRaster`** (`position.ts:153`) — the OUTPUT raster, resolved per channel.
>   `applyOutputPosition` calls it (`position.ts:260`), derives `outputScale` / `outputLetterbox`
>   (`:261`–`:262`), and sizes `html`/`body` to the **channel** raster (`:275`–`:276`).
>
> The rename was the point, not cosmetic: the old name asserted "output" while holding a constant,
> which is what made it a lie on any non-1080 channel. The seam described below did get supplied —
> the bridge reads `#channelSettings.rasterFor(slot.channel)` and appends `cw`/`ch` to the served
> URL (`tools/caspar-bridge/src/caspar-runtime.ts:3689`). This item stays `[ ]` because of the
> unmet acceptance recorded at the foot of this entry, not because nothing landed.

**DECIDED approach:**

- The **reference frame stays 1920×1080**; scene coordinates keep being authored against it.
  Nothing in the Designer, the schema or any existing document changes meaning.
- At play-out apply **ONE uniform `scale = min(channelW/refW, channelH/refH)`** to the stage
  root. Every existing anchor and offset calculation then stays correct **unchanged** — this is
  the reason for choosing scale over any coordinate rework.
- **Reflow is REJECTED**, and the reason is recorded so it is not reproposed: keyframes are
  authored in pixels, and line breaking and kerning are relative to authored boxes. Reflowing
  makes on-air output non-deterministic and breaks preview-equals-air — the property the whole
  placement design is built to preserve.
- **Channel geometry source, in order:** an explicit bridge query parameter; else
  `window.innerWidth`/`innerHeight`; else the 1920×1080 fallback.
- **Non-16:9 channels letterbox** under the `min()` rule — a known edge case, not a blocker.
  This plant is 16:9 throughout.

**Notes:** Filed from the C-018 recon; the approach is decided but no code rides this item yet.

**UNMET ACCEPTANCE — measured 2026-08-02, and this is why the item stays `[ ]`.** The third
acceptance bullet above specifies a three-source chain: _"WHEN the bridge supplies channel
geometry as a query parameter THEN that is used; WHEN it is absent THEN
`window.innerWidth`/`innerHeight`; WHEN neither is available THEN 1920×1080."_ Sources 1 and 3
work. **Source 2 can never run.**

The bridge appends `cw`/`ch` **unconditionally** — `caspar-runtime.ts:3689`, whose own comment
states the query "is never empty" because `rasterFor` falls back to the reference frame for an
unconfigured channel. `resolveChannelRaster` (`position.ts:153`) tries the query first and returns
on a hit (`:154`–`:155`), so the `window.innerWidth` branch (`:156`–`:158`) is unreachable in the
shipped product. It is exercised only by tests that pass an empty search string
(`tests/output-position.test.ts:145`).

**Why it matters, stated without overstating it.** Source 2 is the only source that would measure
what CasparCG's CEF _actually_ sized the page to, so it is the branch that would self-correct a
channel whose configured raster is wrong. Today an unconfigured channel is placed against
1920×1080 and the reading that could contradict it is never consulted on the placement path. The
mitigation is real and separate: `RasterMismatchBanner` compares the configured claim against
`INFO <channel>`, and because `ChannelSettingsStore.hydrate` back-fills every DECLARED channel
with the 1920×1080 default (`channel-settings-store.ts:106`), a declared-but-unconfigured 720p
channel does produce a `mismatch` and the banner does fire. The gap that remains is a channel
whose mode `INFO` cannot read: the verdict is `unreadable`, the banner stays silent **by design**,
and placement silently uses 1920×1080.

⚠ **AMENDED 2026-09-07 by [[B-236]] — the first half above is no longer what happens, and the
second half is now the WHOLE of the gap.** The declared-but-unconfigured 720p channel no longer
sits at a standing mismatch: the bridge ADOPTS the server's raster the moment it reads one that
contradicts config (`ChannelSettingsStore.adoptObserved`), persists it, and places against it, so
that case self-corrects and the banner clears. It had to, because `STATION-CHROME-01` §4 removed
the typed field and left the value with no writer at all. What survives unchanged is exactly the
`unreadable` channel — no raster to adopt, so nothing to correct — plus one case adoption
declines: while anything is ON AIR, because re-pointing plate geometry under a template that
already carries the old raster would pull a live plate out of its own box. **Source 2 is still
unreachable and this item's acceptance is still unmet**; adoption narrows the exposure, it does
not close R-030's own bullet.

**This is recorded as an unmet acceptance of THIS item, not as a new defect** — the behaviour it
describes is the behaviour this item was filed to deliver. Closing `R-030` means either making
source 2 reachable (append `cw`/`ch` only when a channel is genuinely configured) or amending the
acceptance to drop a source the design does not want — a decision, not a bug fix.

## [~] R-034 — the delimiter list is CONFIGURABLE in settings, not hard-coded in the control ⟨priority: medium⟩ — FIXED and on `dev`: `openspec/changes/runtime-from-file-persistence/` (20/21 tasks), authored together with [[B-113]] because they are two defects in the same control. Gated on the SAME single remaining task 6.2 — an owner browser check on a Chromium that does not auto-grant — which is a File System Access question, not a delimiter one; one owner pass closes both items

**What:** the five delimiters offered under a list field are a hard-coded array in
`fromFileContent.ts` (`DELIMITER_SUGGESTIONS`). The owner asked for a section in settings where
the list can be added to and removed from, so a station whose source files use a separator nobody
anticipated can add it once rather than hand-typing it on every field, every session.

Pairs with [[B-113]], which makes the control a proper picker: once the operator cannot type a
delimiter inline, the configured list becomes the ONLY way to introduce one, so it must be
editable somewhere.

**Why:** the current list is a guess at what Persian broadcast source files use. It is right often
enough to look finished and wrong often enough to matter, and the cost of being wrong is an
operator retyping an escape sequence under time pressure. Configuration moves that cost to a
one-time setup step.

**Acceptance:**

- Settings offers a section listing the configured delimiters, each with the label the picker
  shows and the character(s) it splits on.
- A delimiter can be added, with a label, and appears in the field picker immediately.
- A delimiter can be removed, and disappears from the picker immediately.
- The list persists across a page refresh.
- Removing a delimiter that a field is currently using does not silently change that field's
  split: the field keeps splitting on what it was given.
- The list can never be emptied to nothing — a list field with split on must always have at
  least one delimiter to choose.

## [x] R-035 — a startup splash screen: the product's first frame ⟨priority: medium⟩ — shipped and archived: `openspec/changes/archive/2026-08-11-runtime-splash-screen/` (living spec `runtime-ui`). The Linux `gate:e2e` this UI change owed is DISCHARGED — <https://github.com/yasermostafaee/cg/actions/runs/31252541925>, commit `a344cd2`, run `conclusion: success`, `E2E (Playwright)` job conclusion `success` (it RAN); `splash.spec.ts` all 6 passed on Linux. The change's three remaining deferrals were RESCOPED OUT rather than done — they were never its scope: the placeholder brand → [[R-050]], the in-app about/version surface → [[R-051]], and the CDN font → folded into [[P-001]], which IS that fix, not filed as a duplicate

<!-- change: openspec/changes/archive/2026-08-11-runtime-splash-screen/ -->

<!-- Filed as R-031 by a session reading this file ON `main`, where R-030 was the highest in
     use; `dev` already held R-031 (the operator surface) in an unmerged fast-mode edit that
     `main` could not see, so the `origin/main` merge produced two R-031 entries. Renumbered
     to R-035 (the first free number above `dev`'s R-034) because this is the newer claim and
     all of its references sit in one place. The operator-surface R-031 is unchanged. -->

**What:** Give `apps/runtime` a startup splash — APASAI / **CG CONTROL**, a phase readout and a
progress rail — that is on screen from the FIRST PAINT until the app is genuinely ready, with a
minimum hold on a cold start. It replaces the bare `Connecting to bridge…` div the entry point
renders today. The markup and its critical CSS are INLINE in `index.html` so they paint with no
bundle and no network; a tiny inline script owns the clock and exposes `window.__CG_SPLASH__`
(`phase()` / `done()`), which the React entry calls at its real boot steps.
**Why:** The Runtime boots into an unstyled `Connecting to bridge…` line, so the product's first
frame is a fragment of debug text — and it cannot be fixed by a React component, because a
component cannot appear until the bundle has parsed and `createRuntimeBridge()` has resolved,
which is precisely the window that needs covering. On an on-air tool the first frame is also the
operator's confirmation that the right application came up on the right machine, which is why the
build stamp belongs on it.
**Acceptance:**

- WHEN the page is opened THEN the splash is painted on the first frame, before any application
  JavaScript has run
- WHEN the boot reaches a real step (initializing, bridge probe, interface start) THEN the phase
  readout names that step and both the rail and percentage follow completed phases
- WHEN boot completes THEN progress reaches 100% and the splash immediately starts a short
  nonblocking fade. P-078 supersedes the cold and warm minimum holds.
- WHEN 20000 ms have elapsed since first paint THEN the splash dismisses regardless of boot state,
  and the app shows its own DISCONNECTED / error surface
- WHEN the bridge resolves to any of `live` / `offline-mock` / `disconnected` AND the app shell has
  made its first React commit THEN boot counts as done — snapshot pulls (stack / health / lock) are
  NOT part of the gate
- WHEN `window.__CG_SPLASH_DISABLED__` is set before app JS THEN the splash does not appear and boot
  is not delayed
- WHEN `prefers-reduced-motion: reduce` is set THEN the splash renders with no entrance animation
  and no fade

**Notes:** Company **APASAI**, product **CG CONTROL**; all splash copy is English. The real
APASAI mark is inlined in `index.html` (recoloured for a dark ground via three class hooks, never
by editing path data) — it is an auto-trace of a raster and must be replaced with the original
vector before any customer-facing release. **No red anywhere on the splash**: red is the sacred
air-state colour and decorative red is already forbidden across this UI ([[R-007]], `theme.ts`),
and the check is by hue band so coral is excluded with it — verified by a test, not merely
asserted. The chrome accent is APASAI's exact brand blue `#00AEEF`, a SPLASH-LOCAL value: the
app's own `--r-accent` sky is unchanged, which a test also pins. This is a display gate
layered ON TOP of the connection model — `createRuntimeBridge`, `WebSocketRuntime` and
`MockRuntime` are unchanged, and the live / offline-mock / disconnected tri-state, the
refuse-while-disconnected contract and the NOT CONNECTED / TEST MODE banners all stay as they are.
The 20 s ceiling is the safety property: a stuck splash on an on-air tool means the operator has no
door into the application at all. The test bypass is an init-script global and deliberately NOT a
URL query parameter — a query parameter is a door an operator can reach by bookmark or typo.

## [ ] R-036 — a version/shape marker on the persisted bridge configs ⟨priority: medium⟩

**What:** give the persisted bridge configuration files a marker that lets the bridge tell a
current file from one written under an older decision, and say so at boot.

**A SECOND SURFACE with the same concern, filed 2026-08-10:** [[C-022]] serves the installation's
live source list over HTTP for the plant's playout client to read. There the ambiguity is one hop
further out — a playout client must be able to tell _"this bridge does not have the feature"_ from
_"this installation has no sources"_ — so that endpoint carries a version or shape marker for the
same reason this item gives one to the files. Cross-referenced rather than merged: the mechanisms
differ (a file field vs. a response field) even though the failure they prevent is identical.

**Why:** the incident that prompted this was an office machine booting on a `count: 4` fixed-layer
bank written before the bank decision changed. Nothing was corrupt; the file was simply older than
the intent. The cheap half already shipped — the CLI prints the bank in force **and its source** at
every boot, so "which bank am I on, and why" is answerable without opening a file. **That reports;
it does not detect.**

**Costed and deliberately not built — the cost is in the design, not the field.** A
`schemaVersion` on `FixedLayerBankSchema` is the easy 10%. The other 90% is deciding what
**stale** means: the office file was schema-VALID, so a shape-drift marker would have said nothing
about the very file that caused the incident. Catching that case needs a written-at stamp compared
against a decision-changed-at constant the codebase must then carry and maintain — a different and
more invasive design than "add a version number".

**Acceptance:**

- A persisted config written before a decision change is distinguishable at boot from one written
  after it.
- The boot output says which it is, in words an operator can act on.
- A config the bridge cannot interpret degrades to a stated default rather than refusing to boot.

**DESIGN-FIRST — implementation needs an OpenSpec change before code.** It adds a field to a
persisted schema and defines what staleness means across bridge restarts, which is a migration and
a contract between the bridge and every config it has already written. Filed now so the debt is
recorded; the design is authored when the work starts.

**Notes:** do NOT ship a bare `schemaVersion` and call this done — that is the 10% that would not
have caught the reported incident. Source: `DEBT.md:195`.

## [x] R-037 — the sequence item heading is technical, and the fix is a schema decision rather than a restyle ⟨priority: medium⟩ — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q22): **(a)** — sequence-item field headings read "`<composition> — item N`", with a short stub only when two still collide; done together with R-040.
— **Closed in code (DESIGNER-FIX-02, FULL lane — a `@cg/shared-schema` + GDD + `TemplateInfo` change, so
NOT the FAST lane the prompt guessed).** `aggregateCompositionFields` labels a composition item
`<composition> — item N` (`sequenceItemHeading`) and carries `labelParts` (an optional field on
`CompositionFieldGroupSchema`); CG Control's Inspector and the Designer's preview form render each
name in its own `<bdi>`; the GDD carries the joined text. The heading's `text-transform: uppercase`
in CG Control is gone, as this item's note asked. Piece 2 (the `Split on delimiter` row's
alignment) was not touched. A template must be re-imported (`C-034`) for CG Control to show the new
heading. Tests: `composition-fields.test.ts`, `inspector.groupHeading.dom.test.ts`, e2e
`sequence-composition-item-fields.spec.ts`.

**What:** the remainder of `dev-b6-inspector-finish`, which landed seven of nine. Two pieces are
open and only the first is substantial:

1. **`ROTATOR — ITEM 3` reads as a constant, not as content.** The string comes from
   `sequenceItemNamespace(seq.name, index)` in `@cg/shared-schema`, where `seq.name` is the
   SEQUENCE ELEMENT's authored name. [[D-083]] already replaced the older `ROTATOR[2]` form for
   exactly this reason, so what remains is that a sequence named `ROTATOR` is itself technical.
2. **The `Split on delimiter` row's own alignment** was never separately revisited — the chip, the
   heights and the two-line gap were done to the owner's reference, that row was not.

**Why:** the Inspector heading is what the operator reads to know which item they are editing
under time pressure. A heading that shows an internal element name reads as a system label rather
than as their content.

**What is available, and why it is not a one-liner.** The COMPOSITION's authored name **is**
reachable (`child.name`, the referenced composition), but using it is a `@cg/shared-schema` change
that also moves the Designer form and the GDD — **and two items referencing the SAME composition
would then carry identical headings, which is precisely the collision D-083's index exists to
prevent.** The honest shape is probably `<composition name> — item N`.

**Acceptance:**

- A sequence item's Inspector heading names the authored content, not an internal element name.
- Two items referencing the same composition remain distinguishable from each other.
- The Designer form and the GDD move with the schema, not after it.

**DESIGN-FIRST — implementation needs an OpenSpec change before code.** It is a
`@cg/shared-schema` change with Designer and GDD ripples, not a restyle.

**Notes:** whoever takes this should also remove the `text-transform: uppercase` on the group
heading — it makes an authored `Rotator` read as a constant even after the naming is fixed.
Related: [[R-040]] is the other half of the same naming seam (two same-named sequences colliding).
Source: `DEBT.md:393` (§3) and `DEBT.md:406` (§7), inside the `dev-b6-inspector-finish` entry at
`DEBT.md:355`.

## [ ] R-038 — three clear-reason Zod enums narrow every failure to `amcp-error`, so the real code cannot ride out ⟨priority: medium⟩

**What:** `layers.clear`, `fixedLayers.clearLayer` and `playoutLayers.clear` all narrow their
failure reason to the literal `'amcp-error'` in a **Zod enum**
(`FIXED_LAYERS_CLEAR_LAYER_REASONS` and its siblings), so the real error code cannot travel to the
renderer **even though `#send` already has it**.

**Why:** the operator is told a clear failed without being told how. The wording half was already
fixed — the message is now honest ("it is not known whether…") — which was the part a
words-and-states pass could reach. The remaining half is that the channel cannot CARRY the fact,
so no amount of wording work can recover it.

**Acceptance:**

- A clear that fails with a known AMCP code reports that code to the renderer.
- A clear that fails with no known code still reports honestly, and does not manufacture one.
- The `amcp-<code>` passthrough that already works elsewhere is not weakened to accommodate this
  — it is the one place the mechanism IS known and it says so precisely.

**DESIGN-FIRST — implementation needs an OpenSpec change before code.** Widening the enums is a
`@cg/shared-ipc` change across three channels: a contract between the bridge and both renderers.

**Notes:** the honesty fix already shipped must not be "tidied" into making every failure vague —
that would trade a narrow-but-true message for a broad-but-useless one. Source: `DEBT.md:756`,
inside the `dev-offline-polish` entry at `DEBT.md:686`.

## [ ] R-039 — no E2E covers the scrub DRAG, only `arrowStep` ⟨priority: low⟩

**What:** the numeric/position inputs gained both a scrub drag and an arrow-key step. Only
`arrowStep` — the pure half — has an E2E. The drag itself lives in window pointer listeners and is
untested end to end.

**Why:** the drag is the half an operator actually uses, and it is the half that can break from a
change nowhere near the Inspector — window-level pointer handling is exactly the kind of thing a
shell or overlay change disturbs silently.

**Acceptance:**

- A Playwright spec drives the scrub drag with a `mouse.move` sequence and asserts the committed
  value.
- The existing `arrowStep` coverage is unchanged.

**Notes:** identified as worth adding at the time and not written. Source: `DEBT.md:1383`, inside
the owner UI review batch at `DEBT.md:1360`.

## [x] R-040 — two same-named sequences produce IDENTICAL Inspector headings ⟨priority: low⟩ — `openspec/changes/archive/2026-10-21-designer-fix-02/`

— owner decision 2026-10-14 (DESIGNER-DECISIONS Q22): **(a)** — sequence-item field headings read "`<composition> — item N`", with a short stub only when two still collide; done together with R-037.
— **Closed in code (DESIGNER-FIX-02):** a de-dup pass over each level's item headings adds
` · <stub>` ONLY to headings that would otherwise read the same — the sequence's name when the
colliding sequences' names differ, else the last four characters of its id. The test that asserted
the collision (`composition-fields.test.ts`, "TWO same-named sequences") now asserts the
distinction, as the acceptance asked, plus a sequence-name-stub case and a no-collision case.

**What:** a sequence composition item's display label is built from the sequence ELEMENT's name
via `sequenceItemNamespace`, so two sequences both called `Sequence`, each with an item at
position 1, both render the heading `Sequence — item 1`.

**Why:** the operator cannot tell the two apart from the Inspector. **The data is fine** — the
value keys are distinct and id-based, so nothing collides or collapses; this is purely a display
limit. It is ASSERTED rather than assumed away
(`packages/shared-schema/tests/composition-fields.test.ts`, the "TWO same-named sequences" case).

**A previous comment claimed the operator disambiguates by element. They cannot** — the element
name is not shown in the Inspector, only the label. That comment has been corrected in place to
state the real limit, so this item is the fix, not the discovery.

**Acceptance:**

- Two same-named sequences produce headings an operator can tell apart.
- The existing test is updated to assert the new distinction rather than the current collision.

**Notes:** needs a wording decision before code — what the disambiguator is (position, parent, an
index) is a UI call, not a technical one. Related: [[R-037]] is the other half of this naming seam
and touches the same `sequenceItemNamespace`; a fix for either should consider both.
Source: `DEBT.md:1420`.

⭐ **THE SAME CLASS ARRIVED ON A SECOND SURFACE 2026-08-10, AND WAS FIXED THERE — read this before
assuming one fix covers both.** The owner reported two imported TEMPLATES both rendering as `seghab`
in the Inspector heading, indistinguishable. `templateDisplayName` prefers the imported FILE name,
and two packages can arrive from files called the same thing; the `templateId` that separates them
sat on the heading's `title` attribute, which is nowhere an operator looks. Fixed in
`openspec/changes/live-source-multibox/` (task 4d): the heading carries a short id STUB, shown ONLY
when another template in the registry shares the display name — a suffix on every heading is noise on
the overwhelmingly common single-template case.

🔴 **SAME CLASS, DIFFERENT ROOT CAUSE, and the distinction is why this item stays open.** The shared
class is _a display label derived from a non-unique human name, with the unique key present but
hidden_. **This** item is `sequenceItemNamespace` colliding two same-named sequence ELEMENTS inside
ONE template's field tree; that one was two same-named TEMPLATES. Neither implementation reaches the
other, so the 4d fix does not discharge this item — but its shape (disambiguate only when ambiguous,
using the key that is already in hand) is the obvious candidate for the wording decision this item
still owes.

## [ ] R-041 — no test pins the `#`-versus-alias model: divergence, alias stability, or gap-not-renumber ⟨priority: medium⟩

**What:** three properties of the layer `#` column and the default row alias are unpinned by any
test:

1. **They can DIVERGE.** `#` is plain DISPLAY ORDER — 1 at the top of the rendered list, counting
   down. The default alias is `Layer <bankPosition>` — the layer's FIXED place in the bank,
   counting down from its highest layer, so `Layer 1` is always layer 99. With the shipped bank
   (70–99 declared, top five ticked) they read identically. **Untick 97 and the third visible row
   is `#3` while still being `Layer 4`.**
2. **Alias STABILITY.** The alias must never renumber when rows are ticked or unticked — the
   owner's explicit constraint, because "`Layer 2` would mean different rows on different days".
   Divergence is the accepted cost of that stability.
3. **Gap-not-renumber.** Hiding a row leaves a GAP in the `#` sequence rather than renumbering the
   rows past it, because a positional handle that silently renumbers is worse than none.

**Why:** two derived integers on one row disagreeing about which row it is was the hazard the
owner named directly — "fire layer 2" becomes a coin flip. The behaviour is correct today and
nothing holds it there.

**⚠ WRITE THIS FROM `DEBT.md:2621`, NOT FROM `DEBT.md:1606` — the two sources state OPPOSITE
models and one is superseded.** `DEBT.md:1606` says `#` and the default alias "are ONE number by
construction" and "cannot disagree". **That reading is SUPERSEDED.** `DEBT.md:2621` is the owner's
final resolution — it opens "after two earlier readings were superseded" — and it establishes that
they are two different questions answered separately, and that they CAN diverge.

**This matters more than the usual stale-entry note.** The live debt in both sources is the same
missing test. An item written from `:1606` would commission a test asserting "they cannot
disagree" — the superseded invariant — and a green assertion pinning the wrong model into the
suite is worse than no test at all, because it would then have to be argued down rather than
merely written.

**Acceptance:**

- A test asserts that `#` and the default alias DIVERGE on a non-contiguous ticked set (untick 97;
  the third visible row is `#3` and `Layer 4`).
- A test asserts the alias does not renumber when rows are ticked or unticked.
- A test asserts hiding a row leaves a gap in `#` rather than renumbering the rows past it.

**Notes:** related to [[R-033]] (the Layers table this lives in). Source: `DEBT.md:2621` (current
model, authoritative) and `DEBT.md:1606` (superseded reading — do NOT specify from it).

## [x] R-042 — mute-before-ADD, so LOAD can run during rehearse without a brief audible leak ⟨priority: medium — reaches air⟩ — DONE 2026-08-14, `openspec/changes/live-source-multibox/` (task 6.5b)

**What:** rehearse currently REFUSES LOAD on a rehearsing row (fail closed), because LOAD on a
cleared row is the one path that can put an UNMUTED producer under a row the UI shows as
rehearsing. The better feature is to **mute as part of the load** instead of refusing it.

**THE ORDERING CONSTRAINT, and it is the whole difficulty:** on 2.5.0 the volume must land
**BEFORE** the `CG ADD`, **not after**. A bare `CG ADD` puts the template's audio on air, so an
ADD-then-mute sequence is briefly audible on air — the exact leak the mute exists to prevent, just
shorter. An implementation that gets the order wrong looks correct in every test that does not
listen.

**Why it was deferred, recorded so the cost is not re-discovered:** it puts a new
ordering-sensitive path into the mute logic, which is the one path in this feature whose failure
mode — a graphic that reaches air with sound nobody expected, or silent when it should not be —
nobody notices until someone asks why there is no sound.

**Acceptance:**

- LOAD is permitted on a rehearsing row, and the producer it creates is muted before it can be
  heard.
- The `MIXER … VOLUME` lands before the `CG ADD` on the wire, asserted on the AMCP trace and not
  only by the absence of an error.
- A mute that fails does not proceed to the ADD.

**THE OPENSPEC CHANGE EXISTS — `openspec/changes/live-source-multibox/`, task 6.5b (2026-08-08).**
The owner folded this item, [[R-029]] and [[B-121]] into one wave, under one rule (design.md §7):
every bridge-created producer is created muted, audio raised only by explicit recorded intent. The
ordering constraint above is carried verbatim into 6.5b, including the requirement that the
`MIXER … VOLUME` be asserted **on the AMCP trace** rather than by the absence of an error. Nothing
about this item's substance changed — only its home.

**DONE 2026-08-14, and one premise of this item was already STALE when it landed.** All three
acceptance bullets hold — the `MIXER … VOLUME` precedes the `CG ADD` on the trace at every one of
the four call sites, and a failed mute refuses the load with `add-mute-failed` rather than
proceeding. But the FIRST bullet was already satisfied by a different route: **LOAD stopped
refusing a rehearsing row when it became LIST-ONLY** (`loadFixed` emits no AMCP at all), and the
guard this item describes was removed then — _"a path that cannot exist beats a guard that has to
be remembered"_. What the mute actually closes is the caller that survived: the DYNAMIC `load()`,
which still emits and never had a guard, plus `setPosition`’s re-ADD and [[B-121]]’s reconnect
re-ADD. Recorded here because the per-site tables in this item, in [[B-121]] and in the design all
name `loadFixed` as the guarded site, and all three are now wrong about it.

**DESIGN-FIRST — implementation needs an OpenSpec change before code.** The command ORDER is a
contract between the bridge and the template runtime, and it is version-dependent (2.5.0), so it
belongs in a spec rather than in a comment.

**Notes — the same seam seen from three angles, and all three should be read together:**
[[R-029]] (cueing puts a graphic's audio on air before the operator takes it) is the underlying
behaviour; [[C-019]] (audio in templates, BLOCKED BY [[C-018]]) is the CasparCG-side question; this
item is the load path. Fixing one without reading the others is how the ordering gets re-broken.
Source: `DEBT.md:1832`.

## [ ] R-043 — the APASAI mark is an auto-traced raster, not production brand artwork ⟨priority: medium⟩

**What:** `apps/runtime/brand/apasai-logo.svg` is an **auto-trace of a 114×96 raster** the owner
supplied, inlined into `index.html`. Curves are polygonised. It is faithful enough to sign a boot
screen and it is **not vector artwork** — it will show its origin at large sizes or in print.

**Why:** this is the first frame of the product and the company's own mark. Shipping a traced
approximation to a customer is a brand defect, not a rendering one, and it is invisible until the
moment it is enlarged.

**Acceptance:**

- The mark is the original vector (AI / EPS / SVG), not a trace.
- `#00AEEF` is unchanged — **it is the company's exact blue and is not ours to alter**, not for
  contrast, not for consistency, not for a theme. Only the bars and the swoosh are relit for the
  dark ground.
- The three class hooks (`.apasai-bars` / `.apasai-swoosh` / `.apasai-arc`) still exist — they are
  the contract.
- `tests/splashCss.test.ts` still passes: it asserts the inlined path data equals the file's, so
  the swap must update both.

**Why this is NOT part of [[R-035]].** R-035 is `[~]` and its acceptance is entirely about splash
BEHAVIOUR — first paint, the phase readout, completed-work percentage and dismissal at readiness.
Nothing in it specifies the mark's provenance. Replacing traced artwork with a real vector is an
asset deliverable that will outlive R-035's archive, which is why it carries its own number.

**Notes:** the swap is one file plus the inlined copy in `index.html`. **Do before any
customer-facing release.** Source: `DEBT.md:1891`.

## [ ] R-044 — the migrated dialogs have no test that they still OPEN, and `Cancel` byte-identity is asserted for only one of them ⟨priority: medium⟩

**What:** two missing assertions in the E2E suite owed by `dev-modal-primitive`, which migrated
five dialogs onto a shared `Modal`:

1. **Nothing asserts the migrated dialogs still OPEN from their real entry points.** The specs
   drive `ServerSettingsPanel` and `AuditPanel` directly. Their launchers — the status bar, the
   audit button — are unchanged and typecheck clean, but nothing pins that they still work.
2. **`Cancel` leaving state byte-identical is asserted only for the config dialog** (where the
   refusal keeps the dialog open with all 30 rows intact). The task asked for it on "at least the
   destructive ones"; the confirm dialogs' cancel path is unchanged code and was never separately
   re-asserted.

**Why:** a dialog that cannot be opened is indistinguishable from a dialog that does not exist,
and "typechecks clean" is not evidence that a launcher still fires. The `Cancel` property matters
on the destructive dialogs precisely because that is where a silent state mutation costs something.

**Acceptance:**

- Each migrated dialog is opened from its real entry point in an E2E spec, not driven directly.
- `Cancel` is asserted to leave state byte-identical on the destructive dialogs, not only the
  config dialog.

**Notes:** a Linux `gate:e2e` is owed for this work regardless of these two specs — five dialogs
changed layout, and a Windows run is not authoritative for that. Source: `DEBT.md:2088` and
`DEBT.md:2091`.

## [ ] R-045 — `AWAITING_ROW_REASON` sits with the verbs instead of in the shared `reachWording` module ⟨priority: low⟩

**What:** `AWAITING_ROW_REASON` lives in `layerRowActions` alongside the verbs, like
`MISSING_TEMPLATE_REASON`, rather than in the shared `reachWording` module where the other
operator-facing refusal wordings live.

**Why:** the drift risk is real — two surfaces saying the same refusal in two words is how an
operator comes to believe they are two different conditions. **But no second consumer exists
yet**, which is why this is `low` and not `medium`: today there is nothing to drift from.

**Acceptance:**

- If and when a second surface needs to say the `awaiting` reason, the wording moves to
  `reachWording` at that moment and both surfaces read it from there.

**Notes:** deliberately filed as a _watch_ rather than as work to schedule. Moving it now would be
speculative; moving it at the moment a second consumer appears is the rule. Source: `DEBT.md:2107`.

## [ ] R-046 — `NEXT` is offered on every sequence, including ones with no next step ⟨priority: medium⟩

**What:** the `NEXT` verb is presented on rows whose template has no multi-step capability, so the
operator is offered an action that cannot do anything.

**THE RECONCILIATION IS ALREADY MADE — write it into the acceptance or an implementer will delete
the control as dead UI.** Two shipped decisions appear to conflict: R-021 stage-2b says do not ship
a control for a capability that does not exist, while the layer-UI clause 8 says keep it and
**disable** it. **The resolution is: KEEP `NEXT`, DISABLE it, and explain why in the tooltip.**
Removing the control entirely is the reading this item exists to prevent — a verb that vanishes on
some rows and appears on others is harder to learn than one that is consistently present and
sometimes unavailable.

**THE MIGRATION DECISION IS ALSO ALREADY MADE, and it is the owner's:** the default is
**"has it"**. That preserves today's behaviour for every template already delivered. Defaulting to
"does not have it" would **silently strip a capability from templates already in the field**,
which is a behaviour change nobody asked for arriving through a schema default.

**Why:** an enabled control that does nothing teaches the operator that the console lies. A
disabled control with a reason teaches them what the template can do.

**Acceptance:**

- A row whose template declares the capability offers `NEXT` enabled, as today.
- A row whose template does not declare it shows `NEXT` **present and disabled**, with a tooltip
  saying why — never absent.
- A template that predates the field defaults to **"has it"**, so no already-delivered template
  changes behaviour.

**DESIGN-FIRST — implementation needs an OpenSpec change before code.** It adds a capability flag
to the template schema and therefore crosses Designer → `.vcg` → Runtime: a contract between three
packages plus a migration default. Filed now regardless, so the debt and both decisions above are
recorded before the design exists.

**Notes:** related to [[D-031]] (multi-step templates and a real `next()`), which is the other
direction — D-031 ADDS the capability, this item governs the control where the capability is
ABSENT. They are not the same work and neither blocks the other. Source: owner report via the
`DEBT.md` sweep (no `DEBT.md` line — reported directly).

## [ ] R-047 — the splash screen shipped, but `runtime-splash-screen`'s spec-delta was never written, so the specs describe a readout the product does not have ⟨priority: medium⟩

**What:** `openspec/changes/runtime-splash-screen/` still specifies the readout model that was
designed, not the one that shipped. The change landed and the splash is on screen; its OpenSpec
artifacts were never reconciled to it.

**Why:** the spec is the memory and the prompt is ephemeral. A change dir that describes a
different product than the one running is worse than an absent one — it reads as authoritative.
The next session to touch the splash will implement against the step counter and reintroduce
exactly what was deliberately replaced. This is also what blocks the change from being archived:
folding a spec into `openspec/specs/` that contradicts the code would publish the contradiction
into the living specs.

**The divergence, measured 2026-08-03 (the code wins, and the code is the percentage):**

| surface                                                  | says                                                                                                                                                            |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `openspec/changes/runtime-splash-screen/design.md:50`    | §5 is titled **"Three labels, a step counter — and no terminal word"**                                                                                          |
| `openspec/changes/runtime-splash-screen/design.md:54-55` | argues **against** a percentage: _"A percentage claims measured progress, and nothing here measures anything… A step counter says exactly as much as is true."_ |
| `apps/runtime/index.html:1017`                           | `var pct = Math.floor(progress * 100);`                                                                                                                         |
| `apps/runtime/index.html:1020`                           | `if (pctEl) pctEl.textContent = pct + '%';` — a **percentage**                                                                                                  |
| `apps/runtime/index.html:1016`                           | `progress = Math.max(progress, …)` — and it is **monotone**                                                                                                     |

The "no terminal word" half of §5 did survive: `index.html:1011-1012` records _"FLOOR rather than
round: a screen reading 100 while the door is still shut is the same false claim as a terminal
READY label."_ So the design's **reasoning** was carried forward into a different mechanism, while
the spec text still describes the mechanism that was dropped.

**SIZE — measured by the closing session and recorded rather than authored, which is why this is
its own item.** The reconciliation spans **four files**: `design.md` (135 lines), `proposal.md`
(68), `tasks.md` (109) and `specs/runtime-ui/spec.md` (174). The shipped model is barely
represented in any of them, so this is a re-authoring of the readout model across a design doc, a
proposal, a task list **and a capability spec** — not a small delta. Session 6 of the `DEBT.md`
sweep judged it too large to fold into a cleanup commit and declined to author it there, on the
grounds that filing a new number in the last commit of a cleanup is the anti-pattern that record
exists to name.

**Acceptance:**

- `design.md` §5 describes the **monotone floored percentage** that shipped, and the rejected step
  counter is recorded as a rejected alternative rather than as the design.
- `specs/runtime-ui/spec.md`'s scenarios assert the readout the product produces, including
  monotonicity and the absence of a terminal `READY`.
- `proposal.md` and `tasks.md` no longer describe the step counter or the placeholder brand slot.
- `pnpm openspec validate runtime-splash-screen --strict` passes, and the change is archivable —
  the fold into `openspec/specs/` would publish the shipped behaviour, not the superseded design.

**DESIGN-FIRST — this is a specification task, not a code task.** No product code changes. The
splash is shipped and is not in question here; what is owed is the written record of it. If the
reconciliation surfaces a behaviour the owner would rather change, that becomes its own item — it
does not get fixed inside this one.

**Notes:** related to [[R-035]] (the splash itself, `[~]`). This item does **not** block R-035's
delivery, which is done; it blocks its **archive**. The sweep also recorded that
`pnpm openspec validate --all --strict` was never run for the splash work (`DEBT.md:1871`) and
that a Designer-splash change dir does not exist at all (`DEBT.md:1975`) — that second one is
separate, larger, and is not folded in here. Source: `DEBT-SWEEP.md:665-672`, recorded as owed by
the sweep's closing session and left unfiled.

## [~] R-048 — swap a plate's input WHILE the template is ON AIR ⟨priority: high⟩ — ⭐ CLIENT REQUIREMENT — BUILT 2026-08-14 in [[C-015]] phase 6 (tasks 6.9–6.9f); `[~]` for ONE reason only, the unmeasured occupied-layer substitution on the production 2.5.0 (6.9a), see below

🔴 **This is a CLIENT REQUIREMENT, not a preference.** Recorded as such 2026-08-10 (owner) so a
later prioritisation pass cannot read it as a nice-to-have and defer it.

**BUILT 2026-08-14 (session AG).** A PER-ITEM override — the template's assignment and the
installation's catalog are both untouched, and it never writes back. A REPLACE, never a
clear-then-add: on failure the previous producer stays, the override is not recorded, and the row is
told. The fit re-derives in the same action, the plate's audio intent survives the swap, the override
survives a bridge restart through retention, and it is reachable in two actions from the row.

⭐ **AND IT IS NOT ONLY AN EMERGENCY AFFORDANCE.** The owner's 2026-08-14 answer to the studio-plate
question (`live-source-multibox` design.md §12.6) is that the studio's address is chosen AT THE
MOMENT OF USE — so this swap is also the ONLY mechanism by which a moment-chosen source is
addressable at all on this installation. Reading it as "nice to have in a failure" under-weights it.

🔴 **WHY IT STAYS `[~]`, and it is one thing:** whether `PLAY` on an OCCUPIED layer SUBSTITUTES the
producer rather than requiring a prior clear is **unmeasured on the production 2.5.0** (corrected
2026-08-22 — this said "the plant's 2.3.2", which is retired and must never be probed). The AMCP mock
models it as a replace, so the offline tests prove the code is self-consistent and prove nothing
about the server. Task 6.9a carries the probe; ride it with design.md §3b's `DEFER`/`COMMIT` question
and 6.3a's `CLIP` intersection probe, which are AMCP probes on the same build.

**What:** a three-plate template is on air, one input drops and its plate goes black. The operator
must be able to point **that ONE plate** at a different source, **fast**, **without taking the
graphic off air** and **without disturbing the other two plates**.

**Why THE CONFIGURATION is the WRONG lever — recorded so it is not proposed later.** The obvious
move is "point guest 2 at the spare camera" in one of the two places that configure it. Both are
wrong, and for the same two reasons. Editing the installation's SOURCE changes **every template**
that uses it; editing the template's ASSIGNMENT changes **every row carrying that template** — and
both **persist**, so an emergency substitution made at 19:58 is still in force next week.

⭐ **STATE THE LAYERING (C-015 design.md §2z / §2d), because it is what makes this item coherent:**
the template's ASSIGNMENT is the **DEFAULT** for every use of that template; this swap is the
**PER-RUN OVERRIDE** on top of it, the same shape as the existing position override — the configured
values are untouched and **only this run changes**; and the override **does NOT write back**, so an
emergency substitution can never silently become the permanent configuration.

**The mechanism, which the existing structures already support.** [[C-015]] phase 5's `#liveLayers`
ledger keys by **itemId** and holds one record per plate — `{ slot, sourceId, role, producer, fill }`
(`tools/caspar-bridge/src/live-layers.ts`). A swap **replaces `producer` on ONE record and re-issues
on that same slot**. The template's HTML is never touched, which is what makes it safe to do on air:
the graphic itself never reloads.

**Acceptance — five requirements, each with the reason it exists:**

- WHEN a plate is swapped THEN it is a **REPLACE, never a clear-then-add**: `PLAY` substitutes the
  producer in place on the occupied layer. A `CLEAR` followed by a `PLAY` that fails is exactly the
  [[B-126]] window, **arriving during an emergency** — a destructive step committed before the
  constructive one was known to succeed. WHEN the replace fails THEN the previous (black) producer
  stays and the row **says so honestly** rather than reporting a success it did not achieve.
  ⚠ **VERIFY on the production 2.5.0 that `PLAY` on an OCCUPIED layer substitutes rather than requiring
  a prior clear — do NOT assume it; record the measurement.** Run it in the same `amcp-poke` session
  as `live-source-multibox` design.md §3b's `DEFER`/`COMMIT` question.
- WHEN the substituted source carries a different format THEN **the fit recomputes automatically**,
  in the same action: crop-to-fill re-derives from the new source (design.md §3a's chain). The
  operator must not have a second step — under pressure, a second step is a step that does not
  happen.
- WHEN the operator had deliberately raised that plate's audio THEN **the swap re-applies it**.
  Every bridge-created producer is born muted (C-015 phase 6.5), and the intent belonged to the
  **PLATE**, not to the producer instance — a swap that silently mutes a guest is its own on-air
  fault.
- WHEN the operator applies the swap THEN the template's ASSIGNMENT and the installation's catalog
  are both **unchanged**, and the UI does not suggest otherwise — the override is this run's alone
- WHEN the bridge restarts THEN **the override survives**. Retention must carry it, or a momentary
  bridge blip silently reverts the plate to the **dead** source. This is the [[B-107]] / [[B-109]]
  class — retention dropping state it did not model — so it is stated as a requirement with a test,
  not left to be discovered.
- WHEN the operator needs it THEN it is **reachable in one or two actions from the row**. This is
  used under pressure, on air: it must not live in settings, behind a modal chain, or anywhere the
  operator must first find the item.

**Recorded as v2, deliberately NOT in scope:** a **pre-armed backup source** per plate. In a real
failure the operator often needs a source nobody predicted, and an **open list beats a pre-chosen
wrong one**. Revisit only if use shows otherwise.

**Also out of scope, and filed as its own thought rather than widening this item:** automatic
**DETECTION** of a dead input. The client asked for a fast SWAP; detection is a separate capability.
[[C-023]] now gives the operator an explicit live picture/sound check for one chosen input, which can
confirm the replacement source, but it neither scans every source nor detects a failure automatically.
C-023 is the operator's diagnosis tool; this item is the repair.

**Where it is implemented:** inside `openspec/changes/live-source-multibox/` **phase 6** (tasks
6.9–6.9f), cross-referenced both ways — the same pattern D-147 used to ride phase 1 rather than
opening a change of its own.

## [~] R-049 — a rehearse plate is COMPLETELY BLANK, so a live plate is indistinguishable from a broken render ⟨priority: high⟩ — depends on [[C-015]]'s assignment store

<!--
  PRIORITY RAISED medium → high, 2026-08-12. Not a re-estimate: the owner hit this
  in LIVE TESTING and reported that in CG Control's PVW you cannot tell a live
  plate exists at all. That is this item's own premise — "indistinguishable from a
  broken render" — confirmed in use rather than predicted, and a filed premise that
  has been met in operation is no longer a medium.
-->

**In progress:** `openspec/changes/rehearse-live-plate-placeholders/`. Linux `gate:e2e` DISCHARGED —
[run 31551511995](https://github.com/yasermostafaee/cg/actions/runs/31551511995) on commit
`455318b4`, `conclusion: success`, with the `E2E (Playwright)` job RUN (not skipped) and green.

**What:** in PVW, draw a labelled outline over each live plate. Show its plate and assigned source
names, and show **Crop edges** below the plate name when its effective fit is `cover`. The retained
page supplies the visible Bars, colour or picture (R-105/B-424).

**Why:** an empty region is **indistinguishable from a broken render**. The operator looking at PVW
today cannot tell whether the template is fine and the live box is simply not a browser thing, or
whether the page failed to load — and cannot tell **which source sits behind which plate**. Both
questions are answerable, and the second one is answerable **only** here.

⭐ **It does what the PAGE never could: show the ASSIGNED SOURCE'S NAME.** The exported page knows
nothing about assignments — it carries a plate identifier and nothing else, by design
(`live-source-multibox` design.md §2z: the author names plates for the LAYOUT, the installation names
sources for what they ARE). **The Runtime knows the join.** That is half the confidence problem
answered with **no frame grabs and no extra channel**.

### ⚠ This does NOT reopen §12.2, and the compatibility sentence is the point

Rehearse renders the retained exported page. The Runtime draws a transparent outline and labels on
top of it. R-105 gives that page the authored fallback, so older pages with transparent regions show
the outline over the stage background and recent pages show the chosen colour, image or Bars.

Three consequences of that, each a reason this is cheap:

- **Nothing is needed from the export path.** No `.vcg` change, no exporter change, no new metadata.
- **No third render mode is built**, and §9's `mode: 'author' | 'output'` seam **stays unused and
  available** for a real `'rehearse'` mode if one is ever wanted.
- **The data is already there.** [[C-015]] phase 2 put each plate's rect, **in scene pixels**, on
  `TemplateInfo`'s `liveSources` block (`packages/shared-ipc/src/channels/templates.ts:153`), and the
  stage already knows its own scale.

### Acceptance

- **Procedural colour bars, NOT black.** Black is indistinguishable from a real dead feed; bars say
  "placeholder". ⚠ **Reuse the Designer's author-mode bars rather than authoring a second set** —
  **found and named:** `smpteBarsGradient()` / `SMPTE_BARS` at
  `packages/template-runtime/src/scene-builder.ts:1282-1302`, the 75 %-amplitude bars phase 1 already
  built for `'author'` mode. It is a **module-local function in `@cg/template-runtime`, not
  exported**, so reuse means **exporting it** (or lifting it beside the other shared helpers) —
  a one-line widening, and the alternative is a second copy of a seven-colour table that must then be
  kept in step. It also already carries the B-066 lesson in its own comment (explicit paired gradient
  stops, because double-position stops shipped in Chromium 72 and CasparCG's CEF is baseline 71);
  a hand-written second set would very likely lose that.
- **TWO VISUALLY DISTINCT STATES, not confusable at a glance** — because they demand **different
  operator actions**:
  - **ASSIGNED** — bars, plus **the plate's name** and **the assigned source's name**.
  - **UNASSIGNED** — a **desaturated** variant, plus an explicit **"no source assigned"**.

  WHEN an operator glances at PVW THEN the two states are distinguishable **without reading the
  label**, so "this plate is fine" and "this plate will refuse the take" are never mistaken for each
  other. (An unassigned plate refuses the take — [[C-015]]'s empty-mapping acceptance — so this is the
  operator's last chance to see it before air.)

- 🔴 **UNMISTAKABLY NOT A PREVIEW — a requirement, not a styling preference.** WHEN the placeholder is
  drawn THEN an operator must **never** be able to believe PVW is showing the real picture. The page's
  browser cannot display SDI or NDI (the wall §12.2 settled); [[C-023]]'s real input check is a separate
  Bridge-relayed PVW card, never this placeholder. A placeholder that reads as a picture is worse than
  the blank region it replaces: it converts "I can't see it" into "I saw it and it was fine".
- **Geometry comes from the SAME transform the stage already uses** — the FIT scale on the iframe
  elements (`RehearsalStage.tsx:289`), not a second one derived beside it. **Deriving a second scale
  factor is how an overlay drifts off the page beneath it**, and the drift is invisible until the
  raster changes.
  ⚠ **Pin alignment with a test over at least one NON-16:9 raster.** On 16:9 the terms collapse and a
  wrong implementation gives the right answer — the same trap [[C-015]]'s task 6.2b names for the
  bridge's FILL contract test. Use a raster that pads on the other axis (e.g. `1440×1080` or
  `720×576`).

### ⭐ DECIDED 2026-08-12, owner — VISIBLE BEFORE PLAY, and it does NOT reopen [[D-087]]

Observed by the owner during implementation: the placeholders paint **as soon as PVW opens**, while
the template's own elements stay blank until **Play**. That is [[D-087]]'s **blank-until-play**
contract, which the rehearse frame inherits by rendering the exported page verbatim
(`body.cg-pending` hides the page's stage; `play()` clears it, settle re-adds it). The overlay sits
**outside** that page, so it was never subject to it. **Recorded here as a DECISION rather than
left as the side effect it started as:**

- **Visible before Play is CORRECT and is kept.** This item's own acceptance is the argument: an
  unassigned plate **REFUSES the take**, and PVW is "the operator's last chance to see it before
  air". A placeholder that appeared only after Play would be absent at exactly the moment it was
  filed to serve.
- **It does NOT reopen [[D-087]]**, for the same reason it does not reopen §12.2: **the page still
  paints nothing before Play.** `cg-pending` is a class on the PAGE's own `body`; the overlay is a
  Runtime layer composited over the frame and reaches into no document. The contract is untouched.
- **DURING play: it persists, entirely unchanged** — same box, same state, same words. **Verified,
  not assumed** (`apps/runtime/tests/e2e/pvw-live-plate-placeholder.spec.ts` drives a stand-in page
  carrying the real `cg-pending` contract and asserts the page blank → painting → blank while the
  marker never moves). Nothing about it changes appearance and nothing disappears, because the
  component takes **no lifecycle input at all**. That is the wanted behaviour rather than a gap: the
  hole is still a hole while the graphic runs, and the "never mistakable for a real incoming
  picture" requirement is **most** load-bearing exactly then — fading the marker at play would
  restore the original defect at the moment the frame most resembles air.

Pinned at both levels so it cannot drift silently: the E2E above for the real lifecycle, and
`apps/runtime/tests/livePlateOverlay.dom.test.ts` for the overlay's invariance under the transport.

### Cross-references, so neither is read as a duplicate of the other

- **[[C-023]]** (an operator-triggered live input check) answers **"is this source's picture and sound
  good"** through Playout's official preview channel and a separate PVW card. **This item answers
  "WHICH SOURCE IS WHERE"** without opening a feed. **Related, not duplicates:** the check does not
  identify every template plate, and a plate label does not prove the incoming picture is good.
- **`live-source-multibox` design.md §12.2** — see the compatibility paragraph above. The
  placeholders are drawn by the Runtime OVER the frame; the page still paints nothing, and §12.2 is
  not reopened.

**Depends on the assignment store** ([[C-015]] phase 4, shipped), because the source NAME is what
makes the placeholder worth drawing. Without it the item degrades to bars plus a plate name — still
better than blank, but it is the name that answers the operator's actual question.

## [ ] R-050 — swap the placeholder APASAI mark and brand colours for the real ones ⟨priority: low⟩

<!-- rescoped out of R-035 (runtime-splash-screen task 8.2), 2026-08-11 -->

**What:** Replace the placeholder brand on the Runtime's startup splash with the real APASAI
mark and the real brand colours.

**Why:** the splash is the product's first frame — the thing an operator sees before anything
else — and it currently carries a stand-in. `R-035` shipped the splash deliberately with a
placeholder because the real mark did not exist yet; this item is the swap, filed so the
placeholder cannot quietly become permanent by nobody remembering it was one.

**Acceptance:**

- WHEN the real mark is dropped in THEN the ONLY file that changes is
  `apps/runtime/index.html`, at the single `<svg class="cg-splash__mark">` BRAND SLOT — the
  swap point R-035 built for exactly this
- WHEN the mark is replaced THEN the `cg-splash__mark` class, the 56×56 `viewBox` and
  `aria-hidden` are preserved, so layout and accessibility are unchanged by the swap
- WHEN brand colours are applied THEN every colour is a `--r-*` token value, never a literal —
  `apps/runtime/tests/splashCss.test.ts` already enforces this and must stay green

**Notes:** the swap point being ONE documented element is R-035's deliberate design (see
`openspec/changes/archive/2026-08-11-runtime-splash-screen/DEBT.md` §2). Do not spread brand
values across the stylesheet on the way in — that is what makes the NEXT rebrand expensive.
Blocked on the owner supplying the final mark and palette; no code question is open.

## [ ] R-051 — an in-application about / version surface that reads the ONE build stamp ⟨priority: low⟩

<!-- rescoped out of R-035 (runtime-splash-screen task 8.3), 2026-08-11 -->

**What:** Give the Runtime a place inside the app — an About dialog or a status-bar readout —
where the operator can read which build they are running, without restarting to catch the
splash.

**Why:** the build stamp exists and nothing in the app reads it. `vite.config.ts` computes it
ONCE and exposes it both as the HTML the splash paints and as the `__CG_BUILD__` compile-time
global; today only the splash uses it, so the only way to answer "which build is this?" is to
reload and read a screen that dismisses itself. On a support call that is the wrong
affordance.

**Acceptance:**

- WHEN the about/version surface renders THEN it reads `__CG_BUILD__` and does NOT re-derive a
  version, a SHA or a date — 🔴 two derivations are two answers, and the whole point of the
  stamp is that what the operator reads on the first frame and what they read in the app are
  the SAME STRING
- WHEN the identity is formatted THEN it follows P-076's explicit Version / Build date labels and
  omits Revision from operator-facing copy; the diagnostic revision still comes from the one shared
  build identity, never a second derivation
- WHEN a release version or Git revision is unavailable THEN that value is omitted truthfully,
  as on the splash — `0.0.0` and `nogit` are placeholders, not available release identities

**Notes:** carries the `version` decision R-035 deferred (see
`openspec/changes/archive/2026-08-11-runtime-splash-screen/DEBT.md` §3). The Designer has the
same gap; if that surface is built too, both read their own app's `__CG_BUILD__` — one
mechanism, two call sites, never a shared re-derivation.

## [~] R-052 — one message region for every modal, enforced rather than remembered ⟨priority: medium⟩ — implemented (`e1e2d03`): `openspec/changes/runtime-modal-message-region/`; all 19 tasks ticked including the owed Linux `gate:e2e`; ARCHIVE-READY

<!-- Filed 2026-08-11 by the [~] audit. The work SHIPPED in `e1e2d03` and was fully
     specified in its change dir, but no PRD item was ever written for it — the only
     reference anywhere in docs/prd was a cross-link from the Designer counterpart
     D-148. Filed retrospectively so every open change dir resolves to exactly one
     PRD item, and so the capability is discoverable from the PRD rather than only
     from a change dir that is about to be archived. R-052 verified free against
     `dev`, `origin/main` and every file in the repo before claiming it. -->

**What:** give the Runtime's `Modal` primitive ONE message region that every dialog uses, and
make it impossible to go around:

- The region takes **DATA, not a node** — `message?: ModalMessage | ModalMessage[]` where
  `ModalMessage` is `{ role, text, detail? }` with **string** fields. There is no seam to pass
  a `style` through, so a call site cannot spell its own treatment even by accident.
- **Two roles, and the ROLE decides the treatment** — `refusal` (why it did not happen) and
  `notice` (what happened when it worked) — the same rule the action-button roles already
  follow. The treatment lives in exactly one place, `renderer/ui/Notice.tsx`.
- **A lint rule closes the placement hole** the type system cannot see: `role="alert"` inside a
  `<Modal>` subtree is banned outside `ui/`.

**Why:** the `Live sources` modal put `colors.error` (`#991B1B`) as a FOREGROUND on the modal
surface (`#111827`) — **2.13:1**, below even the 3:1 large-text floor. But the contrast number
is the symptom, not the defect. **The pattern was already solved and the new modal went around
it**: the dialog wave that introduced `Modal` gave it a message region pinned OUTSIDE the
scrolling body and immediately above the action row, precisely because _a refusal appended to
scrollable content is a refusal the operator never sees_ — he presses Apply with the list
scrolled to the top, nothing happens, and the reason is below the fold. The audit found the
pattern **half-adopted**, which is the worst state a shared rule can be in: four dialogs, four
spellings, and `Text file delimiters` rendering `<p role="alert">` as the last child of its own
scrolling body — the exact defect the region exists to prevent, in a dialog otherwise ON the
primitive.

**Acceptance:**

- WHEN any dialog that can speak renders THEN its message goes through the shared region, and a
  DOM-level census test asserts the MECHANISM rather than a colour
- WHEN a message is supplied THEN its treatment is decided by its `role`, and no call site can
  supply a style — the props carry strings only
- WHEN a developer places `role="alert"` inside a `<Modal>` subtree outside `ui/` THEN `eslint`
  FAILS, so the placement rule is enforced rather than remembered
- WHEN a validator refuses inside a genuinely scrolling dialog body THEN the message is fully
  in the viewport (`toBeInViewport({ ratio: 1 })`), asserted by an E2E that was verified RED
  against the reintroduced in-body placement
- WHEN a message carries Persian text THEN it renders `dir="auto"`

**Notes — no new colour was introduced, and that is deliberate.** `refusal` **IS**
`Candidate layers`' existing amber box, MOVED rather than redesigned; the three red spellings
were **deleted** rather than replaced, because in `theme.ts` red means error or destructive
intent and a refusal is neither — it is the ATTENTION case, which is amber.

**Partial discharge only** of the `Modal` contract debt (`DEBT.md:2079`): this covers the
MESSAGE region and its roles. The three action-button roles and the chrome migration of five
dialogs remain unspecified and still owe their own artifacts.

**Cross-reference — [[D-148]] is the Designer counterpart, and it is NOT a copy job.** The
Designer has its own `features/shell/Modal.tsx` with no message region at all, and its one
dialog message sits in the scrolling body — the same placement defect, but latent (its colour
measures 7.38:1, not 2.13:1), which is why D-148 is `low` and this was not. D-148 records
explicitly that its roles must be DERIVED from the Designer's own existing treatments, not
copied from this item's two: the Runtime's `refusal`/`notice` were an EXTRACTION of treatments
that already existed in that app.

## [ ] R-053 — an aspect-mismatched plate must be TAKEABLE, with operator-confirmed CENTRE CROP ⟨priority: high⟩

⭐ **RE-SCOPED BY [[C-028]] (2026-08-25) — READ THIS BEFORE PICKING THE ITEM UP. Its opening
premise is now FALSE BY DEFAULT and the rest of the item has not been rewritten.**

C-028 shipped a per-plate FIT MODE and made `contain` the default, and it made the
`live-source-aspect-mismatch` refusal **conditional on that mode**: a refusal under `cover`, a
non-blocking warning under `contain`. So the sentence below — _"the take is refused"_ — now
describes only the `cover` path.

What that leaves of this item, honestly:

- **Reason 1 (one mismatched plate refuses the entire take) is answered for the default**, because
  the default no longer refuses. It still stands, unchanged, for a plate authored `cover`.
- **Reason 2 (the operator has no on-air remedy) is PARTLY answered and is the half worth keeping.**
  The operator now HAS a remedy — the per-assignment `fitMode` override — but it is a CG Control
  edit, not the row-level, per-run consent this item asks for, and nothing surfaces the warning
  C-028 attaches to a `contain` mismatch. **The warning has no reader**, which is the same
  zero-reader shape as [[B-143]]'s `assumed` flag and is the most useful thing left here.
- **The DRAFT message below now needs a `contain` arm**, and its remedy list is wrong for that mode:
  under `contain` nothing is cropped, so _"confirm the centre crop"_ is not the remedy — switching
  the plate to `cover` is. C-028 already splits the consequence clause per mode in
  `resolvePlateAspect`; a rewrite here must not collapse them back into one sentence.

**Not re-scoped by the C-028 session on purpose** — deciding what remains of a `[ ] high` item is
the owner's call, not a ripple to absorb quietly. What is recorded here is the fact that moved.

**What:** when a live plate's `expectedAspect` disagrees with the assigned source's shape, the take
is refused. Keep the refusal — but let the operator **consent to a centre crop from the row** and
take again. The consent is **per-item, per-run**: it never edits the template's assignment nor the
plate's `expectedAspect`. While a consented plate is on air, the row says **persistently** that it
is cropped by consent.

**Why:** the refusal is correct in principle and unsurvivable in practice, for two measured reasons.

1. 🔴 **Seating is ALL-OR-NOTHING, so ONE mismatched plate refuses the ENTIRE take.** A three-box
   graphic does not reach air because one guest's feed is a different shape than the author
   guessed. The all-or-nothing rule is deliberate and right — _"a layout with one unfilled hole is
   the silent-empty-hole outcome reached by a different road"_
   (`tools/caspar-bridge/src/caspar-runtime.ts:2913-2915`) — which is exactly why the per-plate
   remedy has to exist.
2. 🔴 **The operator has no on-air remedy at all.** The message names two fixes and both live in CG
   Control; a third exists and is unmentioned (clearing `expectedAspect`) and is an author-side,
   template-wide edit in the Designer. None of the three is available to an operator with a guest
   waiting.

**This is a SMALL addition, not new geometry — the mechanism is already built and already centred.**

- **Crop-to-fill is already CENTRED**, and the code says why:
  _"Centred on the hole, so the crop takes evenly from both edges. An off-centre crop would cut one
  side of a face and not the other"_ — `x: hole.x + (hole.width - width) / 2`
  (`packages/shared-schema/src/live-geometry.ts:186-189`), pinned by a unit test. It lives in
  `@cg/shared-schema`, so the page and the bridge share ONE computation. ⚠ The one case that is not
  centred is a hole partly off-frame, because the CLIP is intersected with the stage while the FILL
  is not (`live-geometry.ts:153-166`) — that is the existing clamp and is out of scope here.
- **`expectedAspect` is a VALIDATION, not a fit input.** The source's own aspect is genuinely first
  in the chain; the author's number is consulted as a fit input only where the source states
  nothing (`tools/caspar-bridge/src/live-plate-fit.ts:135-170`).

⇒ **"Proceed with centre crop" is, mechanically, "skip this one validation and fit from the source's
real aspect."** The branch is `if (stated !== null && expected !== undefined)` at
`live-plate-fit.ts:148`. No new arithmetic and no new AMCP commands. What must be BUILT is the
**consent**: how it is expressed, where it is carried, how it is shown, and how it is cleared.

**The precedent to reuse — do NOT build a second mechanism.** [[R-048]]'s `#sourceOverrides` is the
shape: a per-item, per-plate map in the bridge, resolved inside the ONE resolver, which explicitly
does not write back _"because an emergency substitution must never silently become the permanent
configuration."_ It rides the OPEN retention axis as `RetainedStackItem.sourceOverride` and is
re-applied by `restore()`.

🔴 **But its clear-set is far thinner than it looks, and a consent must not inherit it unexamined.**
Measured: `#sourceOverrides` is cleared by exactly **two** events — `remove()`, and a swap that
empties the map — plus bridge-process death, repaired by `restore()`. It is **NOT** cleared by a new
assignment, a re-take, a template re-import, `stopItem`, `out`, teardown, a catalog change, or
disconnect. For an override that is tolerable: it names a source the operator chose. **For a
consent it is not** — a consent is permission to crop THIS mismatch, and a consent that outlives the
mismatch is a silent crop on a plate that no longer needs one. Enumerating the inverse is part of
this item, not a detail: for every place the consent is set, name what clears it.

**It must be VISIBLE that a plate is running cropped**, and the obvious precedent is not usable as
one. `resolvePlateAspect`'s `assumed` flag was built for exactly this honesty role — _"what lets a
row or a log say 'fitted unverified' instead of claiming a verified fit"_ — but ⚠ **`assumed` has
ZERO readers outside its own unit test**: it reaches no UI, no IPC channel and no log. So the
principle is sound and the surface does not exist; this item builds the first one, and should carry
`assumed` with it rather than leaving a second unread flag behind.

**Where the control lives** — two measured constraints, both binding: the row's verb block is a
**fixed six-column grid** with a sticky header printing a word above each glyph, which is why AUDIO
and SOURCE became `surface: 'menu'` actions (`features/layers/layerRowActions.ts:655-668`); and
[[R-048]]'s 6.9e requires the source swap to be reachable in **one or two actions from the row** and
explicitly not behind a modal chain. A refused take with a guest waiting has the same emergency
character and the same argument.

**Acceptance:**

- WHEN a take includes a plate whose `expectedAspect` disagrees with its assigned source THEN the
  take is still REFUSED first, and the operator sees the warning naming the plate and both numbers
  before anything reaches air
- WHEN the operator consents to the crop from the row, in one or two actions, and takes again THEN
  the take succeeds and the plate shows the CENTRE of the source, cropped to fill the hole
- WHEN a consent is given THEN it applies to that row's run only, and neither the template's
  assignment nor the plate's `expectedAspect` is modified
- WHEN two plates mismatch and only one has been consented THEN the take is STILL refused, naming
  the plate that still lacks consent
- WHEN a consented plate is on air THEN the row shows persistently that it is cropped by consent,
  not only as a toast at the moment of confirming
- WHEN ⟨the named clearing events⟩ occur THEN the consent is cleared, and WHEN the row is retained
  and restored THEN it survives, so a reconnect does not silently drop it
- WHEN a plate carries no `expectedAspect` THEN nothing is refused, unchanged
- WHEN the two aspects differ by no more than `ASPECT_MATCH_TOLERANCE` (1%) THEN the take passes
  silently, unchanged
- WHEN the refusal is shown THEN it names all four remedies in order, on-air one first, each with
  where it lives
- WHEN the refusal sentence is rendered anywhere THEN it has exactly ONE spelling in the repo

**Notes:**

- **Scope decided by the owner: OPERATOR CONSENT ONLY.** An author-side `allowCrop` field on the
  plate was considered and NOT taken: the author cannot see the feed, so a pre-authorised crop is a
  crop nobody has looked at — the same argument the code already makes for why the SOURCE outranks
  the AUTHOR (_"Crop-to-fill DISCARDS PICTURE… the author cannot see the feed, so their guess is
  about what they DESIGNED FOR, not about what arrives"_). It stays available as a later item if
  operating experience asks for it.
- **Fit-inside (letterbox / pillarbox) is rejected, for TWO independent reasons — record both.**
  The code's own reason is aesthetic: _"a multi-box guest window is a designed graphic element, not
  a video player viewport, and black bars inside a frame the designer drew do not read as 'the
  source is 4:3', they read as a fault on air"_ (`live-geometry.ts:144-152`). The **structural**
  reason is additional and is not written down anywhere: the plate is a **transparent hole punched
  in the backdrop**, so an under-filled hole does not show black bars at all — it shows whatever is
  on the layer beneath it. Making letterboxing safe means painting bars or shrinking the hole, i.e.
  touching the punch geometry.
- **Out of scope for v1:** a pan / offset control choosing which part survives the crop. Centre
  only; an offset control is a separate later item ⟨MINT: live plate crop offset control⟩.
- 🔴 **The refusal message is INCOMPLETE and already has TWO SPELLINGS.** Every site, measured:

  | site                                                     | what it carries                                        |
  | -------------------------------------------------------- | ------------------------------------------------------ |
  | `tools/caspar-bridge/src/live-plate-fit.ts:156-160`      | **source of truth** — names the plate and BOTH numbers |
  | `apps/runtime/src/renderer/ui/errorCodeMessage.ts:88-89` | a generic paraphrase — **no plate, no numbers**        |
  | `tools/caspar-bridge/tests/live-plate-fit.test.ts:99`    | asserts `/re-assign\|correct the source/i`             |
  | `apps/runtime/tests/errorCodeMessage.test.ts:76-81`      | asserts `/cut/i`, `Re-assign`, `format`                |

  🔴 **A THIRD DELIVERY PATH, and it is the one this item cares about most.** `swapLiveSource` calls
  `resolvePlateAspect` itself and returns the SAME composed sentence on its own result shape —
  `tools/caspar-bridge/src/caspar-runtime.ts:3288-3293`,
  `if (!aspect.ok) return { ok: false, reason: aspect.errorCode, message: aspect.message };`. So the
  refusal already reaches the operator through the **row's SOURCE swap**, which is exactly the
  control the corrected message will point them to. Any rewrite must cover this path, and the
  wording must still make sense when the operator is already IN the swap dialog rather than reading
  a refused take.

  The two prose sites already differ three ways — "cut **a** part" vs "cut part", an em-dash vs a
  full stop, and an ASCII `'` vs a curly `’` in "source's format". There is **no** e2e assertion, no
  operator doc and no archived spec carrying it (SEARCH over `docs/`, `apps/*/tests/e2e`,
  `openspec/specs` for "designed for" / "cut a part of the picture" / "re-assign the plate" → no
  further hits). ⚠ **Three different selectors decide which spelling the operator sees**, each with
  its own preference rule — `ui/asyncButtonController.ts:87-88` prefers the bridge's sentence and
  falls back to the catalogue, and the Inspector and swap paths differ again — so "one sentence, one
  spelling" has to be settled at the SOURCE, not per selector.

- **DRAFT of the corrected message — AWAITING OWNER APPROVAL, not to be applied in this item:**

  > plate "live-1" is designed for a 0.9 feed, but the assigned source "Studio 1" delivers 16:9.
  > Cropping it would cut a part of the picture the author never saw.
  > **To go to air now:** confirm the centre crop on the row — it applies to this run only.
  > **To fix it properly, in CG Control ▸ Sources:** re-assign the plate to a 0.9 source, or correct
  > "Studio 1"'s format if 16:9 is wrong.
  > **If this plate should not assert a shape at all:** clear its expected aspect in the Designer —
  > that is permanent and applies to every future take of this template.

  ⚠ The four remedies are **not interchangeable** and the message must not present them as if they
  were: clearing `expectedAspect` is PERMANENT and TEMPLATE-WIDE (it removes the check for every
  future mismatch on that plate, including a genuinely wrong assignment the check would have
  caught), and it is an AUTHOR action in the Designer, so it is not reachable by the operator
  reading the message — naming it without saying where it lives would be a fourth dead end.

- **Owner questions, deliberately not resolved here:**
  1. **What clears the consent?** The minimum defensible set is a change to the plate's assignment
     or override, and a new mismatch with different numbers. Should a re-take also clear it — safer,
     but it makes the operator re-consent on every take of a permanently-mismatched feed?
  2. **Does the consent survive retention/restore?** [[R-048]]'s override does — it is persisted
     beside `position` (`apps/runtime/src/platform/stack/StackRetentionStore.ts:112-116`, whose
     comment says the override travels "for the same reason `position` does"). A consent that
     survives a reconnect keeps the graphic on air; one that does not means a reconnect silently
     drops a plate. Recommendation: survive, on the same OPEN axis — but it is the owner's call,
     because it is the difference between two on-air failure modes.
     ⚠ **And whichever way it goes, note the hole the override already has:** `restore()` can SKIP
     an item (four wire reasons — `already-held`, `unknown-template`, `no-layer`,
     `fixed-slot-taken`), and a PARTIAL restore still counts as success —
     `apps/runtime/src/platform/WebSocketRuntime.ts:463` sets `restoreOk = true` and only the
     `catch` at `:483-484` clears it. So a skipped item's per-run state is not merely absent for
     that connect; the retention is then overwritten and it is gone for good. A consent inheriting
     this axis inherits that too.
  3. **Exact wording of the message above.**
- **Cross-refs:** [[R-048]] (the per-run override this reuses, and whose clear-set must NOT be
  inherited unexamined), [[B-139]] (the row's draft/dirty predicate — this item adds a fourth
  per-plate row indicator and must read the existing predicate rather than adding a third
  spelling). The refusal and the fit chain live in `tools/caspar-bridge/src/live-plate-fit.ts`; see
  the pointer beside [[C-015]] in `caspar.md`.

## [~] R-054 — one SETTINGS shell for CG Control, and one layout for its panes ⟨priority: medium⟩ — PARTLY DELIVERED 2026-09-06 by `STATION-SETUP-02` (`openspec/changes/station-setup/`): ONE dialog, `Station setup`, every old entry point a deep link, each section's commit contract in a legend; Linux `gate:e2e` DISCHARGED for `30a0cf17` — <https://github.com/yasermostafaee/cg/actions/runs/34045753015> (`E2E (Playwright)` RAN 624 s, `success`).

⭐ **ADVANCED 2026-09-07 by `STATION-CHROME-01`** (`ffddf471` · `37f6848b` · `d1786d66`): the acceptance's TABS are delivered — a vertical rail (Channel · Servers · Live sources · Text file delimiters · Layers), each tab owning its own footer and its own refusal, with a rail dot marking every blocked or edited section so nothing is hidden (which is what `STATION-SETUP-02`'s no-tabs argument was protecting, and the scroll did not deliver: it put `Apply is blocked for Servers` in front of an operator editing delimiters). Also delivered: the SOURCES TABLE with kind-aware labelled columns, one small second dialog for every Add and Edit, the channel raster made READ-ONLY, Station layers moved out to its panel, and one home for colour (`theme.ts` `cssVars`, 126 role tokens, guarded by `tokenHome.test.ts`). NOT delivered — the shared `Select`. Linux `gate:e2e` DISCHARGED for `d1786d66` — <https://github.com/yasermostafaee/cg/actions/runs/34059477058> (`E2E (Playwright)` RAN 637 s, `success`)

**What:** one gear/settings entry point in CG Control opening ONE modal with tabs — at least
**Configure** (candidate layers), **Sources** (live sources) and **Servers** (connections) — so
adding a future settings area is adding a tab entry rather than building a new dialog. The panes
share one frame: title + one-line description, a scrollable body, ONE footer. Sources becomes a
**table**, one row per source, instead of a stack of tall cards.

**Why:** configuration is scattered across separate dialogs reached from three different places,
with no shared shape, so each new setting invents a new dialog. The contents also waste space: each
live source is a tall card (Name, Kind, Format, Media file, trash, derived-aspect note), so two
sources fill the dialog and a real installation scrolls. **This cost is already recorded** —
`live-source-multibox` design.md §2d moved plate binding OUT of that modal for exactly this reason,
_"with two templates imported it already listed six plates and scrolled before a single source
existed"_. The same argument applies to the sources themselves.

**What the recon found, and two of it corrects this item's own premises.**

- **ELEVEN dialogs, all already on ONE primitive.** `ui/Modal` owns the chrome (title, ✕, scrolling
  body, pinned message region, right-aligned footer), the focus trap, Escape/backdrop cancel and a
  three-role action table. So the shell is **not** a rescue from chaos — it is a grouping layer on
  top of a primitive that is already doing its job.
- **There is NO tabbed modal and NO settings-shell abstraction anywhere.** `ui/Tabs.tsx` exists but
  is used only by `ChannelScope` and `LayersPanel`, never inside a `<Modal>`. A tabbed shell is new
  construction.
- 🔴 **CORRECTION 1 — the footer divergence is DELIBERATE, not drift, and "pick one contract" would
  overturn reasoned decisions.** Server connection and Candidate layers use an explicit **Apply**;
  Live sources, Delimiters, Live source swap and Live plate audio **commit on change** — and each
  carries a written justification at its call site. The split tracks a real distinction: a dialog
  that edits a DRAFT of connected state applies atomically, while a dialog that edits a LIST of
  independent records commits per record. ⇒ **The item should NOT mandate one footer.** It should
  require that the frame make which contract is in force **legible** — a pane that commits on change
  must say so, and must never show an Apply that does nothing.
- 🔴 **CORRECTION 2 — `apps/runtime` does NOT have the Designer's lint ban, and has no shared
  `Select`.** Four dialogs render raw `<select>`s (`SourcesModal.tsx:389,411`,
  `ServerSettingsPanel.tsx:368`, `AuditPanel.tsx:136`, `LiveSourceSwapDialog.tsx:130`). So "lint
  enforces this" is true of the Designer and **not** of the Runtime. That makes the primitive work
  part of this item rather than a given — and it is load-bearing, because ⚠ **`Modal`'s focus-trap
  selector omits `select`, `textarea` and `a[href]`** (`Modal.tsx:48`), so those raw `<select>`s are
  currently **outside the tab trap**.

**Acceptance:**

- WHEN the operator opens CG Control settings THEN there is ONE entry point and ONE modal, with
  Configure / Sources / Servers as tabs
- WHEN a new settings area is added THEN it is a tab entry, and no new dialog shell is written
- WHEN any pane renders THEN it uses the shared frame — title, one-line description, scrolling body,
  one footer — and its commit contract is stated where the operator can see it
- WHEN the Sources pane renders THEN each source is ONE table row (Name · Kind · Format ·
  media/address · derived aspect · actions), not a card
- WHEN the operator adds a source THEN an _Add source_ action appends an editable row, rather than a
  permanent empty form sitting at the bottom of the list
- WHEN the Sources pane renders THEN the LAYER BAND is outside the source scroll region, because it
  is a setting ABOUT sources and not a source
- WHEN a destructive act is offered anywhere in the shell THEN it uses the one agreed verb and the
  one agreed confirm rule
- WHEN a pane renders in Persian THEN mixed RTL/LTR content (Persian names beside Latin ids and
  numbers) reads correctly in the table layout, verified rather than assumed
- WHEN every behavioural affordance listed in the Notes is exercised after the restyle THEN it still
  behaves as it did before

**Notes:**

- **Non-negotiables:** all controls through the shared primitives in
  `apps/runtime/src/renderer/ui/` (`Button` / `Control`), styled from `renderer/theme.ts` +
  vanilla-extract; all icons through the shared `Icon` component (lucide) — no new Unicode glyphs,
  no ad-hoc inline `<svg>`; `@cg/ui` stays **tokens-only** (no components, no palette change).
  ⚠ Per CORRECTION 2 this includes **introducing a shared `Select`** and bringing the four raw
  `<select>`s onto it — which also closes the focus-trap gap.
- **Red is a budget.** State the rule the panes follow. Today `danger` is worn by `Remove…`
  (Candidate layers), `Delete from station` (the picker's `Manage` view), and two icon trashes;
  `caution` by the orphan banner and Playout's clear. See [[R-055]] for the adjacent FAILOVER
  miscolour.
  ⭐ **2026-09-09, `RUNTIME-REPAIR-04`** — the picker's red came OFF EVERY ROW and now appears
  once, behind `Manage`. That is the budget rule applied rather than restated: a destructive
  control repeated down a list spends red on every row of it.
  🔴 **That is the RESTING budget only, and the loudest red in the product is a HOVER.**
  `--r-verb-remove: #ff0000` (`ui/controls.css:54`) — pure, fully saturated red — is painted as a
  hover fill by `.cg-btn[data-verb-tone='remove']:hover:not(:disabled)` (`:571-574`), reachable on a
  button inside a dialog. Any "red is a budget" rule that counts only resting variants misses it, so
  the rule must be stated over **every interactive state**, which is also the reason it belongs in
  the shared primitive rather than per pane.
- 🔴 **Destructive-verb vocabulary today — four spellings for one family, and the confirm rule is
  inconsistent:**

  | spelling                          | where                                 | confirms?                                                                |
  | --------------------------------- | ------------------------------------- | ------------------------------------------------------------------------ |
  | `Remove…` (danger)                | `FixedBankConfigModal.tsx:478-485`    | ✅ three-branch                                                          |
  | `Delete from station` (danger)    | `useTemplatePicker.tsx` — in `Manage` | ✅                                                                       |
  | red trash icon, no text           | `SourcesModal.tsx:372-383`            | 🔴 **no** — and it cascades, reporting orphaned bindings only afterwards |
  | red trash icon, no text           | `DelimitersModal.tsx:109-115`         | 🔴 **no**                                                                |
  | `Reset to defaults` (destructive) | `DelimitersModal.tsx:90-95`           | 🔴 **no**                                                                |
  | `Remove backup` (default variant) | `ServerSettingsPanel.tsx:344-346`     | n/a — draft-only until APPLY                                             |

  The backup row records the earlier audit. Since 2026-11-17, `StationSetupDialog.tsx` commits removal
  of a declared B immediately through the existing off-air configuration guard. Removing an unapplied
  backup draft discards that draft locally.

  ⇒ The vocabulary decision is not cosmetic: **two acts that destroy shared configuration do not
  confirm today**, and the Sources one cascades.

- 🔴 **BEHAVIOURAL AFFORDANCES A RESTYLE MUST NOT DROP** — the complete measured list:
  - **Focus:** opens onto the ✕ as the SAFE control (`Modal.tsx:306`, rationale `:358-369`);
    previously focused element restored on close (`:336`); Tab trapped and WRAPPING at both ends so
    focus cannot reach an on-air control behind the scrim (`:316-330`).
    ⚠ **Gap to fix, not preserve:** the `FOCUSABLE` selector omits `select` / `textarea` /
    `a[href]` (`:48`).
  - **Keyboard:** Escape cancels on the CAPTURE phase with `stopPropagation`, so it belongs to the
    top-most dialog (`Modal.tsx:309-313`); Enter submits the prompt but never past `minLength`
    (`useDialog.tsx:173-177`); the audio slider commits on `onKeyUp` as well as `onPointerUp`
    (`LivePlateAudioDialog.tsx:189-191`); `NumericInput` normalises Persian/Arabic-Indic digits
    before any parse (`ui/NumericInput.tsx:29-32`).
  - **Dismissal:** backdrop click cancels, inside-click does not (`Modal.tsx:344`, `:354`);
    right-click on the scrim suppressed (`:345`); every route funnels to the one `onClose`, which is
    by contract the SAFE path (`Modal.tsx:23`).
  - **Layout:** capped at 88vh, only the BODY scrolls (`Modal.tsx:77`, `:90-103`); the message region
    is pinned OUTSIDE the body above the footer with its own `maxHeight: 30vh` and does not move the
    body's scroll (`:104-134`) — this is [[R-052]]'s contract and must survive; footer buttons share
    a 36px/110px floor so Cancel and commit read as peers (`controls.css:759-772`).
  - **Disabled states, each with a stated reason:** Server APPLY on `onAirCount > 0 ||
validationError` with both reasons spelled out in the pinned region
    (`ServerSettingsPanel.tsx:312`, `:252-260`); Candidate layers' Apply while the round-trip is in
    flight (`FixedBankConfigModal.tsx:385`); the prompt's submit until `minLength`
    (`useDialog.tsx:158`); audio MUTE when `!audible` (`LivePlateAudioDialog.tsx:163`).
  - **Masked-not-disabled:** Candidate layers HIDES both the bound-template cell and `Remove…` when
    the link is down (`FixedBankConfigModal.tsx:419`, `:461-488`).
  - 🔴 **The on-air safety rule:** _"an occupied (or unverifiable) row cannot be unticked until its
    template is removed"_ is stated verbatim in the body (`FixedBankConfigModal.tsx:396-398`) but is
    enforced **bridge-side only** — the checkbox is never disabled (`:430-440`) and the refusal
    arrives on Apply. **A restyle must keep the wording AND must not "helpfully" disable the
    checkbox**, which would change the contract.
  - **Refusal wording is keyed off the wire union** so a new code cannot ship wordless —
    `ui/fixedLayersReasonMessage.ts:32-35` (incl. `untick-occupied` / `untick-unknown`) and
    `ui/sourcesReasonMessage.ts:32-48`; unknown codes surface verbatim as `Not accepted (<code>).`
    rather than being swallowed. A refused Apply keeps the dialog OPEN and shows rule + specifics as
    `text` + `detail` (`FixedBankConfigModal.tsx:275-278`).
  - **Validation messages:** Server host/AMCP port/OSC port, each prefixed `Primary:` / `Backup:`
    (`ServerSettingsPanel.tsx:99-105`); Sources' name and band messages (`SourcesModal.tsx:302`,
    `:323`, `:327`); Delimiters' three add-time refusals plus the last-one-standing guard
    (`delimiterStore.ts:107-121`); `RequiredText` snaps an empty field back to the stored value on
    blur (`SourcesModal.tsx:194-230`).
  - **Empty states, all distinct and all worded:** Sources (`:355-359`, `role="status"`), Audit
    (`AuditPanel.tsx:169`), picker (`useTemplatePicker.tsx:320-323`), Server backup
    (`ServerSettingsPanel.tsx:356-358`), and the whole `NoBankModal` as the candidate-layer empty
    state with a monospace JSON sample (`FixedBankConfigModal.tsx:156-200`).
  - **Orphan / cascade reporting:** Sources names every orphaned `template / plate` pair AFTER a
    delete, falling back to ids (`SourcesModal.tsx:245-287`); the picker names the binding count in
    ADVANCE (`useTemplatePicker.tsx:230-236`) and gives a partial failure its own notice (`:258-262`);
    picker rows carry `Re-import required` and `Needs a source: <plateIds>` (`:357-381`).
  - **State honesty:** no optimistic local update anywhere — the sources store adopts a value only
    once the bridge accepts (`sourceStore.ts:141-177`).
  - **Announcement roles:** `refusal` → `role="alert"`, `notice` → `role="status"`, `note` for a
    standing fact (`Notice.tsx:124`).
  - **RTL:** message text and detail are `dir="auto"` (`Notice.tsx:126-131`); the candidate-layer
    alias input and bound-template cell are `dir="auto"` (`FixedBankConfigModal.tsx:453`, `:463`).
  - **Test hooks a restyle must keep:** `data-modal-role` (`Modal.tsx:210`), `data-modal-body`
    (`:382`), `data-modal-message` (`:396`), `data-notice` (`Notice.tsx:123`), `data-source-id`
    (`SourcesModal.tsx:363`), `data-template-id` / `data-live-sources` / `data-plates-unassigned`
    (`useTemplatePicker.tsx:333`, `:360`, `:376`), `data-verb-tone` (`useDialog.tsx:93`).
  - **State persistence:** `AuditPanel` and `ServerSettingsPanel` are always mounted and return null
    when closed, so filters and the last message survive close/reopen; the others are conditionally
    mounted and reset. **A tab switch must decide which behaviour it inherits.**
- ⚠ **Surfaces that are deliberately NOT dialogs and must NOT be absorbed:** `LockOverlay`
  (hand-rolled scrim — `Modal.tsx:41-45` states it must NEVER move onto the primitive, _"a lock with
  a way out is not a lock"_), `ContextMenu`, `CommandToast` (zIndex 50, i.e. UNDER a modal backdrop —
  which is why in-dialog refusals must use the message region), `FailoverBanner`, the narrow-screen
  Inspector overlay, and the native file chooser.
- **Owner questions, not resolved here:**
  1. Is the tab set FIXED, or does it grow from a registry?
  2. Does the modal keep per-tab dirty state, and what happens on tab switch with an unapplied edit?
     ⚠ This is the same predicate problem as [[B-139]] — reuse that answer, do not re-derive it.
  3. Does the shell REPLACE the per-dialog entry points entirely, or keep deep links to a tab? Note
     that Delimiters is opened from a gear beside a field in the Inspector
     (`FromFileControl.tsx:261`), not from the status bar, so "replace entirely" has a real cost
     there.
  4. Which of the eleven dialogs are in scope? Audit log, the template picker, the row's SOURCE /
     AUDIO dialogs and the shared confirm/prompt are all `Modal`s but are not settings.
- 🔴 **FOLLOW-ON CARRIED HERE FROM [[R-055]] — rename the `playout*` wire names when this work
  reopens these files.** R-055 renamed the tab to **STATION LAYERS** and every renderer-local
  identifier with it, but deliberately left the IPC surface alone: the channel strings
  `playoutLayers.state` / `.state-changed` / `.clear`, the `PlayoutLayers*Channel` constants, the
  `PlayoutLayerState` contract type, the `PlayoutLayersClearReason` union and the
  `window.cg.playoutLayers` bridge surface. Renaming an IPC surface touches both sides, the mock and
  every test, and R-055 was a `low`-priority cosmetic item landing in a batch that had to fit one CI
  run.
  **It belongs here rather than in a new item** because this work reopens the same files anyway, so
  doing it here is one coherent change instead of a second pass. Pointer comments now sit at the
  channel definition and the exported type so the mismatch is not silent in the meantime — "one
  concept, two spellings" is this repo's most frequent failure, and an undocumented one is how it
  survives. ⟨Owner: confirm the rename rides with R-054, or say it should stay as-is permanently.⟩
- 🔴 **A SETTING IS ALREADY LODGING HERE AND MUST MOVE WHEN THIS SHELL IS BUILT: the console's
  OPERATOR NAME** (`audit-actor-console-name`, 2026-08-18). It is a per-console label sent with
  every control request and recorded as the audit `actor`, and it is a **SETTING** — but this shell
  did not exist, and a standalone dialog for one field would have been a twelfth dialog for R-054
  to absorb. It therefore sits in the **Audit panel**, which is the least-bad existing home: that
  is the only surface where `actor` appears at all (the column and the filter), so the value, its
  caveat and its consequence are read in one glance.
  **What must happen here: NOTHING — RESOLVED 2026-09-23 by `OPERATOR-NAME-SWEEP-01`, and not
  the way this bullet expected.** It ordered the control MOVED into the Settings shell with its
  honesty caveat travelling alongside. Both were retired instead: [[C-037]] made identity
  provable and [[C-038]] gated on it, so a browser-held label answers a question the Playout token
  answers properly, and the caveat that qualified it had become a false sentence displayed above
  verified names. There is no control left to move and no caveat left to carry.
  ⚠ Updated rather than left standing, because [[R-066]]'s Notes required exactly that: a live
  bullet ordering work on a retired feature is a contradiction the next reader would try to
  discharge. Under auth OFF the console now sends no `actor` at all and the bridge records
  `console` for a console's action and `unattributed` for one no console caused
  (`BRIDGE-TRUTH-01` §4, 2026-09-23 — it read `unattributed` for both until then).
- **Cross-refs:** [[R-052]] (the message region contract every pane inherits), [[R-055]] (the red
  budget, the FAILOVER miscolour, and the wire-name follow-on above), [[R-056]] (the same space
  discipline, applied to the position section), [[B-139]] (the dirty predicate a tab switch will
  need), [[B-141]] (the operator-name setting lodging here, above), [[B-142]] (the raw `<select>`s
  outside `Modal`'s focus trap, whose fix belongs to this shell work).

## [~] R-055 — three CG Control chrome corrections: a PVW-coloured hover, a coloured FAILOVER, and a tab whose name is not what it lists ⟨priority: low⟩ — implemented: openspec/changes/cg-control-chrome-corrections/; tab named STATION LAYERS

**What:** three independent, behaviour-free corrections to CG Control's chrome. (1) The maximised
panel's hover borrows the PVW violet. (2) The FAILOVER button is coloured when it should not be.
(3) The `PLAYOUT` tab's name does not describe what the tab lists.

**Why:** each is a case of a signal saying something it does not mean, on a surface whose whole
premise is that colour and naming carry state.

**1 — the maximised-panel hover paints the PVW hue, and the file forbids it six lines above.**

The base is correct and deliberately argued: `.cg-panel-actions .cg-btn.is-on` uses `--r-accent`
(sky) at `apps/runtime/src/renderer/ui/controls.css:671-676`, under a comment that spends ten lines
on why — _"IT MAY NOT BE THE VIOLET. `.is-on`'s base fill is `--r-rehearsing-strong`, and that hue
is R-022's REHEARSING state: it means 'this row is on PVW and cannot reach air'. A violet chip in a
panel header would be that claim in a place it cannot be true, which is precisely the
one-hue-one-meaning rule the rest of this file is built on"_ (`:660-669`).

🔴 **Then the rule is defeated by the rules immediately below it.**
`.cg-btn--verb.is-on:hover / .cg-btn--neutral.is-on:hover / .cg-btn--icon.is-on:hover`
(`controls.css:678-685`) and the matching `:active` (`:687-692`) are **unscoped** and paint
hard-coded `#8b5cf6`, border `#a78bfa` and `#6d28d9`. **`--r-rehearsing` is `#a78bfa`**
(`controls.css:51`) — so on hover the panel header wears the PVW border colour literally, at higher
specificity (`0,4,0` vs `0,3,0`) and later source order than the rule that forbids it.

The fix is a **theme / variant** concern — the scoped `.cg-panel-actions` treatment needs its own
hover and active, tuned to sky, so the shared primitive bakes them in per variant. Never a one-off
override on the panel.

⚠ **The sweep for other borrowers was run, and it matters that it came back nearly empty.** The
only other rule that could reach those violets is `[data-verb-tone='play'].is-on`, and it is
**latent but unreachable** — PLAY is disabled whenever it is `active`, and the rules carry
`:not(:disabled)`. So the maximised toggle is the one reachable non-PVW borrower today, and the
fix should close the unscoped rule rather than only re-colour the one caller.

**2 — FAILOVER wears the fault colour, in a bar whose doctrine forbids it.**

`FAILOVER` is `variant="caution"` (`features/status/StatusBar.tsx:379-392`). `--r-caution` is
`#f59e0b` (`controls.css:43`) — the SAME hex as the `⚠ NO OSC FROM …` alarm two elements to its
left (`StatusBar.tsx:371`). The bar's own doctrine says those are **fault** tones: _"amber for a
configuration problem, red for down. Those are role colours (`--r-caution`, `--r-danger`)"_
(`StatusBar.tsx:59-61`). FAILOVER is a manual ACTION, not a fault, and it is not the loudest thing
on the panel. Its three neighbours — SERVERS, SOURCES and LOG — are bare `<Button>`s at the default
variant (`StatusBar.tsx:393-402`), which is the honest choice here too.

**3 — the `PLAYOUT` tab lists the layers the station's playout system OWNS, not layers this console
plays out.**

Established before proposing any name. The label is literally `'PLAYOUT'` (uppercase) at
`features/layers/LayersPanel.tsx:430`. A row in it is **one declared reserved layer number plus the
producer observed on it** — the `reservedLayers` fence, described in the bridge as _"a fence AWAY
from a foreign owner"_. `PlayoutPanel`'s own docstring says so: _"the PLAYOUT tab: the declared
reserved layers (C-015), what is on them, and a deliberate clear"_
(`features/layers/PlayoutPanel.tsx:52-54`). So the tab is about **someone else's** layers, and the
current name reads as the opposite — the operator's own playout.

⚠ **"Other layers" appears nowhere in the repo** (SEARCH: `grep -rn "Other layers\|other layers"
apps/runtime/src apps/runtime/tests docs` → 0 hits), so it is not an existing name being replaced.

**Acceptance:**

- WHEN the operator maximizes or restores a panel THEN both fullscreen icons use the neutral icon
  treatment. The icon and its accessible state indicate whether the workspace is maximized.
  Engaged panel-header tools such as Crop input keep their accent.
  See `openspec/changes/neutral-panel-restore/` for the 2026-11-11 follow-up.
- WHEN the FAILOVER button is at rest THEN it carries no role colour, matching its SERVERS /
  SOURCES / LOG neighbours, and the amber in that bar means only a fault
- WHEN the reserved-layers tab is labelled THEN its name says whose layers it lists, and every site
  carrying the old label is updated with it

**Notes:**

- **Nothing here changes behaviour** — all three are colour or naming.
- All three go through `renderer/theme.ts` + the shared primitives in `renderer/ui/`
  (`Button` / `Control` bake hover / active / focus-visible / disabled per variant); no raw
  `<button>`, no ad-hoc override, and `@cg/ui` stays tokens-only.
- 🔴 **Owner question — the tab's name.** Report and candidates, choice left to the owner:
  - **`STATION LAYERS`** — says whose they are in the operator's own vocabulary; reads well beside
    `LAYERS`, and does not require the operator to know what "reserved" means internally.
  - **`RESERVED`** / **`RESERVED LAYERS`** — matches the code, the bridge store
    (`reserved-layers-store.ts`) and the C-015 vocabulary exactly, so the surface and the
    configuration agree; slightly more jargon.
  - **`FOREIGN LAYERS`** — most literal about the fence, but "foreign" is engineering language and
    would read oddly to an operator.

  Recommendation if one is wanted: `STATION LAYERS`, because the tab's whole purpose is to say
  these belong to someone else and can be cleared deliberately.

- **What must change with the name** (complete, measured):
  - the label — `features/layers/LayersPanel.tsx:430`
  - the E2E selector — `apps/runtime/tests/e2e/fixtures/runtime.ts:90`,
    `getByRole('tab', { name: /PLAYOUT/ })`
  - two prose comments describing the strip — `features/channels/ChannelScope.tsx:17` and
    `features/layers/LayersPanel.tsx:598`, both _"Channel 1 | Channel 2 | Playout"_

  SEARCH: `grep -rn "'PLAYOUT'\|\"PLAYOUT\"\|/PLAYOUT/" apps/runtime/src apps/runtime/tests` → the
  label and the one selector; no other test string, no aria-label, no doc reference.
  ⚠ The code IDENTIFIERS (`PlayoutPanel`, `usePlayoutLayers`, `playoutLayers`, `playoutOccupancy`)
  are a separate question: renaming the LABEL does not require renaming them, and the item does not
  ask for it. ⟨Owner: rename identifiers too, or label only?⟩

## [ ] R-056 — the position section: PVW follows the number as it changes, and the section collapses ⟨priority: medium⟩

**What:** two changes to the on-air position section. (1) While the operator changes a position
number, **PVW follows live** — before the field is committed — with **nothing extra going to the
bridge or to AMCP**. (2) The section becomes **collapsible and is collapsed by default**, with the
collapsed header carrying the fact when the row is not at the template's position.

**Why:** position is set by eye. Typing a number, committing, looking, and typing again is a loop
the preview can close instantly — and it can do so for free, because **PVW is already a local
render**. Meanwhile the section is set once per template and then left alone, so it should not hold
a block of the panel open for the whole session.

**🔴 The distinction that must not be lost: PVW is a LOCAL preview; PGM is a shared server.**

- **PVW is local, measured.** `RehearsalFrame` renders `srcDoc={html}` where `html` is _"The
  retained self-contained HTML — byte-identical to what the bridge serves"_
  (`features/monitors/RehearsalFrame.tsx:105-106`, `:234`), a same-origin `srcdoc` driven from
  retained browser state. **Re-rendering it costs one local reflow and no wire traffic.**
- **The on-air apply is a single explicit command.** `PositionPicker` sends ONE
  `stack.set-position` on Apply (`features/inspector/PositionPicker.tsx:78-79`). Today **nothing at
  all** reaches the bridge before that press.

⇒ **The preview may follow every input change, ideally on the browser's own animation frame. Nothing
extra may go to the bridge or to AMCP per keystroke, and the on-air apply stays on commit.** This is
a requirement, not advice — it is the same class as the finding that per-frame `MIXER FILL` emission
is not viable: a command per keystroke on a socket shared with other stations.

**Which inputs are in scope — reported rather than assumed.** The section is **position only**: a
**3×3 anchor grid** of nine buttons and **two pixel-offset nudge inputs** (`Position offset X` /
`Position offset Y`). There is **no size, scale, rotation or opacity control** here
(`PositionPicker.tsx:96-175`). ⟨Owner: confirm position-only is the intended scope, or widen it.⟩

**🔴 One constraint the section already carries, which changes what "realtime" means here.** The
picker is **LOCKED while the item is on air or unsettled** — _"position is fixed once taken —
Option A cannot reposition on air without a re-serve flash"_ — and is editable only while
loaded-not-taken and idle (`PositionPicker.tsx:79-83`, `isPositionLocked`). So the realtime preview
applies exactly where it is safe: to a row that is being set up, not one on air. That is a reason to
do it, not an obstacle.

**Acceptance:**

- WHEN the operator changes a position number or picks an anchor THEN the PVW render moves before
  the field is committed
- WHEN those uncommitted changes are made THEN no `stack.set-position`, no other bridge call and no
  AMCP command is produced; the on-air value changes only on Apply
- WHEN the field is empty or partially typed (`-`, `.`, `+`) THEN the preview stays at the last
  valid position and does NOT jump to the origin
- WHEN the value is `0` THEN it is applied as `0`, distinctly from empty
- WHEN the value is changed by typing, by the spinner, by arrow keys or by the scrub gesture THEN
  all four behave identically, through one path
- WHEN the position section renders on load THEN it is COLLAPSED, and it can be opened and closed
- WHEN the section is collapsed and the row is NOT at the template's position THEN the header shows
  that fact, so an operator cannot miss a placement difference that is live
- WHEN the section is collapsed and re-opened THEN every value is unchanged — collapsing is not
  resetting
- WHEN the disclosure is rendered THEN it is a real control through the shared primitives, carrying
  `aria-expanded`, with its icon from the shared `Icon` component

**Notes:**

- 🔴 **Zero is a valid position and an empty field is not zero — and TODAY IT IS READ AS ZERO.**
  `const offset = (raw: string): number => { const n = Number(raw); return raw.trim() !== '' &&
Number.isFinite(n) ? n : 0; }` (`PositionPicker.tsx:106-109`). An emptied or half-typed field
  becomes `0`, and that value feeds the dirty comparison at `:127-128`, so clearing the field reads
  as "offset 0" and can mark the picker dirty against a non-zero applied value. **This is a
  pre-existing defect the realtime preview would make continuously visible** — with live preview it
  would yank the graphic to the anchor on every backspace. Fixing the parse is part of this item.
- 🔴 **There is NO undo/history in the Runtime at all**, so the "undo granularity" requirement is
  moot rather than unmet. SEARCH: `grep -rn "undo|history" apps/runtime/src/renderer` → only prose,
  and two comments state the fact outright — _"there is no undo"_ (`draftStore.ts:32`, `:379`). ⇒
  The item requires only that live preview **introduce** no history mechanism; if undo is ever added
  to the Runtime, its granularity is that item's problem, not this one's.
- **The collapsed-header marker has a precedent in this very component.** A `cg-dirty-dot` labelled
  _"Position has unapplied changes"_ already exists (`PositionPicker.tsx:137`), and the "differs
  from the template" condition is already computed: the seed precedence is **applied override →
  manifest default → centred** ([[B-072]], `PositionPicker.tsx:99-103`), so "not at the template's
  position" is exactly "an override is present". This is the same honesty-half principle as
  `resolvePlateAspect`'s `assumed` flag and [[R-053]]'s consent indicator — cite it rather than
  re-deriving it.
  ⚠ **The override PERSISTS across a restart**, so the marker is not a within-session concern:
  `apps/runtime/src/platform/stack/StackRetentionStore.ts:112` writes
  `...(item.position !== undefined && { position: item.position })`. An operator can therefore
  arrive at a console where a row is already off the template's position, with a collapsed section
  as the only place that could say so.
- **A "collapsed by default" precedent exists in-app**, with the same reasoning:
  `RehearsalStage.tsx:295` — _"Collapsed by default: the caveats are a thing to CONSULT, not a thing
  to read"_ — with `aria-expanded={showCaveats}` at `:478`; `LayersPanel.tsx:566` has another. ⚠ But
  there is **no shared `Disclosure` primitive** — both are hand-rolled. Whether this item adds one
  is a scope decision; adding a third hand-rolled disclosure would be the second-spelling failure.
- 🔴 **Tests that assume the position inputs are visible on load** — a default-collapsed section
  breaks these silently unless the fixture opens the section first:
  - `apps/runtime/tests/e2e/onair-position.spec.ts` — `picker.getByLabel('Position offset X'|'…Y')`
    at `:25`, `:26`, `:130`, `:131`, `:141`, `:150`, `:151`
  - `apps/runtime/tests/e2e/fixtures/runtime.ts` — the shared `picker` locator every one of those
    goes through, so the fixture is the single place to teach it to open the section
  - `apps/runtime/tests/positionPicker.dom.test.ts` — the component's own DOM test. ⚠ It is worse
    than "one assertion moves": `:108-113` queries **every** `button` in the section and asserts a
    uniform enabled/disabled state across all of them. A collapse toggle is a new button that must
    stay ENABLED even when the picker is locked, so it breaks that loop by construction rather than
    by a locator miss
  - also touching the picker: `apps/runtime/tests/e2e/import-vcg-template.spec.ts`,
    `apps/runtime/tests/e2e/rehearse-composite.spec.ts`,
    `apps/runtime/tests/inspectorToast.dom.test.ts`, `apps/runtime/tests/numericInput.dom.test.ts`
- **Owner questions, not resolved here:**
  1. **Does the open/closed state persist, and at what scope** — per row, per template, per session,
     or global? Recommendation: **per session, global** (one preference, not one per row), because
     the section is a workflow mode rather than a property of a row; but it is the owner's call.
  2. **If an override IS active, does the section auto-open?** Both are defensible: stay closed with
     a marked header (space wins), or auto-open (visibility wins). Posed, not picked.
  3. Is position-only the intended scope (see above)?
- **Cross-refs:** [[R-054]] (the same space discipline, argued once there — this item does not
  re-argue it), [[B-072]] (the seed precedence the marker depends on), [[R-011]] (the position
  override itself).

## [~] R-057 — the multi-box LOOK switch: the OPERATOR half ⟨priority: high — the client runs a 3-box show and cannot change it live⟩

— owner decision 2026-10-14 (DESIGNER-DECISIONS, status corrections): **reads `[~]`.** The operator half of LOOKS is mostly built; the plant check and the animated phase are owed.

**What:** the operator can switch a running row between the **LOOKS** its template authors — the
6-box grid → the 1-box solo and back — with **exactly ONE active at a time, so the operator cannot
make a mistake**. Concretely: a **look picker** on the row that IS the on-air readout and the switch
in one object; **preset-then-take** (any declared source can be re-pointed BEFORE the switch,
through the staged-assignment machinery that already exists); a single reconcile that applies the
change to what is on air; and one refusal.

⚠ **This is HALF the feature. The authoring half is [[D-152]]** — the looks themselves, the declared
sources and the background are a Designer concern and a Designer-focused reader must find them
there. The split follows [[D-137]] / [[C-015]]: one capability, two items, cross-referenced both
ways. **Design, evidence and task list for both halves live in ONE change:**
`openspec/changes/multibox-layout-switch/`.

**Why:** the client's requirement, verbatim (owner, 2026-08-17):

> The operator is on a 3-box layout and must be able to switch to 2-box or 1-box, and back. There
> must be a switch between the multi-box layouts, with **exactly ONE active at a time, so the
> operator cannot make a mistake.**

No such switch exists. The workaround in use — playing all counts at once and stopping the top one
to reveal the next — produced a **measured** defect on the plant (2026-08-17): every live source
sits BELOW every template, so a hole punched by one template opens onto the whole stack beneath it
and reveals whatever live layer is topmost at that pixel, **which may belong to a different
template**. Both reported symptoms follow at once — one arrangement appearing under another, and
boxes that look cropped. The switch makes that state unreachable.

**The model (owner, 2026-08-19 — LOOKS, `design.md` §14).** The author composes each **LOOK** as a
full sub-scene — plates, titles, decor, freely placed; **SOURCES are declared ONCE on the
multi-frame group** and a look's plates REFERENCE them, so the same source in two looks is ONE seat,
held across switches. The operator **SELECTS a look**; what each frame shows is re-pointable through
the preset. ⚠ **This supersedes TWO earlier operator models on this item** — the segmented control
over counts (`056ffdd5`) and D1's toggle-per-source (2026-08-18): with per-slot preset, toggles no
longer carry the combination — **the look does** (`design.md` §14.5 records both reversals). What
survives every reversal: always visible, state-carrying, no menu.

Each preset can assign the same station input to multiple distinct plates. Preview reuses its
picture in each plate. On the primary engine, one producer supplies separate routed seats so
each plate keeps its own geometry. All seats count toward the layer band. The backup engine’s
existing route restriction still applies.

**The decisions this item implements** (owner-answered; `design.md` §12 as re-keyed by §14):

|                                               | Decision                                                                                                                                                                                                                                                           |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Phasing**                                   | **cut-only v1** (owner: "the transition does not matter — a cut is enough"). The animated switch is PARKED with D2's fade/move modes (§14.4), not designed here                                                                                                    |
| **The control**                               | 🔴 **ONE LOOK PICKER, always visible on the row — the picker IS the on-air readout.** One-of-N by construction: an invalid state is unrepresentable. A menu stays disqualified: it hides the current state, and the requirement is the operator cannot be mistaken |
| **A source with no plate in the active look** | **HELD muted and idle**, so switching back is instant (§12.4 unchanged). A source kind that cannot be held falls back to teardown as a **NAMED, observable** behaviour, never a silent difference                                                                  |
| **Two multi-box templates on air together**   | **REFUSED**, in `take()` **AND** `restore()` — restore never passes through take — through **ONE predicate CALLED from both** (§12.6, SHIPPED; keys on the declaration count, arrangement/look-independent)                                                        |
| **The Inspector's assignment edit**           | surface only — see [[B-146]], which carries it. **Strengthened by preset-then-take:** "takes effect at the next take" becomes the operator's normal grammar                                                                                                        |
| **Transition modes**                          | **cut in v1, full stop.** D2's per-entered-look mode set and §12.2's `linear` contract are PARKED for the animated phase (§14.4); the subset argument (§13.6.2) carries over unchanged when it arrives                                                             |

🔴 **The switch and the live-source change are ONE mechanism.** A switch changes _which plates are
visible and where_; a source change changes _what one plate shows_. Both are "reconcile the seated
live-plate set of a RUNNING row against a freshly-resolved desired set" — the desired set is now
**the active look's `{routeKey → rect}`** from the look carrier. `swapLiveSource` (R-048, shipped)
becomes a CALLER of that reconcile, not a peer — **do not build a second mechanism beside it.**

⚠ **The control still lands on the closed six-column verb grid, and the collision SHRANK twice** —
first from an authored dimension to the plate count (D1), now to **one picker** (§14.5). The SHAPE
rule (`layerRowActions.ts:407-409`) and the fixed-px column model (`layerTable.ts:1-22`,
`VERB_COUNT = 6` at `:75`) still bind; `design.md` §12.8's placement **(ii) — a second line on the
row, outside the verb block** — stands and is easiest of all for a single control. It leaves
`VERB_COUNT` and the header word alignment untouched, and that invariant has a recorded on-air
failure behind it.

🔴 **UNBLOCKED 2026-08-18 — [[B-145]] IS DONE.** The live-layer ledger now survives a bridge restart:
it is persisted on every change and ADOPTED at boot, corrected against what the server actually has
(`INFO` supplies the truth about occupancy; the file supplies the `itemId` / `sourceId` / `role` the
server was never told). That mattered here because the switch seats and releases plates continuously
rather than once per take, so a stranded producer under it would be a live guest on air that no code
path could reach. ✅ Its DISPLAY half (change `tasks.md` 2.8) landed 2026-08-20 as the `LIVE SOURCES` tab, so the picker has no remaining blocker.

**Refusals — ONE trigger in v1** (`design.md` §14.5; supersedes the three count-shaped triggers of
2026-08-18, which are retired UNREPRESENTABLE rather than moved):

- A multi-box template that authors **NO LOOKS** refuses the take, naming what is missing.
- Over-lit, absent-count and **all-off cannot be expressed** by a one-of-N picker. Taking the row
  off air stays the STOP verb's job alone — the picker offers no implicit route to off-air.

**Acceptance:**

- WHEN the operator switches a running row from the 6-box look to the solo look THEN the solo look
  is the only one on air, and no part of the 6-box one remains visible — neither its painted frames
  nor the holes its plates punched
- WHEN the operator switches back THEN each frame shows the same source it showed before, with no
  operator action, because a source is declared ONCE and `(templateId, plateId=routeKey)` never
  changes across looks
- WHEN the operator picks a look THEN it takes ONE action, and the picker afterwards reads as what
  is on air
- WHEN the operator re-points a source and then switches THEN the new pointing rides the switch —
  preset-then-take through the staged-assignment machinery, with [[R-048]]'s swap as the live path
- WHEN a source has no plate in the picked look THEN it is held (or its teardown is surfaced), and
  it is not reassigned onto a surviving frame
- WHEN a take or a restore would put a second multi-box template on air THEN it is refused by ONE
  predicate called from both paths
- WHEN a multi-box template authors no looks THEN the take is refused naming what is missing — and
  there is NO picker state expressing all-off, over-capacity or an absent count
- (animated phase, PARKED) WHEN a plate's geometry or opacity is animated THEN the page and the
  server both use `linear`, so the hole and the picture stay together

- **Cross-refs:** [[D-152]] (the AUTHORING half — looks, declared sources, titles; read both),
  [[B-145]] (landed in full, display half 2026-08-20), [[B-146]] (the Inspector surface, same row),
  [[R-048]] (the source swap this reconcile absorbs), [[C-015]] (Live Source routing and seating),
  [[C-023]] (the explicit live-input check — with six live inputs nothing here detects a dead one automatically),
  [[D-137]] (the Live Source element), [[R-028]] (the declared-rows model the control lives in).

## [~] R-058 — "reachable" is not "working": a channel that produces nothing must be LOUD, and a bare ERROR must say WHY ⟨priority: high — the console read HEALTHY over a channel that was producing nothing at all⟩ — IMPLEMENTED 2026-08-24

**What the owner saw, 2026-08-23.** He added a `<decklink>` consumer to `casparcg.config` for a
device this machine does not have. CasparCG started, AMCP connected, and the console read
**`BRIDGE LIVE` + `PRIMARY A HEALTHY`** while **the channel produced nothing at all** — not even on
the `<screen />` consumer. The only signal anywhere was a bare **`ERROR`** on one row, with no
reason attached.

> _"if the config has a problem the operator must find out somehow, not just an empty error."_

🔴 **Every signal the console had was about REACHABILITY, and every one of them was TRUE.** There
was no signal anywhere about PRODUCTION. That is the gap.

### Part A — the bare ERROR, which turned out to be four lines

**The reason was on the row the whole time.** Established before writing anything: the bridge
threads the AMCP code into the reconciler (`reconciler.ts` — `if (errorCode !== undefined)
rec.errorCode = errorCode`), it is a published field on `StackItemState`
(`item-state.ts`), and `errorCodeMessage` has worded it since [[B-070]], `amcp-NNN` fallback
included. **Exactly ONE place in the runtime read `item.errorCode`** — `LayerRow`'s narrow
`osc-unverifiable` check — so for every other code the sentence existed, arrived, and was dropped
at the last inch.

So Part A is not plumbing: `rowState` now words the `error` status through `errorCodeMessage`, in
the same tooltip that already carries `readyDetail` and the wire's own occupancy report.

⚠ **It claims exactly what it knows.** `amcp-404` becomes _"CasparCG refused the command (AMCP
404)"_ — true and quotable to an engineer. It never says the config is wrong: the console cannot
read `casparcg.config` and must not imply that it can.

> **Superseded 2026-09-26 by `FIELD-FIXES-01` A:** the operator surface no longer quotes the number. One
> mapping (`apps/runtime/src/renderer/ui/amcpRefusal.ts`) says what the reply means for the refused
> command; the code and the command go to the log (`logs/amcp.log`, the audit record).

### Part B — a channel that stops ticking is an ALARM

`/channel/N/framerate` is emitted on every channel tick and **nothing consumed it** (verified with
`git grep` across `apps/runtime/src`, `tools/caspar-bridge/src`, `packages/caspar-client/src` and
`packages/shared-ipc/src`: every hit was the OSC plumbing itself). It is now a liveness signal:

- `OscChannelTickTap` (caspar-client) records which channels have ticked and when, fed at the same
  point as the occupancy tap and **before** the 1 Hz rate limiter, so staleness is judged from what
  CasparCG sent rather than from what our own throttle let through;
- the **bridge decides** which are stale and publishes `ServerHealth.channels`, because the
  judgement needs the tick clock and the session's reconnect history — a renderer re-deriving it
  would be [[B-171]]'s second-authority shape;
- the StatusBar shows `⚠ {label} NOT PRODUCING · CH n` beside its `⚠ NO OSC FROM` sibling, and the
  server's pill **stops asserting** (mutes to the `stale` tone) so there is no confident green
  HEALTHY beside the alarm — [[B-081]]/[[R-006]]'s rule, and the owner's exact complaint.

### 🔴 SILENCE IS NOT PROOF, and it is enforced by the SHAPE rather than by a check

Two reasons a channel is not in the stream, demanding opposite responses:

| observation              | meaning       | response                |
| ------------------------ | ------------- | ----------------------- |
| **never ticked here**    | no evidence   | UNKNOWN, never an alarm |
| **ticked, then STOPPED** | a real change | the alarm               |

**A channel enters the published list only by TICKING**, so `ticking: false` can only ever be said
about a channel that has proved it ticks. "Alarmed without ever having ticked" is not a case
defended against — it is unrepresentable. A `now - lastAt > N` rule over a map that also held
never-seen channels would be one `?? 0` from alarming on silence, which is [[B-163]]'s named trap
and the shape [[B-101]] and [[B-053]] both shipped.

`reset()` on reconnect returns every channel to never-seen, so a reconnect cannot manufacture an
alarm about ticks that have merely not resumed.

### Why the StatusBar and NOT a banner (decided, with the argument)

`ConnectionBanner` owns "nothing can reach air" and renders **only while the link is NOT live** —
its own header makes that a promise: _"When the link is live this renders nothing: no banner is
itself the signal that the Runtime can actually reach air."_ An operator has been taught that.
Rendering a banner while the link IS live would spend that learned signal. It also carries the
recorded strip-not-a-slab regression (it once took the shell's `1fr` track and ate half the
viewport), and a per-CHANNEL, per-SERVER fact does not fit a surface that is singular by design.

The StatusBar is where the OSC axis already lives (`⚠ NO OSC FROM {label}`), it is per-server, and
it scales to several channels. The two chips coexist rather than suppress each other: NO OSC means
we cannot SEE this server's channels; NOT PRODUCING means we can see them and they have stopped.

### ⚠ What this does NOT establish, and the measurement still owed

**Whether the owner's specific incident lands in "stopped" or in "never ticked" is UNVERIFIED.** If
CasparCG ticked before the consumer failed, the alarm fires. If the channel never started at all,
the tap reports nothing and the console still says only what it can honestly say. That distinction
needs a plant measurement — reproduce the broken-consumer config and read whether
`/channel/N/framerate` ever arrives — and it was deliberately not guessed at. Part A improves that
case regardless, because the row's ERROR now carries its reason.

Out of scope by decision: the console does **not** read, fetch or validate `casparcg.config`. It is
on the playout machine, may be remote, and AMCP does not expose it.

> ⭐ **ADDENDUM 2026-09-04 ([[C-029]]) — the sentence above was wrong on the fact, and is superseded
> in part.** `INFO CONFIG` DOES expose the parsed configuration (measured on the plant 2026-08-25,
> Q2 of the DeckLink walk; re-read 2026-09-04). What it exposes is what the operator WROTE — not
> what the card reports — and that is exactly the baseline a "declared but not running" check needs.
> [[C-029]] reads it, compares it with `INFO <channel>`'s `<output>`, and raises a full-width banner
> naming the declared consumer that never started. This chip's last sentence now points there for
> that case and keeps "only the log can see" for the other (every consumer started, one stopped
> later). The owner's 2026-08-23 incident lands in [[C-029]]'s case, not in "stopped": a consumer
> that fails at boot never appears in `<output>`, and the channel ticks normally on the consumers it
> does have — which is why this chip could never have caught it. The prose above is left as written
> so the dated reasoning is not falsified.

**Acceptance:**

- WHEN a channel's framerate ticks were arriving and STOP, with AMCP healthy THEN the alarm shows,
  naming the server and the channels, and that server's pill stops asserting
- WHEN a channel has NEVER ticked THEN nothing alarms, however long the wait
- WHEN ticks resume THEN the alarm clears
- WHEN the server is unreachable THEN this does NOT alarm — that fault already has an owner and a
  different remedy
- WHEN a row is in `error` THEN its state cell carries the bridge's reason, worded by
  `errorCodeMessage`, and never claims a cause the console cannot see

- **Cross-refs:** [[B-094]] (the NO OSC sibling this sits beside, and whose doctrine it reuses),
  [[B-163]] (silence-as-evidence, the trap the shape makes unrepresentable), [[B-101]]/[[B-053]]
  (the two times this repo shipped that trap), [[B-070]] (the `errorCode` vocabulary Part A
  finally reads), [[B-081]]/[[R-006]] (the reassuring-claim-wins rule the pill muting follows),
  [[B-171]] (why the bridge decides and the renderer renders).

---

## [ ] R-059 — the operator can override a live plate's FIT MODE from CG Control, staged onto UPDATE, remembered PER LOOK ⟨priority: medium⟩

**What:** a live plate's fit mode (`contain` / `cover`) is authored per element and resolved per look
([[C-028]], wired by [[B-178]]), default `contain`. The operator in CG Control cannot change it. The
owner wants them able to:

> the person watching air is the one who sees a guest wrongly cropped.

### 🔴 The premise, verified against the code before this item was written

The existing record says the mode is _"choosable in the Designer and overridable by the operator"_
([caspar.md](caspar.md):1801). **That is TRUE, and the attachment point already exists** — this item
EXPOSES one rather than introducing one:

| piece                                | where                                                 |
| ------------------------------------ | ----------------------------------------------------- |
| the override field on the assignment | `packages/shared-ipc/src/channels/sources.ts:405`     |
| the bridge collecting it             | `tools/caspar-bridge/src/caspar-runtime.ts:4068-4069` |
| the resolver, WITH provenance        | `tools/caspar-bridge/src/live-plate-fit.ts:277-284`   |

`resolvePlateFitMode(override, authored)` already returns `{ mode, from: 'override' \| 'authored' \|
'default' }`, and its field docstring already argues why the operator outranks the author for the
MODE where `D-147` has the source outranking the author for the ASPECT.

### 🔴 …but it is keyed WITHOUT a look, and that is the whole cost of this item

`TemplateSourceAssignmentSchema` is `{ templateId, plateId, sourceId, fitMode? }`
(`sources.ts:374-405`). **There is no look dimension anywhere in it**, and the bridge folds it into
`fitOverrides.set(a.plateId, a.fitMode)` — one value per plate, **in force in EVERY look.**

⇒ **Decision 2 below is therefore a STORAGE-SHAPE change, not a surface.** Anyone picking this up
expecting "just add a control to CG Control" will ship an override that leaks between looks and will
have satisfied the owner's example exactly backwards. This is the single most important line in the
item.

⚠ **This repo has already made this mistake once, in this same file, about this same feature.**
`sources.ts:880-899` records PVW's overlay being handed a `(plateId) => name` callback with _"no look
dimension in it at all"_ — a per-look binding flattened on the way to the surface. And [[R-048]]'s
per-plate emergency patch is documented as _"outermost, in force in EVERY look"_, which is the
CORRECT shape for an emergency patch and the WRONG shape for this.

### Owner decisions, 2026-08-29 — decided, with reasons

**1. STAGED, applied by UPDATE. Never live-on-change.** It marks the row dirty and lands on UPDATE,
exactly like every other row edit.

- _Reason:_ this config reaches air, and **nothing lands unconfirmed.**
- _Rejected:_ applying live; and a dual staged+live path — **two doors onto one fact is the shape
  that produced [[B-164]]**.
- ⚠ It must use the **same single dirty boolean** as the row's other staged edits, never a second
  fact. See CLAUDE.md golden rule 7 (one boolean, read once) and [[B-139]] — that predicate's
  baseline collapses when its optional third argument is omitted. **`B-139` is `[~]`, implemented but
  not archived; do not assume it is fixed — verify before relying on it.**

**2. 🔴 The override is remembered PER LOOK. It neither leaks between looks nor is discarded by a
switch.** The owner's example, which is the whole shape of the feature:

> On a two-box look the operator changes the fit mode of one of the two boxes. Switching to the
> one-box look, that look's box shows **its own** mode. Switching back to the two-box look, the box
> comes back with **the mode the operator last set there**.

⇒ storage is a **per-(look, plate) map**, never one value per plate. A look switch is a **swap of
which set is in force** — never a reset, never an inheritance.

⭐ The override then lives at exactly the granularity the mode already resolves at ([[B-178]]: a
look-group template carries the authored mode PER LOOK), which is why it is cheap and why an override
can never be inherited by a look whose box is a different shape.

**Precedence to state and to test:** element authored mode → resolved per look → **the operator's
override for THAT look (wins)**.

**3. The in-force mode must be VISIBLE as an override and CLEARABLE back to the authored mode.**
Inside one look the operator still has to know the mode came from their own past decision rather than
from the author, and be able to undo it.

- This is the [[B-141]] / [[B-143]] / [[B-144]] family — _"the system knows something and does not say
  it"_.
- ⚠ The take readout already prints the MODE ([[B-178]]'s work). **The item requires it to print the
  ORIGIN as well** — and `resolvePlateFitMode`'s `from` field already carries exactly that, so this is
  a matter of not throwing it away on the way to the surface.

### Open questions — RECORDED, not answered

- **Where the per-look map lives, and whether it survives a bridge restart.** With the assignment in
  the ledger, or in the row's staged state? ⚠ Note the shape [[R-053]] describes for the analogous
  case — _"a per-item, per-plate map in the bridge, resolved inside the ONE resolver"_, emptied by
  specific events and repaired by `restore()` after bridge-process death. Record what the code makes
  possible; do not decide by assumption.
- **What clears an override** — unassigning the plate, changing the source, taking the row down?
- **An override staged in look X, not yet applied, when the operator switches to look Y.**
  🔴 **The precedent this was said to have DOES NOT EXIST.** The commissioning prompt cited
  [[R-054]] as having decided that a tab switch with unapplied edits KEEPS the edits and marks it
  dirty. It did not: `runtime.md:2835` lists _"Does the modal keep per-tab dirty state, and what
  happens on tab switch with an unapplied edit?"_ as an **open question**, under a line that says
  explicitly _"A tab switch must decide which behaviour it inherits."_ So this is an open question
  here too, and it is now open in **two** places that must be answered consistently — flagged rather
  than invented.
- Whether [[R-048]]'s per-plate emergency patch and this per-look override can coexist without a
  precedence ambiguity. They answer the same question at different scopes.

### What this item does NOT touch

- **`resolvePlateAspect`'s chain and [[D-147]] are NOT touched.** The ASPECT chain runs the opposite
  way round (the source outranks the author, because an aspect is a measurable property of the feed);
  the MODE chain has the operator outranking the author, because a mode is a presentation choice.
  `sources.ts:392-398` argues this at length. **Neither chain is a template for the other and they
  must not be collapsed.**
- ⚠ **Adjacent and NOT the same thing: [[B-179]]** — `expectedAspect` asserts a property of the FEED
  and therefore cannot vary per look. This item's value CAN vary per look precisely because it is not
  a property of the feed. Cross-referenced, not merged.
- ⚠ **Also not this item:** the outstanding OPERATOR action that an existing installation must
  re-import its templates or the take readout says `default` ([[B-178]]).

### Why it is filed under `R-` in [runtime.md](runtime.md)

Most of the work is CG Control SURFACE even though the mechanism sits in the bridge — the same
placement [[R-053]] has, whose refusal and fit chain live in `tools/caspar-bridge/src/live-plate-fit.ts`
while the item sits here. ⚠ The storage-shape half above may well land bridge-side; the item is still
named by where the operator meets it.

- **Cross-refs:** [[C-028]] (the fit mode itself, archived); [[B-178]] (the per-look resolution this
  builds on, and the re-import caveat); [[B-179]] (adjacent, not merged); [[B-139]] (the dirty
  predicate decision 1 must reuse); [[R-054]] (the tab-switch question, still OPEN — see above);
  [[R-048]] (the per-plate emergency patch, the shape to NOT copy); [[R-053]] (the per-plate map
  shape, and the `R-` placement precedent); [[D-147]] (the aspect chain, deliberately untouched);
  [[B-141]] / [[B-143]] / [[B-144]] (the family decision 3 belongs to); [[B-164]] (why the dual
  staged+live path was rejected).
- **Number verification:** highest `R-` HEADING across **every** ref was `R-058`; `R-059` … `R-064`
  returned **no headings anywhere**, and every `R-059` occurrence tree-wide is
  [b-number-registry.md](b-number-registry.md)'s own retired "next free" pointer, never an item.
  `git stash list` empty; `git worktree list --porcelain` showed this checkout only.
  **Nothing is implemented by this item.**

## [x] R-060 — should "monitors hidden" survive a reload? The shell's `monitorsShown` flag is session-only by Phase 5's constraint ⟨priority: low⟩

**CLOSED by the owner, 2026-09-08 (`RUNTIME-REDESIGN-01` Phase 6, answer A13): `monitorsShown`
does NOT persist.** It stays session-only, exactly as Phase 5 built it. The rule behind the
answer, recorded for the phases that will meet it again: **a control that HIDES a safety surface
does not persist its hidden state** — this product prefers a known safe state after a restart
over a remembered one, the same call as the unpersisted rehearsal flag and reset-to-idle on
reconnect. `shellLayout.monitorsShown.dom.test.ts`'s "is NOT persisted" case is the assertion
of that decision, and `useShellLayout`'s interface note points here. Nothing is implemented by
this item; it closes as a recorded decision.

R-129 applies this decision to the separate PVW and PGM visibility flags. Both flags use the
shipped defaults for each new session.

⚠ **STILL CLOSED, AND STILL THIS ANSWER — but the neighbouring question it was NOT asked has
since been answered the other way (2026-09-09, `MONITORS-01`; `design.md` §19.2).** This item is
about PERSISTENCE, and its answer is unchanged: the flag is written by nothing and read from
nothing. The console's shipped BOOT STATE is a different question, was never on this item's
table, and is now **HIDDEN** (`DEFAULT_MONITORS_SHOWN = false`) — because neither monitor pane
renders the channel. PGM was then an empty placeholder for [[C-016]] (since built as the Playout's return, still off by default) (whose own
acceptance says its panel would be OFF by default), and PVW is a LOCAL browser render of the
rehearsing rows through `@cg/template-runtime` ([[R-022]] — "nothing is ever sent to CasparCG"),
so the strip was spending 247.2 px and three rows of the layer list on the least authoritative
picture on screen.

🔴 **DO NOT READ THAT FLIP AS THIS ITEM BEING REOPENED OR A13 OVERTURNED.** The one clause of
A13 that the flip does touch is its EXAMPLE — "a known safe state after a restart" meant SHOWN
when it was written, and the safe boot state is now "no monitors". The load-bearing half — a
KNOWN state over a REMEMBERED one — is untouched and is if anything better served, since what
boots is the shipped decision rather than the last shift's. **The remedy is NOT to re-persist
the flag**, which would answer this item the way it was already answered no.

**What:** `RUNTIME-REDESIGN-01` Phase 5 built the reference's `Show monitors` / `Hide monitors`
toggle (`useShellLayout.monitorsShown`, the Layers header button, `App` gating the strip). It is
SESSION state: a reload starts with the strip shown, whatever the last session did. Every other
piece of the shell's geometry — the Inspector width, the strip height, the fullscreen focus — is
persisted per browser under `cg.runtime.shell-layout.v1`, and the flag is the one member of that
family that is not. Decide whether it should join them.

**Why it was NOT decided in Phase 5:** the phase's own constraint is _no persisted key, file or
schema change_, and adding a field to the persisted shape is a shape change even under an
unchanged key. And the two readings of "folded across a reload" are indistinguishable from the
code: a remembered preference (the operator on a small screen who never wants the strip) or a
lost safety surface (PVW is the last look before air; a console that boots with it folded away has
deleted a surface by default — the deletion-guard argument, `design.md` §3). That is the owner's
call, not a session's.

**Acceptance:**

- The owner answers: persisted (join `{inspectorPx, monitorPx, focus}` under the same key, with
  `persistedKeyCensus.test.ts` unchanged because the KEY does not change) or session-only (this
  item closes as a recorded decision and `useShellLayout`'s interface note points here).
- If persisted: `shellLayout.monitorsShown.dom.test.ts`'s "is NOT persisted" case is REPLACED by
  its opposite, never weakened; `reset()` still restores shown; and the boot default with no
  stored value stays SHOWN.
- Either way, the three-way independence (`workspaceIndependence.dom.test.ts`,
  `workspace-independence.spec.ts`) is untouched — persistence is about the flag's lifetime, not
  about what else reads it.

- **Cross-refs:** `openspec/changes/runtime-redesign-programme/design.md` §12.2 / §12.7 (where
  the flag lives and why it stopped short of persisting); [[R-028]] part B (the persisted shell
  layout this would join); the deletion guard, item 19 (the resizable shell).
- **Number verification:** highest `R-` HEADING across every ref was `R-059`; `R-060` returned
  no headings anywhere, its only tree-wide occurrences being two lines of
  [b-number-registry.md](b-number-registry.md)'s own prose about gaps. `git stash list` empty.
  **Nothing is implemented by this item beyond what Phase 5 shipped as session state.**

## [~] R-061 — the Inspector should be titled by the ROW's name, with the template on the line beneath; and the position draft wants a Reset ⟨priority: medium⟩

**SPLIT by the owner, 2026-09-08 (`RUNTIME-REDESIGN-01` Phase 6, answer A14).** **(a) DONE in
Phase 6:** the Inspector's heading is the selected ROW's operator name through `operatorRowName`
(`useOperatorNames`), in its own `<bdi>`, with every id the row has on the heading's `title`; the
template's display name (and its stub when two templates share a name, `title` carrying the id)
moved to the line beneath (`data-inspector-template`). Golden rule 11's reason, now that drafts
are per-row and survive a round trip: the risk of editing the wrong row's draft is real, and the
heading is what the operator reads. Asserted as the PROPERTY, not the string —
`apps/runtime/tests/inspectorHeading.dom.test.ts` (the heading carries what the one composition
names the selected row, from the bank the mock publishes, and follows selection) and
`tests/e2e/live-plate-audio-access.spec.ts` (Chromium). Sweep: `livePlates.dom.test.ts`'s two
stub cases re-pointed from the `<h3>` to the template line; no e2e addressed the heading by
template name. **(b) PARKED, not built:** a Reset for the position draft — Discard already undoes
edits, and the owner declined a second control for the same gesture. The acceptance bullets
below for (b) are kept as written for the record; they are not owed by any phase.

**What:** two Inspector deltas Phase 5 measured against the rendered reference
(`05-row-inspector.html`, `design.md` §12.3) and ARGUED rather than fixed, because each is a
wording or lifecycle decision rather than a geometry move:

1. **The title.** The reference's head reads an eyebrow `Inspector`, then the ROW's name as the
   heading (`Layer 3`, in a `<bdi>`), then a meta line: status badge · the template's name ·
   a `PVW` mini-badge. The app's panel bar reads `INSPECTOR`, and the body's `<h3>` is the
   TEMPLATE's display name (with the id stub when two templates share a name), then chips
   (status · layer · channel · server). Golden rule 11 — _an operator-facing surface names things
   in the operator's words_, through `operatorRowName` — sits on the reference's side: the
   operator selected a ROW, and the row's name is what he reads under pressure; the template is
   what it carries.
2. **A reset for the position draft.** Phase 5 moved the unapplied on-air position (anchor and
   offsets as typed) into `draftStore` so it survives a selection round trip, with its own dirty
   mark and its own `Apply position` — and deliberately outside DISCARD and the row's UPDATE verb,
   because UPDATE does not send the position (`draftStore`'s header says why a chip that lit for
   it would lie). The reference draws a `Reset` link on the position section (`Discard the
unapplied position draft`). The app's draft today clears only by convergence (the applied
   value catching up) or by prune (the row leaving the stack): there is no way to abandon a
   position edit short of typing it back.

**Why it is an item and not a Phase 5 edit:** (1) is a user-facing wording change with its own
golden-rule-9 sweep (every spec that finds the Inspector's heading by the template name), a
`<bdi>` for a Persian row name beside a Latin template name, and a decision about where the id
stub goes; (2) is a new control with a lifecycle question (does Reset revert to the APPLIED
position or to the manifest default? — the reference reverts to the row's fields, i.e. applied).
Neither is in `PROMPT.md` §5, and Phase 9 re-dresses the Inspector's chrome anyway.

**Acceptance:**

- The Inspector's heading is `operatorRowName(...)` in its own `<bdi>`, the template's display
  name (with its stub when ambiguous, `title` carrying the id) on the meta line beneath; every
  spec that addressed the heading by template name is re-pointed, and the sweep is recorded.
- A `Reset` on the position section drops the item's position draft (`clearPositionDraft` —
  the one export `draftStore` does not yet have) and the picker re-seeds from the applied override
  or the manifest default, exactly as a reselect would with no draft; hidden or disabled when
  the position is clean, present when dirty, and disabled while locked on air.
- `positionPicker.dom.test.ts` gains the reset case beside the round-trip case; `draftStore.test.ts`
  gains the clear case; the e2e `onair-position.spec.ts` drives it once.

- **Cross-refs:** `openspec/changes/runtime-redesign-programme/design.md` §12.1 / §12.3 / §12.7
  (the measured head and the argued deltas); golden rule 11 (`CLAUDE.md`); [[R-040]]'s class (the
  id stub on the heading, which must not be lost in the move); [[B-072]] (the seed rule the reset
  falls back to); [[R-011]] (the picker).
- **Number verification:** as for `R-060` — `R-061` returned no headings anywhere, only the
  registry's prose. **Nothing is implemented by this item.**

## [x] R-062 — the bridge is single-channel in exactly three places: five bulk verbs take `z.void()`, there is no channel-discovery call, and the fixed bank is the app's only channel authority ⟨priority: medium⟩ — ALL THREE GAPS DONE: gap 2 2026-09-23 (`CHANNEL-AUTHORITY-01`), gaps 1 and 3 2026-09-24 (`MULTI-CHANNEL-01`, `openspec/changes/archive/2026-09-26-multi-channel`)

**Filed by `RUNTIME-REDESIGN-01` Phase 7 (2026-09-08), from `design.md` §4 as corrected by owner
answer A3 — a GAP FILED, not a design.** The earlier finding that _"a second channel's rows cannot
be addressed today"_ was too strong and is withdrawn: `itemId` identifies one stack item = one
operator row, `StackItemStateSchema.slot` carries `{ channel, layer, server }`, ids are globally
unique, so `stack.load` / `take` / `update` / `stop` / `out` / `remove` / `setPosition` /
`setActiveLook` / `swapLiveSource` / `setPlateVolume(s)` are ALREADY channel-agnostic. What is
single-channel is exactly this:

**What (the three gaps):**

1. ✅ **DONE 2026-09-24 — `MULTI-CHANNEL-01` §2 B and C (`openspec/changes/archive/2026-09-26-multi-channel`).**
   ~~Five verbs take `z.void()` — `stack.removeAll`, `clearAll`, `stopAll`, `snapshot` and
   `silenceAllLivePlates` — and therefore mean "everything the bridge knows about".~~ The four
   housekeeping verbs take an OPTIONAL `{ channel }` — a bare call is byte-identical, and with a
   channel each acts on that channel alone, fenced, permission-checked and lock-judged on that
   channel. `silenceAllLivePlates` is UNTOUCHED (`z.void()`, unscoped, A16) and is the every-channel
   control; per-channel PANIC is the NEW verb `stack.silence-channel-live-plates`, as the trap below
   required. Independence is proven at the fake's wire with two declared channels
   (`channel-independence.integration.test.ts`, `multi-channel-banks.integration.test.ts`).
2. ✅ **DONE 2026-09-23 — `CHANNEL-AUTHORITY-01` commit 2 (`openspec/changes/archive/2026-09-23-channel-authority`).**
   ~~There is no channel-discovery call on the contract.~~ `channels.list` (+ the per-console
   `channels.changed` push) returns every channel any source names — the Playout's catalogue
   ([[C-039]]) first, then the bank, then channel settings — with `named` / `declared` /
   `permitted` KEPT APART, and `channelIds` reads its `declared` channels first with the two
   sources above as the fallback. ⚠ What it does NOT do, and why it could land at all: commit 1
   (`9d114657`) made the declared bank the only thing that decides what the bridge writes to, so a
   discovered channel is never a writable one. The pre-change text was: _"Nothing asks the bridge
   which channels exist. The renderer's list today is the union of `fixedLayers.config.channel`
   and `channelSettings.settings[].channel` — and is the one function a discovery call would
   feed."_
3. ✅ **DONE 2026-09-24 — `MULTI-CHANNEL-01` §2 A (`openspec/changes/archive/2026-09-26-multi-channel`).**
   ~~`fixedLayers` declares ONE bank on ONE channel (`FixedLayerBankSchema.channel`, documented "one
   channel per bank, v1"), and the bank is the app's channel authority.~~ The station declares ONE
   BANK PER CHANNEL (`FixedLayerBanksSchema`; `fixedLayers.banks` / `set-banks` / `banks-changed`,
   with `config` / `set-config` kept as the one-bank view), and `#declaredChannels()` answers every
   bank's channel through the one predicate. Every producer and consumer was named first
   (`design.md` §1), as the acceptance below required. The bank file keeps a one-channel station's
   v1 object byte for byte; `MockRuntime.load()` writes `item.slot` (the fourth finding).

**Why it is an item and not a Phase 7 edit:** each is a CONTRACT change (a request shape, a new
channel, a schema's cardinality) with producers and consumers on both tiers — precisely what
`PROMPT.md` §7 and §11 forbid a UI phase from inventing in passing. Phase 7 built the UI SHAPE
(a list, a keyed selection, a per-channel Channel tab) so that closing these is a bridge change
and not a redesign.

🔴 **The trap, written here so nobody closes gap 1 by widening it:** `silenceAllLivePlates` takes
no arguments ON PURPOSE. It is PANIC, and the scope of a panic is not the caller's to choose;
channel-scoping it would CHANGE an emergency control's contract, not widen it. Whether a
multi-channel plant wants a per-channel panic beside the station-wide one is the OWNER's decision
and is recorded here as a question, not as a task. The other four bulk verbs are ordinary
housekeeping and can take an optional channel without changing what a bare call means.

✅ **ANSWERED by the owner — A16, `RUNTIME-REDESIGN-01` Phase 8 (2026-09-08).**
`silenceAllLivePlates` STAYS UNSCOPED. It takes `z.void()` on purpose; PANIC's scope is not the
caller's to choose. The scope question is a PRECONDITION OF EVER SHIPPING REAL MULTI-CHANNEL,
decided then, with the operator's workflow in front of us — never in passing, and never by this
item. That is the answer, not an open question. What Phase 8 did instead was make the assumption
VISIBLE where the operator reads it: the plates toolbar's control is `SILENCE ALL BOXES · EVERY
CHANNEL`, its accessible name and tooltip say the same (golden rule 11), so that when
multi-channel arrives the LABEL is the thing that has to change and cannot be forgotten. One
control, its label and its tooltip — no behaviour change, no wire change
(`apps/runtime/tests/liveSourcesPanel.dom.test.ts`, "A16 — the panic label names its scope").

✅ **A16 FOLLOW-UP — ANSWERED by the owner, 2026-09-23 (the precondition above, decided when real
multi-channel arrived — `MULTI-CHANNEL-01`).** When the operator presses PANIC, **only the channel
on screen goes silent.** A **separate, explicit** control silences every channel. Built as the trap
and A16 required: `silenceAllLivePlates` is untouched and IS the every-channel control, placed in
the header beside the channel strip (`SILENCE ALL PLATES · EVERY CHANNEL`), never beside the
per-channel one; PANIC on a channel's view is the NEW verb `stack.silence-channel-live-plates`
(`operator` class, channel-scoped), labelled in A16's form — `Silence all plates · CH n`, accessible
name `Silence all boxes on channel n — …`. The label changed, as A16 built it to. With ONE declared
channel nothing changes: there is no second control, and the toolbar's PANIC is A16's, bare.

⭐ **GAP 1 IS NOW PINNED BY A TEST, and this is the half that makes the item self-defending**
(`RUNTIME-REDESIGN-01` Phase 10, 2026-09-08; `design.md` §17.2).
`apps/runtime/tests/channelIndependence.dom.test.ts` §3 asserts that all five verbs accept
`undefined` and REJECT `{ channel }`, with a positive control beside it so the assertion cannot be
satisfied by a schema that accepts anything. **The day someone adds a channel to one of them, that
test goes red and this entry has to be read before the change lands** — which is the only thing
keeping the ledger and the contract from drifting apart quietly. The test names this item in its
own comment, so the pointer runs both ways.

⚠ **And the reason the same phase could not prove channel INDEPENDENCE at the wire is these three
gaps.** With the bridge single-channel there is no second channel to disturb, so a wire test would
pass because the configuration cannot exist rather than because the property holds. Phase 10 said
so rather than writing one (`design.md` §17.2), and proved what it could at the contract, UI and
store levels instead. A fourth thing surfaced there and is filed with this item: **`MockRuntime.load()`
writes no `item.slot`**, so the app's own mock cannot express two rows on two channels either —
whoever takes this item will want that first, or the UI half stays unprovable after the bridge half
is done.

**Acceptance (when this is taken):**

- [x] A channel-discovery channel on the contract (`channels.list` or the settings list carrying
      it), with `channelIds` reading it FIRST and the two existing sources kept as fallbacks; the
      strip and Station setup unchanged in shape. — **gap 2, done 2026-09-23**
      (`CHANNEL-AUTHORITY-01`). Gaps 1 and 3 below are untouched and still open, and so is
      A16's precondition: PANIC's scope is decided before real multi-channel ships, never in
      passing.
- [x] `removeAll`, `clearAll`, `stopAll` and `snapshot` accept an OPTIONAL channel; a bare call keeps
      its meaning byte for byte (every existing test green unchanged). — **gap 1, done 2026-09-24**
      (`MULTI-CHANNEL-01` §2 B).
- [x] `silenceAllLivePlates` is NOT re-scoped by this item; if the owner wants a per-channel silence it
      is a NEW verb beside PANIC, never a parameter on it. — **the owner wanted it (A16 follow-up,
      2026-09-23): `stack.silence-channel-live-plates`, a NEW verb** (`MULTI-CHANNEL-01` §2 C).
- [x] The bank's cardinality (one bank, one channel) is either kept and stated as the v1 constraint, or
      changed by its own item naming every producer and consumer of `FixedLayerBankSchema` first.
      — **gap 3, changed 2026-09-24 by `MULTI-CHANNEL-01`, which named them first**
      (`openspec/changes/archive/2026-09-26-multi-channel/design.md` §1).

- **Cross-refs:** `openspec/changes/runtime-redesign-programme/design.md` §4 (the corrected
  finding, per namespace) and §14 (Phase 7's UI shape); golden rule 10 (a configuration verb is
  never a playout verb — the bulk verbs' gates must not move); `B-122` (PANIC's scope is the
  ledger, and status is not asked); [[R-030]] (the channel-keyed settings list this would extend).
- **Number verification:** `git grep -n "R-062"` over the tree returned nothing before this entry
  was written. **Nothing is implemented by this item.**

## [x] R-063 — DOCTRINE: a row shows whether a change is DECLARED, APPLIED, or merely UNCONFIRMED ⟨priority: high — two surfaces were reported as contradicting each other and neither was lying⟩ — RECORDED 2026-09-13

⚠ **Cross-reference, 2026-09-15 — `openspec/changes/timing-pass-control/`.** The timing arc
added a per-row CONFIGURATION verb (`stack.set-pass-timing`) that this doctrine governs, and
[[B-248]] is filed under it: a timing set is in flight and the row says nothing, because a
configuration verb does not move the row's STATUS. **This item stays `[x]`** — it is a
RECORDED DOCTRINE, not an implementation item, and flipping it to `[~]` would misrepresent
it as unfinished work. What is unfinished is `B-248`, which has its own number.

**What.** The on-row rendering of golden rule 10 (_a configuration verb is never a playout
verb_), written down so the two are findable from each other:

> **Any action that records an intent which is not yet on air leaves its row in a WAITING
> state until the change is actually applied. The row's state distinguishes DECLARED from
> APPLIED.**

⚠ **And a THIRD meaning exists, which is the one most likely to be re-broken.** A row can be
APPLIED ON OUR SIDE and not yet CONFIRMED BY THE SERVER. That is neither "declared" nor
"done", and the console already renders it — see the answer below.

**Why.** `CONSOLE-LOOK-06` DELTA 9 reported a contradiction: the console says a look press
applies immediately while the row shows an amber clock. Both statements are true, they answer
different questions, and nothing on screen said so.

### The answer, read from the code — it is (c), and the premise needed correcting first

1. 🔴 **THERE IS NO `PENDING` LABEL IN THE PRODUCT.** `git grep` over `apps/runtime/src` and
   `packages/shared-schema/src` finds the word nowhere operator-facing. The amber-clock words
   are **`TAKING`** (`playing` + pending, `colors.pending`, `⟳`) and **`UNCONFIRMED`**, from
   `airStateVisual` in `theme.ts`. So the reported "PENDING" is `TAKING`.
2. **The look press really does apply immediately.** `B-168`, the owner's own decision of
   2026-08-25 (option b): the pick is not staged and `UPDATE` is not involved. `LookPicker`
   renders `· NOW` beside the label and its tooltip says so outright. On the bridge,
   `setActiveLook` reconciles at once when `#ownsLiveSeats(itemId)`; only on a row that owns
   NO seats does it `#recordActiveLook` and stay silent (`B-151`), where the next take seats
   it.
3. **So the amber clock is not "declared, not applied".** `pending` is computed in
   `packages/caspar-client/src/reconciler/reconciler.ts` as
   `!isTerminalStatus(rec.intentStatus) && !this.isConfirmed(rec)` — **an intent was SENT and
   the wire has not answered yet.** A confirmation gap, not a staging gap.

**Verdict: (c).** Applied on our side, pending confirmation from the server. **The hint is not
lying and the state is not lying.** Nothing is reworded, because neither string is wrong;
what was missing was this paragraph.

⚠ **THE PREDICATE IS NAMED FOR LESS THAN IT DECIDES, and it is reported rather than renamed**
(DELTA 9 §1 says not to rename it here). `pending` reads as "waiting"; what it actually
decides is **"the wire has not confirmed this yet"**. A row is `pending` because an intent is
outstanding, never because a change is staged. Anyone reaching for it to mean "declared but
not applied" will be wrong.

**The boundary with the other two surfaces**, so a later change cannot collapse them:

| kind                                   | lifetime                             | what it means                |
| -------------------------------------- | ------------------------------------ | ---------------------------- |
| a TOAST                                | transient, may auto-hide             | this action COMPLETED        |
| a REFUSAL                              | persists until dismissed or resolved | this did NOT happen, and why |
| a row STATE (`TAKING` / `UNCONFIRMED`) | as long as the condition holds       | sent, not yet confirmed      |

**Acceptance.**

- WHEN an action records an intent that is not yet on air THEN its row SHALL show a waiting
  state until the change is applied, and the row's state SHALL distinguish declared from
  applied.
- WHEN a look is pressed on a row that owns live seats THEN the change SHALL be applied
  immediately and the row SHALL show the confirmation-gap state until the wire answers.
- The console SHALL NOT render a state whose meaning is "declared, not yet applied" while the
  action that produced it applied immediately.

## [~] R-064 — the pass and gap controls exist ONLY when the stated Mode is `Loop cycle`; a hidden control sends nothing ⟨priority: high — the console was confidently wrong on the plant's two busiest rows⟩ — FILED 2026-09-16 by `PASSES-CYCLE-ONLY-26` Part A, building in `openspec/changes/timing-pass-control/` §7

**What:** The Inspector's Timing section offers the pass count and the between-pass gap only for
a template whose stated `mode` is `loop-cycle`. `manual`, `auto-out` and `static` never show them
— whatever loops INSIDE the graphic. The `hold` does not decide: `loop-cycle` + `timed` and
`loop-cycle` + `content-driven` both keep them. A row whose controls are hidden sends no stored
override and no draft, on a take or an `Update`.

**Why (owner, 2026-09-16):** on the news ticker `نوار خبر (روی آنتن)` the section read
`Auto-out` / `Content-driven` and still showed `Until stop` / `Count`, a gap box and
`Default (∞)`. Changing them did nothing he could see.

**Measured on the stored records, re-verified at HEAD:**

- `c44d061f…` — the root is `auto-out` / `content-driven`; its ticker `crawl` has `repeat: 2`, so
  the graphic ends by itself after two crawl passes. The root nests `live-dot` →
  `comp-ticker-pulse` («چشمک»): `loop-cycle`, `holdMs: 0`, `repeat: 'infinite'`. **A blinking
  dot.**
- `templateTimingOf` takes `loop` from the first reachable `loop-cycle` instance when the root is
  not one, so the published block was `{auto-out, content-driven, loops: true, repeat: infinite}`
  — the loop fields are the DOT's.
- `applyPassTiming` walks every scope and `setRemainingPasses` returns early on a non-cyclic one,
  so **`Count 2` made the dot blink twice and vanish**, and `Default (∞)` stated the dot's count
  on a graphic that ends after two crawl passes.
- `4ccad4c4…` (same name, older import, root `manual`, crawl infinite) has the same dot and showed
  the same controls under `Manual`.

**The defect class, stated plainly:** a control that names another scope's number and silently
steers a decoration is worse than no control. It is the console being confidently wrong, which is
the one thing an operator cannot defend against — the same standard [[B-143]]'s `assumed` and
[[R-063]]'s DECLARED / APPLIED / UNCONFIRMED doctrine are held to.

**Acceptance:**

- WHEN the stated mode is `loop-cycle` THEN the pass control and the gap control are offered,
  whatever the hold source
- WHEN the stated mode is `manual`, `auto-out` or `static` THEN neither is offered, even where a
  nested scope in the same template loops, and no authored default count is stated
- WHEN a row whose controls are hidden is taken or updated THEN no `__cg.timing` reaches the page
- WHEN a count was stored while the controls were visible THEN it is NOT migrated or deleted —
  only the wire is gated, so a template re-authored as a loop still honours the operator's number

**Notes:** ONE predicate, `templateAdmitsPassTiming` (`@cg/shared-ipc`), with three consumers —
the Inspector's render gate, the console's press/PVW builder (`timingToSend.ts`), and the bridge's
wire gate. Three machines, one spelling (golden rule 6). — THE WRAPPER CASE was established and
deliberately NOT excepted: exporting a starter at its default `entryCompositionId` publishes the
wrapper's `manual` with a loop taken from the graphic inside it, so `logo-bug` @ `comp-logo-bug`
reads `Manual` with no pass controls. The owner decides whether that wants an exception; the
plant's own logo is exported at `comp-logo-mark` and is unaffected. — The Designer ALREADY gated
its own `repeat` control on `mode === 'loop-cycle'`, so the console was the only inconsistent
surface. — NO RE-IMPORT is owed: nothing here touches the page runtime or the import metadata.
— Cross-refs [[R-065]] (Part B — PVW plays the count), [[C-036]] (the latent nested-loop reach),
[[C-034]] (the re-import tax), [[R-063]] (the honesty doctrine).

- **Number:** `R-064`. Verified free at the moment of commit, not of planning:
  `git grep -n --untracked -E "^## \[.\] R-064" -- docs` returned nothing, against a positive
  control on the same regex for `R-063` which returned `runtime.md:3703`.

## [~] R-065 — PVW plays the operator's pass count and gap, not the template's authored defaults ⟨priority: high — the one surface that exists to check a graphic before air was showing a different graphic⟩ — FILED 2026-09-16 by `PASSES-CYCLE-ONLY-26` Part B, building in `openspec/changes/timing-pass-control/` §8

**What:** the rehearsal preview plays the pass count and the between-pass gap the operator has
set, exactly as a take would. The value is the EFFECTIVE one — the staged draft layered on the
stored override — through the SAME builder that decides what an UPDATE press sends. A row with no
override reaches the page with no timing at all, so it runs its authored default.

**Why (owner, 2026-09-16):** in PVW the timing always ran the template's authored defaults. The
logo `آرم (روی آنتن)` set to `Count 1` did not play one pass, and pressing `Update` changed
nothing there either.

**Measured at HEAD before the fix:** `RehearsalFrame` built its payload as
`withCgControl(fields, { look })` — fields and the active look, nothing else — and `PreviewPanel`
handed the frame `fields` (through `buildApplyPayload`) and `activeLookId` and no timing at all.
So the page never received `__cg.timing`.

**This is [[B-151]]'s shape one member later.** PVW once received no LOOK for exactly the same
reason: a third delivery door that the work which added the member never knocked on. The plant
gets `__cg` on `CG ADD` and `CG UPDATE`; the Designer's canvas gets its look by `postMessage`;
PVW got nothing. The lesson that did not carry was that PVW is a DOOR, not a mirror.

⚠ **A discrepancy worth recording, since the prompt's premise differed from the tree.** The
prompt describes the logo as authored `repeat: 'infinite'`. The stored record and the decoded
scene both say `repeat: 2` — the owner re-imported it at 12:51:53Z, nineteen minutes after the
other five records (12:32:39Z), so the prompt described the EARLIER import. The defect is
identical either way: PVW ran the authored number and ignored the operator's.

**Acceptance:**

- WHEN a row whose template loops has a pass count set and is put on PVW THEN the preview page is
  told that count before it is played
- WHEN the operator types into an unrelated field while a rehearsing page is running THEN the
  field edit reaches the page and the count is NOT re-sent
- WHEN a row whose pass controls are hidden ([[R-064]]) is put on PVW THEN its payload carries no
  timing member
- WHEN any row is put on PVW THEN the payload still carries no take token ([[C-013]])

**Notes:** 🔴 THE RELATIVE-COUNT TRAP shaped the design. `__cg.timing.passes` on a RUNNING page
means "passes REMAINING FROM NOW", and the frame's field-push effect re-fires on every draft
change — so folding the timing into that payload would re-arm the count on every keystroke in an
unrelated text box. The timing therefore rides `play()` always (a play SEATS a total) and rides
`update()` only on the first boot and when the value itself changes, through its own effect keyed
on the VALUE rather than on the object. — NOTHING REACHES CasparCG: PVW is a local browser render
([[R-022]]), so this is a preview-only change and no wire verb moved. — NO RE-IMPORT is owed: the
page runtime and the import metadata are untouched. — Cross-refs [[R-064]] (Part A — the gate
this reuses), [[B-151]] (the same door, the look member), [[R-022]] (PVW reaches no plant).

- **Number:** `R-065`. Verified free at the moment of commit, not of planning:
  `git grep -n --untracked -E "^## \[.\] R-065" -- docs` returned nothing, against a positive
  control on the same regex for `R-064` which returned this file.

## [~] R-066 — sign-in surface, permitted-channel strip, viewer state, and retiring the self-declared console name ⟨priority: high⟩ — FILED 2026-09-16 by `PLAYOUT-LINK-01` from [ADR 0010](../adrs/0010-playout-link.md)

<!-- change: openspec/changes/playout-auth-signin/ — the SIGN-IN half only; see the
     unticked bullets below for what remains -->

**What:** The console half of the Playout link. A sign-in surface when the bridge advertises
`auth: 'playout'`; the token held per console and presented on every reconnect; a channel strip
that lists only the principal's permitted channels; a viewer read-only state; and the retirement
of the self-declared operator name together with every copy of its caveat.

**Why:** [[C-037]] and [[C-038]] make the bridge refuse what the principal may not do — but a
refusal the operator cannot anticipate is a console that feels broken. The operator needs to know
who they are signed in as, which channels are theirs, and (for a viewer) that reading is the whole
of it. And once identity is PROVEN, the _"a LABEL you typed, not a verified sign-in"_ caveat stops
being honest and becomes wrong: it would be telling the operator the record is weaker than it is.

**Acceptance:**

- [x] WHEN the bridge advertises `auth: 'playout'` THEN the console shows a sign-in (Persian/RTL,
      shared primitives, no raw controls) over the live stack; PANIC and every intent are refused
      underneath until signed in; and the link indicator names the state in the operator's words
- [x] WHEN signed in THEN the token is held per console, survives a reload, is presented on every
      (re)connect, and is refreshed about 10 minutes before expiry while the page is open; sign-out
      clears it
- [x] WHEN the principal's channel set is known THEN the strip lists ONLY those channels (`channelIds`
      in `features/channels/channelList.ts` gains the principal as an input), and a channel the bank
      names but the principal may not operate is shown READ-ONLY, not hidden
- [x] WHEN the principal is a `viewer` THEN every surface is read-only and says so once, in the
      operator's words — the controls are ABSENT as facts, not greyed out (golden rule 13)
- [x] WHEN identity is verified THEN the Audit panel's _"self-declared label, not a verified sign-in"_
      copy and the operator-name field are RETIRED, and a two-axis `git grep` sweep — by the SENTENCE
      and by the `operatorName` SYMBOL — finds no stale copy in tests, docs or task lists
- [x] WHEN auth is OFF THEN every surface is byte-identical to today

**Candidate, FILED not worked (`BRIDGE-TRUTH-01` §6, 2026-09-23):** rename `LayerRow`'s prop
`operatorName`. It carries the ROW's name (golden rule 11's `operatorRowName`), not an operator's —
which is why the retired symbol cannot be guarded case-insensitively: widening the symbol axis that
way adds 24 files, 23 of them this row-naming meaning. A distinct name for the row's prop would let
a future guard match the bare word and so catch more; it is a rename across the row surfaces, not a
rider on a bridge change.

**Notes:** 🔴 THE SWEEP IS THE HARD PART, and it is a golden-rule-9 sweep on two axes because one
axis provably misses. Measured at `546258d3`: the STRING pass (`self-declared`, case-insensitive)
returns 19 hits in 16 files; the SYMBOL pass (`operatorName`) returns **21 files / 41 hits**
(corrected 2026-09-23 by `BRIDGE-TRUTH-01` §6 — this read "44 files", most likely hits mislabelled as
files; measured with `git grep -c operatorName 546258d3 -- .`: 21 files, 41 hits summed), including
`WebSocketRuntime.ts`, `createRuntimeBridge.ts` and `persistedKeyCensus.test.ts` which the string
pass does not see. And the caveat is BUILT ACROSS LINES in `AuditPanel.tsx:322-325`, so a per-line
grep for `LABEL you typed` finds it in ten test and doc files and MISSES the source it came from —
scan multi-line. Known sites: `apps/runtime/src/renderer/features/audit/AuditPanel.tsx` (~293,
~323, ~340), `apps/runtime/src/platform/operatorName.ts:12`,
`apps/runtime/src/shared/runtime-bridge.ts:562`, `packages/shared-ipc/src/ws-frame.ts:93`,
`tools/caspar-bridge/src/actor-context.ts:10`, `tools/caspar-bridge/src/bridge.ts:903`,
`tools/caspar-bridge/src/caspar-runtime.ts:507`, `docs/prd/runtime.md:2910` (inside [[R-054]]'s
notes), `docs/prd/bugs-runtime.md:3683` and `:9687`, plus four e2e/dom specs and five spec/design
files under `openspec/changes/`. — The persisted key `cg.runtime.operatorName` retires with the
field; `persistedKeyCensus.test.ts` is a consumer. — An E2E is OWED (this renders; golden rule 12).
— `docs/operator-guide/README.md` gains a sign-in paragraph. — [[R-054]] records the operator-name
field as a setting that must MOVE into the Settings shell _"and the honesty caveat travels with
it"_; this item retires both instead, so R-054's bullet must be updated rather than left
contradicting. — Depends on [[C-037]] and [[C-038]]. Cross-refs [[R-062]], [[C-039]], [[B-141]],
[[B-153]], [[R-017]], [[R-022]].

- **Number:** `R-066`. Verified free at the moment of commit, not of planning:
  `git grep -n --untracked -E "^## \[.\] R-066" -- docs` returned nothing, against a positive
  control on the same regex for `R-065` which returned `runtime.md:3830`. The registry's dated
  pointer independently reads `R-066`.

## [x] R-067 — The bridge as a Windows service that survives CG Control closing ⟨priority: medium⟩ — FILED 2026-09-23 by `DESKTOP-APPS-01` §4 · → built by `CENTRAL-BRIDGE-01` (v3) as **CG Bridge** · archived 2026-09-30 (`openspec/changes/archive/2026-09-30-central-bridge`) · owed: the `.111` run

**What.** Run CG Control's bridge as a service, so closing the window or logging off does not stop
control. **Why.** Today closing CG Control stops the bridge: air keeps playing (CasparCG holds it)
and the next launch re-adopts from the ledger ([[B-225]]), but nothing can be taken or cleared
until the app is open again. **Acceptance:** WHEN CG Control's window closes THEN the bridge keeps
running AND the next window attaches to it rather than starting a second one.
**→ Built by `CENTRAL-BRIDGE-01` (v3, 2026-09-30), under the Playout team's rules
(`docs/integration/playout/PLAYOUT-CG-RESPONSE-BRIDGE-HOST-v1.md`).** The bridge becomes **CG Bridge**,
its own per-machine installer and a Windows service on the Playout machine (or a server beside it):
automatic start, restart on failure, no service dependency on `ApasaiEngine`, state and logs under
`%ProgramData%\CG Bridge\`, configured by command line and by file, a fixed `/health` the Playout's own
page reads. CG Control no longer starts a bridge ([[R-068]]). The service's acceptance is the change's
spec (`desktop-delivery`, `runtime-caspar-bridge`).

## [x] R-068 — One CG Control per channel ⟨priority: low⟩ — FILED 2026-09-23 by `DESKTOP-APPS-01` §4 · → built by `CENTRAL-BRIDGE-01` (v3): one bridge per Playout, every CG Control a console of it · archived 2026-09-30 (`openspec/changes/archive/2026-09-30-central-bridge`) · owed: the `.111` run

**What.** Two CG Control installs driving the same channel run two bridges with two live-layer
ledgers, and neither knows of the other. **Why.** Recorded, not solved: the install-time rule
(ADR 0011) is one CG Control per channel. **Acceptance:** WHEN a second station declares a channel
another already drives THEN the second is told so before it can take.
**→ Built by `CENTRAL-BRIDGE-01` (`0.10.0`), the owner's decision of 2026-09-29:** one bridge per
Playout — a Windows service on the Playout machine or a server beside it, started with the system —
that every CG Control connects to with the Playout's sign-in; CG Control becomes the console only, and
the operator still types only the Playout address. Two bridges on one channel stop being a supported
case. Open for its design: the Playout team's agreement to host it; the console ↔ bridge connection
over the network (authentication, [[B-262]]); two operators on one channel (the lock); the backup
Playout. Until then the `0.9.1` install guide states the limit: one channel is driven from one CG
Control at a time. `RELEASE-091-01` (DELTA B) fixes the part that holds whoever clears our layer
([[B-292]]); what the owner saw station B show at its start is recorded as UNCONFIRMED until he says.
**The built shape (`CENTRAL-BRIDGE-01` v3, 2026-09-30).** CG Control is the console only: no sidecar,
no Node. It finds CG Bridge on the Playout host at `5280` from the Playout address the operator types (an
admin can set another address in Station setup), signs in to the Playout directly with D1 from its native
side (no `Origin`), and presents that token on every connection; the bridge verifies it (signature,
issuer, audience, expiry, D9) and scopes both commands and the state it pushes to the token's
`cg_channels` — a console holds nothing the bridge does not ([[B-262]] closed). The bridge keeps the one
stack, template store and ledger per Playout and pushes one state to every console; two consoles on one
channel are serialised by its seat locks, and each audit row names the user and the console machine. The
console and the bridge must share `major.minor`, else one line and no command. **Acceptance (added):**
WHEN console A takes a multi-box page THEN console B shows it ON AIR within a second, AND WHEN B clears it
THEN A shows it cleared within a second with no box left on air (control: another item on the channel
stays ON AIR on both); WHEN a console closes THEN nothing on air changes and a new console sees it. **Filed
beside it:** [[R-078]] (an exclusive lock for two operators on one channel), [[R-079]] (a standby bridge on
the backup Playout).

## [x] R-069 — Choosing a channel that is already on air warns first ⟨priority: high⟩ — FILED AND DONE 2026-09-23 by `DESKTOP-APPS-01-D` d

**What.** First-run and Station setup's Change channel… read the chosen channel's occupancy after the
connection is written and before the channel is declared; a channel already on air with somebody
else's content earns one line — the channel's name, its number and the layers in use — and a second
press ("Use this channel anyway"). **Why.** The owner declared the Playout's programme channel with
nothing to tell him it was on air. It is not a block: at a client, CG graphics do belong on the
programme channel, above the Playout's layers. **Acceptance:** WHEN the admin picks a channel
carrying another system's producer THEN one warning line appears and the channel is declared only
on a second press; WHEN the channel is empty THEN no warning. Tests: `firstRunChannelStep.dom.test.ts`,
`one-channel-station.integration.test.ts` (d).

## [x] R-070 — A new station shows five rows per band, not thirty ⟨priority: medium⟩ — FILED AND CLOSED IN CODE 2026-09-26 by `FIELD-FIXES-01` I · archived 2026-09-27 (`openspec/changes/archive/2026-09-26-field-fixes`)

**What.** A bank made for a new channel (first-run, or a channel Change channel… adds) shows five rows
of each band — templates 99–95 and beds 59–55 — and hides the rest, once the channel's occupancy is
read. A row carrying anything stays shown; an unknown reading shows every row; a bridge refusal falls
back to every row. **Why.** After first-run the owner's Layers tab read 30/30 rows with the beds out
of sight. **Acceptance:** WHEN first-run declares two channels the tap reads THEN each shows 99–95 and
59–55 and the rest hidden; WHEN a layer carries a producer at the read THEN its row stays shown; WHEN
the channel cannot be read THEN every row is shown. An existing station's saved rows are unchanged.

## [x] R-071 — Media plates — when hidden, loop, freeze at end, transport ⟨priority: high⟩ — FILED AND CLOSED IN CODE 2026-09-28 by `MEDIA-PLATES-01` (v2) · archived 2026-09-29 (`openspec/changes/archive/2026-09-29-media-plates`) · the owner's real-video check PASSED 2026-09-29 (`P-058`)

**What.** Each bound clip carries two settings, station-wide, on its bound-media reference: `loop`
(default off) and `whenHidden` — `pause` (the default: paused and muted, still seated, resumed from
the same frame when a look shows it again), `restart` (torn down and played from the beginning, as
every clip was before) or `continue` (keeps playing, hidden and muted). A clip that is not looping
freezes on its last frame at its end — 2.5.0's ffmpeg producer does it, nothing is sent. An on-air
row's media plate has Play/Pause and Restart, its remaining time (`−0:12`) only when the server
reports the clip's time, and `Paused` / `Ended`. **Why.** A clip in box 2 of a two-box look was torn
down whenever a one-box look hid it and started again from the beginning, on the premise that a held
clip "runs to its end and comes back black" — false on 2.5.0; vMix, TriCaster, Cinegy and Viz all
make it a per-clip setting plus transport on air. **Acceptance:** WHEN a look hides a `pause` clip
THEN it is sent `OPACITY 0` and its mute in the switch's committed batch, then `PAUSE`, and no `CLEAR`;
and WHEN a look shows it again THEN `RESUME` with its declared volume, on the same layer, before the
reveal is committed. WHEN it is `continue` THEN only the hide and the reveal are sent. WHEN it is
`restart` THEN the teardown and a fresh `PLAY` happen as before. WHEN Loop is on THEN the `PLAY`
carries `LOOP`, and a change reaches a playing clip at once (`CALL … LOOP 1|0`). WHEN the operator
presses Pause, Play or Restart on an on-air row's clip THEN `PAUSE`, `RESUME`, or `CALL … SEEK 0` then
`RESUME` is sent; it is refused with nothing sent for a live input, a plate not seated, a row not on
air, a viewer, another channel's operator and a locked console. WHEN the server reports no time THEN
no number is shown. A live-input plate's hold, release and wire are byte-identical to before.
**The owner's decisions (2026-09-28, `FOLLOWUPS-01` D — recorded, no code change):** `Loop` stays a
checkbox; a clip on air across the upgrade gets its transport record at its next take.
The Playback popover places the Loop checkbox next to its label at the start of the row
in all three interface languages. See `openspec/changes/compact-media-loop-control/`.
**The owner's real-video check — PASSED (2026-09-29):** on `pnpm dev:station --fake --caspar
127.0.0.1:5250` against his own CasparCG ([[P-058]], task 5.4 of the archived `dev-local-caspar`), real
clips load, and he then asked for the archive. Recorded by `CLIENT-TEST-RELEASE-01` (v1) B5.

## [x] R-072 — Each channel keeps its own Source defaults; a take refused for having no band is a row line ⟨priority: high⟩ — FILED AND CLOSED IN CODE 2026-09-28 by `CHANNEL-SOURCES-01` (v1) · decision 1 STOPPED, then decided → `R-073` · archived 2026-09-29 (`openspec/changes/archive/2026-09-28-channel-sources`)

**What.** (2) Source defaults are kept per channel, keyed (channel, template, plate); every reader —
take, look switch, swap, restore, the Inspector's `Default (…)`, the Source defaults dialog, PVW —
reads the row's own channel. On the first load, the station-wide defaults become every declared
channel's own copy and the file is rewritten; a channel declared later starts from a copy of the
template's defaults. The dialog edits the channel of the row it was opened from and is titled
`Source defaults · CH n`. (3) A take refused because no plate band is declared is one line on its row
and in its Inspector — `<row>: no live source layer band is declared — nothing was sent.` — in that
channel's view only, with no banner. **Why.** The owner's check on `dev:station --fake` (2026-09-28):
changing Source defaults on channel 2 changed channel 1's too, and a take of `Bed 59` was refused with a
console-wide banner. **Acceptance:** WHEN a default is changed on CH 2 THEN CH 1's default and its take
are unchanged, and CH 2's take uses the new one; WHEN a station-wide file is first loaded THEN every
declared channel holds its own copy and a take is unchanged, and a second load copies nothing; WHEN a
channel is declared later THEN it starts from a copy; WHEN a take is refused for having no band THEN
its row carries one line and no banner is raised. **Decision 1 — no hand-declared band before a take
(the effective band is the declared one, else 60–79) — is STOPPED** at the prompt's hard stop: the
design record says the band is DECLARED, never defaulted, and gives a reason — defaulting it would be
this project choosing layer numbers for a plant it cannot see, and a station whose reservation already
sits inside the band would fail to boot on upgrade (`packages/shared-ipc/src/channels/sources.ts:426`,
`openspec/changes/live-source-multibox/tasks.md:935`). The owner decides whether that reason still
stands; until then a station with no band still refuses a take — as one row line. ⚠ **Decided
2026-09-28 by the owner** — see [[R-073]]: a Playout-linked station with none declared is given 60–79,
unless its own config claims a layer there.

## [x] R-073 — A station linked to the Playout gets the plate band 60–79 with no hand step, unless it claims a layer there; Source defaults obey the channel grant ⟨priority: high⟩ — FILED AND CLOSED IN CODE 2026-09-28 by `PLATE-BAND-01` (v1) · archived 2026-09-29 (`openspec/changes/archive/2026-09-28-plate-band`) · the owner's `dev:station --fake` check still open

**What.** A station linked to the Playout (its auth config names one) that declares no plate band seats
its plates in 60–79, unless its own config claims a layer there — a reserved playout layer, a bank row or
bed, or a dynamic policy range — when it gets no default and a take with plates is refused as one line on
its row, as before. A declared band is used exactly as declared; a station not linked to the Playout keeps
the declared band or none. The default is computed and never written into the station's config, so a
station boots whatever its config holds. Station setup → Live sources shows the band in force and says
`default` when it is the computed one (`Currently 60–79 · default · 20 layers.`); the bridge's boot line
names it and why. **Why.** `CHANNEL-SOURCES-01` stopped its decision 1 on the design record's two reasons
([[R-072]]); the owner answered both (2026-09-28): the contract fixes a Playout-linked plant's layers (the
Playout owns 1–49; CG Control 50–99 — beds 50–59, plates 60–79, template rows 80–99), and a reservation
inside the band becomes the condition for no default rather than a boot failure. **Acceptance:** WHEN a
linked station with no band declared and nothing of its own in 60–79 takes a two-plate template THEN both
plates are seated in 60–79 and nothing is written to its config; WHEN 70–79 is declared THEN it is used as
declared; WHEN its config reserves layer 65 THEN it gets no default and the row line appears; WHEN it is not
linked THEN today's rule holds; WHEN its config reserves 60–79 THEN it boots unchanged; WHEN Station setup
opens on the default THEN it reads `60–79 · default`.

**Source defaults obey the channel grant.** A `sources.set-assignments` is judged by the permission gate on
the channels whose Source defaults it changes: a principal whose grant (`cg_channels`) does not hold one of
them is refused with the gate's existing sentence (`This sign-in does not cover channel N, …`), and nothing
changes; `"*"` holds every channel. A channel whose defaults are sent back as they were is not judged — the
console sends the whole set. The write stays `station-admin`, so an operator-role principal is refused by
role first, as before. A channel-scoped lock judges the same channels (flagged in the report: under a lock
on channel 1, a channel-2 save now passes it). **Found, not changed:** "Delete from station" and a
re-import rewrite a template's defaults on every channel, so a station-admin not holding one of them is
refused that rewrite. **Acceptance:** WHEN a station-admin holding CH 2 only changes CH 1's defaults THEN it
is refused and nothing changes there; WHEN it changes CH 2's THEN they change; WHEN a `"*"` station-admin
changes both THEN both change.

## [x] R-074 — Each channel has its own template list: import, delete and re-import act on the current channel only ⟨priority: high⟩ — FILED AND CLOSED IN CODE 2026-09-29 by `CHANNEL-TEMPLATES-01` (v1) · archived 2026-09-29 (`openspec/changes/archive/2026-09-29-channel-templates`) · its open points for the owner stay open

**What.** Each CasparCG channel keeps its own template list over one shared store of versions. The picker
shows the current channel's list; `Import a .vcg` (or a dropped `.vcg`) adds to it only; the row's delete
icon — `Remove <name> from CH n`, its confirm naming the channel — removes from it only, refused while a row
on that channel holds the template. A re-import moves the current channel alone to the new version; other
channels keep theirs until they re-import. One stored file per version, however many channels list it; a
version's file goes only when no channel lists it and no row holds it, and a page on air keeps its file and
its serve path. Every action is judged on the current channel alone (fence, grant, lock). No template action
writes Source defaults: a re-import keeps the channel's defaults for plates that still exist, and a default
for a plate that is gone is ignored, never deleted. On the first load every declared channel lists the
station's library; a channel added later starts empty. **Why.** `PLATE-BAND-01` found that "Delete from
station" and a re-import rewrote a template's defaults on every channel, so a channel's own operator was
refused them ([[R-073]]); the owner's model (2026-09-28) is one programme and one operator per channel.
**Acceptance:** WHEN an operator holding CH 2 only imports, re-imports and removes on CH 2 THEN none is
refused and CH 1's list, rows, defaults and on-air page are unchanged, while the same acts on CH 1 are
refused by the grant; WHEN the same `.vcg` is imported on CH 1 and CH 2 THEN one file is stored, and a
re-import on CH 2 gives CH 2 the new version while CH 1 keeps the old, both served; WHEN a template is
removed from CH 2 while CH 1 lists it THEN the file stays, and from the last channel with no row holding it
THEN the file goes; WHEN a row on CH 2 holds it THEN its removal on CH 2 is refused; WHEN the station first
loads THEN every declared channel lists today's library once; WHEN a page is on air on CH 1 THEN every act on
CH 2 leaves its serve path byte for byte. **Open for the owner:** a "Change channel…" move starts the new
channel empty (the old list stays dormant); template audit rows name no channel; same-channel re-delivery is
still local-wins (`B-085`); a browser's record from before the change re-delivers only as a restore (never
a replacement), and not at all once a channel has removed it.

## [x] R-075 — The Playout's running playlist as a plate source ⟨priority: medium⟩ — FILED 2026-09-29 by `RELEASE-091-01` §6.1 · ANSWERED by `PLAYOUT-CG-RESPONSE-PLAYLIST-AUDIO-v1.md` §1 (Playout `2.9.2`) · BUILT by `PLAYOUT-FEATURES-01` C (§3) · archived 2026-10-03 (`openspec/changes/archive/2026-10-03-playout-features`) · owed: `2.9.2` on `.111`

**What.** A channel's running playlist appears inside a CG box — a squeeze-back or an L-shaped look —
with our graphics around it. It comes from the Playout as a D10 input (for example a `route` to the
layer the playlist plays on), the operator picks it in the Inputs tab like any input, and it starts
silent under rule 2 ([[B-289]]). **Why.** The owner asked for it on 2026-09-29. **Depends on:** the
Playout's answers — whether D10 can list "the playlist output of channel N", what the route points at
when the playlist uses several layers, the delay on the same channel, the route across an event
change, a pause and a core reset, the D10 shape and the build. Nothing is built before them.
**Acceptance (to confirm with the answer):** WHEN the operator binds a plate to a channel's playlist
output THEN the box shows what the playlist airs, never our own layers 50–99, and it is silent until
raised.

**Answered (`2.9.2`) and built (`PLAYOUT-FEATURES-01` C, 2026-09-30) — with one change to the acceptance
above: the box is NEVER raised.** D10 lists a `pl-<code>` row per programme channel: a `route` to that
channel's playout layer L (read from D10, never assumed 5) with `playlistOf`. Their rules, kept: exactly
`route://N-L` (never `route://N`, never `NEXT`/`BACKGROUND`, never `BUFFER`); nothing ever sent to layer L;
the box ALWAYS at `VOLUME 0`, because the route carries the programme sound again (≈ +6 dB, no
normalisation). **Built:** the row is listed in the Inputs tab under its D10 name, disabled with its reason
in words when `available: false`; the seat writes the box's volume 0 whatever intent was armed, a raise is
refused by the bridge (`playlist-audio-locked`) and every audio control is disabled with `Programme sound
is already on air`, the pill reading `Locked · 0`; the send guard now refuses ANY targeted verb to a layer
outside 50–99 the station does not own (it refused only `CLEAR` before — `design.md` §0.1), refuses every
command to L even then, a route's `NEXT`/`BACKGROUND`/`BUFFER`, and a `VOLUME` above 0 on the box; the
reveal waits two ticks of the route's own rate (never under 80 ms), so it lands a full tick after the
`PLAY` takes effect (the fixed 80 ms fell short below 25 fps). What the box shows follows the playlist
(their §1.5): a stop is transparent; a core restart takes the box off (the restart notice, PUT BACK ON AIR);
the Playout's own `CLEAR N` on an unlicensed channel is named by `B-292`'s notice (`R-077`); a per-channel
tick error that clears the box with no `epoch` change is caught by `B-292`'s silence check (`design.md`
§0.4). **Tests:** `route-plates.integration.test.ts` (C), `amcp-guard.test.ts`, `playout-sources.test.ts`,
`sourcePicker.dom.test.ts`, `playlistAudioLock.dom.test.ts`, e2e `playlist-output.spec.ts`. **Owed:** `2.9.2`
on `.111`, where both channels' L is 5.

**Owner follow-up (2026-10-26; built by `route-plates` §6.6g).** WHEN the Inputs tab contains one or
more D10 rows carrying `playlistOf` THEN those rows are the first rows inside the Inputs list, even when
unavailable. Station setup → Live sources uses the same order (owner follow-up, 2026-11-12).
Their D10 order, and the D10 order of every remaining input, is preserved. The separate
`None` choice, Media tab, availability reasons and compatible-channel rules are unchanged.

**Owner follow-up (2026-11-17).** The shared SourcePicker opens a large modal with Inputs
and Media. Show larger 16:9 source pictures and library posters. Keep the source names,
availability, origin and input audio levels visible while choosing. Media preview within the
modal offers Play, Pause, Stop and a seek bar. Where Playout provides only timed snapshots,
label the preview as sampled and silent. Preview operations leave the assigned source, PVW
and PGM intact. Applying a choice follows the existing caller's draft or source-selection
rules. Escape or Cancel restores focus to the field and abandons the preview.

Inputs opens in Grid view, with the source name under its picture and the vertical meter beside
the picture. Grid adapts to the window width. List view is available in the same tab. Both views
use the same source order, filtering, selection and input check actions.

## [x] R-076 — PGM audio in CG Control, in sync with the PGM picture, with a VU meter ⟨priority: medium⟩ — FILED 2026-09-29 by `RELEASE-091-01` §6.2 · ANSWERED by `PLAYOUT-CG-RESPONSE-PLAYLIST-AUDIO-v1.md` §2 (Playout `2.9.2`) · BUILT by `PLAYOUT-FEATURES-01` E (§5) · archived 2026-10-03 (`openspec/changes/archive/2026-10-03-playout-features`) · owed: `2.9.2` on `.111`

**What.** The programme's sound in CG Control, in sync with the PGM monitor's picture, and a VU meter
like the Playout's own. It REUSES the Playout's way of syncing audio and its level source — no second
method is invented. **Why.** The owner asked for it on 2026-09-29; the PGM monitor today shows the
Playout's return picture without sound. **Depends on:** the Playout's answers — how its client keeps
sound and picture together (one stream or two, buffering, timestamps, latency), where its meter reads
levels (OSC, an endpoint, or the stream), the scale and ballistics, and whether CG Control may read
the same audio and levels with D4/D10's authentication. **Acceptance (to confirm):** WHEN the PGM
monitor shows a channel THEN its sound plays in sync and the meter moves as the Playout's does.

**Answered (`2.9.2`, PLAYLIST-AUDIO §2) and built (`PLAYOUT-FEATURES-01` E, 2026-10-01).** Their client keeps
sound and picture as two separate streams with no timestamp and no comparison — "in sync" means each path as
short as it can be — and meters from the engine (`GET /api/cg/meters`, SSE, D4/D10 authentication), not from
the stream. Built to that, reusing their method and never a second one: CG Bridge relays the core's
`/audio.wav` as `/pgm/<n>/sound` behind a ticket for the sound (one reader per channel; no `.wav` and
`application/octet-stream`, because a download manager's browser hook swallows a `.wav` typed `audio/wav` —
measured on the dev host), and reads the meters stream ONCE with its own session, relaying each reading only
to a console holding its channel. The console plays the sound by their client's buffer rules (30 → 90 ms, the
150 ms cap), behind a speaker on the PROGRAM strip that is off by default and remembered per console, and
draws the measured output buses beside the picture on a linear dBFS scale. The bus count follows the feed.
Levels update the DOM directly and a stale feed keeps its last count with the bars at the floor. The short-term
loudness badge keeps its three tones and pulses while the limiter works. Tests: `pgm-audio.test.ts`, `playout-meters.integration.test.ts`,
`pgmAudioPlayer.test.ts`, `meterScale.test.ts`, `programMeter.dom.test.ts`, e2e `programme-sound.spec.ts`.
**Owed:** `2.9.2` on `.111` (the meters endpoint), and a listen on the plant.

**Monitor volume** — `openspec/changes/local-program-monitor-volume/`. Set the local speaker
level from the PGM strip and remember it on this console. A volume change keeps the stream connected
and leaves the engine's meter readings and programme signal intact.

**IDM — recorded, nothing to change (`RELEASE-0111-01-A` A5; `PLAYOUT-CG-RESPONSE-0110-111-v1.md` §1).** Their client
`2.9.3` reads the core's `/audio`, not `/audio.wav`; the core itself is unchanged and serves any path that
carries `/audio` (measured on `.111`: `GET http://127.0.0.1:9250/audio` → `200`, `RIFF`/`WAVE`). CG Bridge's relay
reads the core upstream from Node, never through a browser, so no download manager's hook can touch that read;
and the console's own path is already `/pgm/<n>/sound`, typed `application/octet-stream`.

## [x] R-077 — CG Control licensed through the Playout's dongle ⟨priority: medium⟩ — FILED 2026-09-29 by `RELEASE-091-01` §6.3 · ANSWERED by `PLAYOUT-CG-RESPONSE-LICENSE-v1.md` (Playout `2.9.2`) · BUILT by `PLAYOUT-FEATURES-01` D (§1) · archived 2026-10-03 (`openspec/changes/archive/2026-10-03-playout-features`) · owed: `2.9.2` on `.111`

**What.** CG Control works with a Playout only if that Playout's license includes CG Control. The
Playout is the only license authority: it refuses an unlicensed CG Control at the `cg-admin` sign-in
and at the AMCP approval; CG Control holds no license file and no dongle; CG Designer needs no
license. CG Control shows the refusal in one line of words. **Losing the license on air (proposed):**
nothing on air is cleared; new takes are refused with the reason; removals still work; the full
refusal applies at the next sign-in. The fake Playout will model "licensed" and "not licensed" when
this is built. **Why.** The owner asked for it on 2026-09-29. **Depends on:** the Playout's answers —
whether the dongle can carry a CG Control feature (and a count), the refusal's error code, a claim or
an endpoint for the state, their own rule when the dongle goes, a development license for CI, and
the build. **Acceptance (to confirm):** WHEN the Playout's license lacks CG Control THEN the sign-in is
refused in one line and nothing can be taken; WHEN the license goes while graphics are on air THEN
nothing is cleared, new takes are refused with the reason, and removals still work.

**Answered (`2.9.2`, `PLAYOUT-CG-RESPONSE-LICENSE-v1.md`) and built (`PLAYOUT-FEATURES-01` D, 2026-09-30).**
The dongle carries a `cg` bit and a CG channel cap; the Playout refuses D1/D2 with `403 cg_not_licensed`
(built by `CENTRAL-BRIDGE-01-A`), serves `GET /api/cg/license` and adds `cgLicensed` to each D4 row. CG
Bridge reads the license beside D9 (at most once a minute, after its own sign-in, the last value KEPT
while the Playout cannot be reached, `404` read as "not served"), pushes it to every console, and refuses
a take where `licensed` is `false` or the channel's `cgLicensed` is `false` (while D4 is unread, the
license's own channel list) — before anything is sent, with the Playout's message on the row. Clears,
stops and removals pass; nothing on air is cleared by us. The strip marks the channel (` · NO CG
LICENSE`, the reason on hover); a station admin sees one line in `grace`; a layer found cleared while D4
reads the channel `unlicensed` is named `Cleared by the Playout: its license` (the Playout's OWN rule,
`B-292`'s notice). Tests: `cg-license.integration.test.ts`, the cause case in
`media-plates.integration.test.ts`, `cgLicense.dom.test.ts`, e2e `channel-air.spec.ts` (D). **Test
switches on a real engine** (their §6): `APASAI_LICENSE_BYPASS=1` (license off, CG allowed, no cap) with
`APASAI_LICENSE_CG=0` (not included) or `=N` (a cap of N); `.111` runs with the bypass on and no
`APASAI_LICENSE_CG`, so after `2.9.2` it reads licensed with no cap. **Owed:** `2.9.2` on `.111`.

**⚠ Recorded limit — not built around (their §5).** On loopback, AMCP cannot be locked by a license: the
core's AMCP has no authentication and no per-layer permission, and loopback is outside the firewall, so
any local process — a modified or unlicensed bridge on the Playout machine included — can send any AMCP
command. The token gate (D1/D2) and `/api/cg/license` hold our own bridge and consoles; against a
modified bridge they are advisory. A hard lock needs new work in their C++ core (an authenticated AMCP
handshake, or a per-connection layer limit), which is not planned. For a bridge on another machine the
Playout's AMCP allow list and firewall remain the real barrier.

## [ ] R-078 — Two operators on one channel: an exclusive lock ⟨priority: low⟩ — FILED 2026-09-30 by `CENTRAL-BRIDGE-01` (v3) §B · filed only

**What.** With one bridge per Playout ([[R-068]]) two consoles may drive one channel at once: the bridge
serialises their commands through its seat locks, and every audit row names the user and the console
machine, but neither console can hold the channel for itself. An exclusive lock would let one operator
take a channel so another console sees it held (by whom, from which machine) and cannot take or clear
there until it is released or expires. **Why.** The owner asked for no exclusive lock in `0.10.0`
(`CENTRAL-BRIDGE-01` §B). **Acceptance (sketch):** WHEN console A holds CH 2 THEN console B's takes and
clears on CH 2 are refused with a line naming A's user and machine, and B's other channels are
untouched; WHEN A's console closes or its hold expires THEN CH 2 is free.

## [ ] R-079 — A standby bridge on the backup Playout ⟨priority: medium⟩ — FILED 2026-09-30 by `CENTRAL-BRIDGE-01` (v3), from the Playout team's rule 10 · filed only

**What.** One CG Bridge per Playout runs on the primary machine and drives the backup's core across the
network (`OSC SUBSCRIBE` to the backup, the primary's IP on the backup's AMCP allow list). If the primary
MACHINE dies, the backup keeps airing and our layers 50–99 there stay as last set, but no command reaches
the backup until a bridge does, and every console loses `5280` with the primary. A standby bridge on the
backup machine, reading the same stores, would take over. **Why.** The Playout team's answer to
`CG-CONTROL-ASK-BRIDGE-HOST-2026-09-29.md` §2.5 (`PLAYOUT-CG-RESPONSE-BRIDGE-HOST-v1.md` §5); out of
`0.10.0` by the owner's scope. If only the bridge dies there is no failover — failover follows the
primary ENGINE's death, not the bridge's. **Acceptance (sketch):** WHEN the primary machine is lost THEN
the consoles reconnect to the standby bridge and the on-air record is the same as the primary's was.

## [~] R-080 — CG Control's first question says CG Bridge's address may stay empty, and first-run says where CG Bridge was found ⟨priority: medium⟩ — FILED 2026-10-03 by `CONSOLE-POLISH-01` (v3) §5 · `openspec/changes/console-polish/`

**What:** the `CG Bridge address` field reads `Found automatically` while empty, with one hint line under it:
`Leave empty unless CG Bridge runs on a separate server.` Once connected, first-run's check names where CG
Bridge was found: `CG Bridge found at <host>:<port>`. **Why:** the owner's own-PC run of `0.10.0`
(2026-09-30): nothing said the field could be left empty. **Acceptance:**

- WHEN CG Control asks its first question THEN the CG Bridge field is empty with the placeholder and the one
  hint line
- WHEN the console has connected THEN first-run's check carries `CG Bridge found at <host>:<port>`

## [~] R-081 — First-run's check reads in the order things happen, grouped, and runs again from Station setup ⟨priority: medium⟩ — FILED 2026-10-03 by `CONSOLE-POLISH-01` (v3) §6 · `openspec/changes/console-polish/`

**What:** the check's lines in four visible groups — **Reachable** (the Playout, CG Bridge), **Versions**
(CG Bridge against this console), **Sign-in** (this console's, then CG Bridge's own session), **After
sign-in** (CasparCG through CG Bridge, OSC, the CG license, the channels, where things run) — the same list
in first-run and in Station setup, where a station admin runs it again. **Why:** the owner's run: the
"waiting for sign-in" line sat in the middle of the list. **Acceptance:**

- WHEN the check is shown THEN its lines are grouped and ordered as above
- WHEN no one has signed in THEN every line of the last group waits, and none fails for it
- WHEN a station admin opens Station setup THEN the same check runs again there

**Notes:** the Playout publishes no build number to CG (none in D1–D11, the license read or the API's
headers, which say `Server: Kestrel`), so the Versions group holds CG Bridge's; the Playout's build joins
it when the Playout publishes one.

## [~] R-082 — One sign-in look: the Playout sign-in, CG Bridge's sign-in and first-run ⟨priority: medium⟩ — FILED 2026-10-03 by `CONSOLE-POLISH-01` (v3) §7 · `openspec/changes/console-polish/`

**What:** one centred card on the dark ground, with the Apasai mark and the product name, the app's
version at its foot, labelled fields, a show/hide control on every password, Enter submitting from any
field, and one error line in the message style (a Persian message from the Playout as it is, right to
left), in the splash's visual language. **Why:** the owner's run of `0.10.0`. **Acceptance:**

- WHEN any of the three is shown THEN it carries the mark, the product name and the version
- WHEN the password's show control is pressed THEN the password reads as text, and back
- WHEN Enter is pressed in any field THEN the form submits
- WHEN the Playout refuses with a Persian message THEN that line reads right to left, as sent

**Notes:** `@cg/splash-kit` holds the splash's timing only; its visual language — the mark, the ground,
the type — lives in `apps/runtime/index.html` and the `--r-splash-*` tokens.

## [~] R-083 — The audit log is paged from CG Bridge, filtered there, and browsable in detail ⟨priority: medium⟩ — FILED 2026-10-03 by `CONSOLE-POLISH-01` (v3) §9; expanded by the owner 2026-11-02 and 2026-11-04 · `openspec/changes/console-polish/`

**What:** CG Bridge reads the audit newest first with an opaque cursor and never reads more than the
requested page. CG Control presents explicit 25-row pages with Previous/Next controls; filters (channel,
user, action, result), search, and an inclusive From/To date range run on CG Bridge before a page is cut.
Selecting a row opens a persistent details pane with the complete event facts and copyable technical ids,
while the table keeps the operator-facing summary. A new matching row appears live on page 1; while another
page is open it is announced without shifting the page. The audit file rotates by day and by size and keeps
a set limit; `Download logs` carries every kept audit file. The table has a dedicated Channel column using
the Playout catalogue name (falling back to `CH N`), the full row is the details control with a visible hover,
and the footer shows the exact total matching rows from CG Bridge without delaying the first page. **Why:** the dialog originally read the whole
file on every open, and its later infinite-scroll table still made a specific incident difficult to inspect,
bound by date, or revisit page by page. **Acceptance:**

- WHEN the audit holds 50,000 rows THEN the dialog opens in under 1 s with no more than 25 event rows in
  the document
- WHEN Next/Previous is pressed THEN one stable 25-row page replaces the other and the page number changes
- WHEN a filter, search, From date or To date changes THEN page 1 is read again and every returned row
  satisfies that filter; details close and the first returned row is not selected automatically; an impossible
  range is refused before a request
- WHEN a row is selected THEN its operator-facing outcome and complete event facts appear in the details
  pane, with full technical ids copyable there rather than filling the table row
- WHEN rows are shown THEN each carries its channel name in a Channel column, the row hover makes its click
  affordance clear, and no separate `View details` action is shown
- WHEN rows are shown THEN Channel is the first column and every heading aligns with its values; opening
  details never lets Item overlap Result; pressing the selected row again closes details; and Previous/Next
  remain centred independently of Close
- WHEN the window is narrow THEN the six-column table keeps a readable minimum width and scrolls inside its
  own frame, Event details open as a full-height drawer over the right side of the modal without resizing it,
  header/footer/filter/row spacing becomes compact enough to show more events, the centred pager and Close
  share one aligned footer action row, controls reflow, and the page does not widen
- WHEN the Log opens or its filter changes THEN the exact permitted matching total is shown independently of
  the 25 rows on the current page
- WHEN a matching row is written while page 1 is open THEN it appears at the top; on an older page the
  operator is told a new event exists without that page shifting
- WHEN a connected station admin downloads the archive in Windows CG Control THEN the already
  authorized ZIP awaits confirmation in the Windows Save As picker. Audit reports the chosen path after writing, and cancelling leaves the archive unsaved.

## [~] R-084 — Show the Playout build in Versions once the Playout publishes it ⟨priority: low⟩ — FILED 2026-10-04 by `CONSOLE-POLISH-01-A` A3; BUILT 2026-10-04 by `RELEASE-0111-01-A` A1 (change `console-polish`, tasks §11)

**What:** the connection check's Versions group shows the Playout's build beside CG Bridge's release and
this console's. **Why:** `R-081` asked for the Playout build there, and `CONSOLE-POLISH-01` §0.4 found the
Playout publishes it nowhere CG can read — not in D1–D11, not in the 2.9.2 license answer, and its API
answers `Server: Kestrel`. **Waits on:** the Playout team publishing the build (the owner asks in his next
letter). Nothing is built until then. **Acceptance:**

- WHEN the Playout publishes its build THEN the Versions group shows it, read from that source
- WHEN it does not THEN the Versions group says nothing about it rather than guessing

**It exists — the Playout team's answer, 2026-10-04 (`docs/integration/playout/PLAYOUT-CG-RESPONSE-0110-111-v1.md`
§3.1):** `GET /api/v1/system/version` on the API port (8080), with NO token, in every Playout from `2.1.0`
(`.111` answers `2.9.2`); read `version` (semver) and nothing else — the `changelog` is long, Persian and changes
every build, and there is no separate build number; read it from CG Bridge, never a browser (it answers any
origin today, which may tighten); not part of the contract (they warn before any change to its shape).
**Built:** `tools/caspar-bridge/src/playout-version.ts` — CG Bridge reads it at start and then at most once a
minute, through `playoutFetch` (no `Origin`) with no `Authorization`, and logs `Playout version: …` when it
changes; the connection check's eighth line, `playout-version`, asks the candidate address the same way and
shows `Playout 2.9.2.` in the Versions group beside CG Bridge's release, or `The Playout's version: not served.`
— neutral, never a refusal, and nothing else reads it. **Tests:** `playout-version.test.ts` (the `version` alone;
read at start with no token or `Origin`, again each period; not served), `connection-check.test.ts` (served,
asked with neither header; control: not served, every other line unchanged; a black hole reads not served),
`playout-version.integration.test.ts` (a real CG Bridge configured by address reads it at start; the Versions
line through the socket; control as above), `connectionCheckGroups.dom.test.ts` (the Versions group's two
lines). The fake Playout serves the endpoint (`2.9.2`, switchable off).

## [~] R-085 — CG Bridge keeps one Playout session per engine (primary and backup) ⟨priority: high — the client runs a pair from day one (the owner, 2026-10-04)⟩ — FILED 2026-10-04 by `RELEASE-0111-01-A` A3; BUILT by `RELEASE-0112-01` Part A · `openspec/changes/backup-session/` (tasks §2, §3, §5)

**Amended 2026-10-04 (`RELEASE-0112-01`, delta B):** a pair is two ENGINES — each with its own CasparCG core,
its own API on `:8080`, its own key, users and license — listed by ONE Playout client; "server" below reads
"engine". The station admin signs CG Bridge in on each engine from «Sign in CG Bridge…», which names `Primary
engine` and `Backup engine` with their addresses and states. Beyond D11, the backup's session reads the
backup's D4, its license, and makes the introducing D9 read that lets this machine into the backup core's
AMCP, so the backup's «تأیید» is automatic in the ordinary case. Priority raised: without it, every media-plate
take after a failover is refused (`backup-no-copy`).

**What:** CG Bridge signs in on EACH Playout it reads — the primary and, when a server B is configured, the
backup — with that server's own D1 and D2: a separate access and refresh token per server, and reuse detection
per server. A station admin signs CG Bridge in on each server once, through the same in-app «Sign in CG Bridge…»
flow, with each server named in it. **Why:** the Playout team's answer (`PLAYOUT-CG-RESPONSE-0110-111-v1.md` §2):
each Playout signs its tokens with its OWN ES256 key, and keys and users are never mirrored — so the primary's
token gets `401 invalid_token` on the backup's D4, D9, D10, D11, `/api/cg/license` and `/api/cg/meters`, and they
will not change that. Today CG Bridge reads only the backup's D11 (`PLAYOUT-FEATURES-01` A) with the primary's
token: a `401` is logged (`backup media list answered 401 — kept what was known`), nothing is guessed, server B
is sent no clip, and the row reads `Backup has no copy of “…” (its media list has not been read); these boxes stay
empty on the backup` (`backup-media.integration.test.ts`, `takeRefusalLine.test.ts`, `RELEASE-0111-01-A`) — and
the `401` never touches the primary's session (the lookup's bearer is a pure read, `playout-auth.ts`
`usableBearer`; nothing in `backup-media.ts` refreshes). **Conditions (their §2):** the account exists on that
server — `cg-admin`, or `cg-bridge` from `2.9.3` — with THAT server's own random password; and that server has its
own CG license, else `403 cg_not_licensed`; the backup token's `cg_channels` use the backup's own channel numbers
(no matter for D11, which is not per channel). **Acceptance:**

- WHEN a station admin signs CG Bridge in on the backup THEN its D11 is read with the backup's own token, and a
  clip it holds reaches server B by its own path
- WHEN the backup refuses (no account, a wrong password, `cg_not_licensed`) THEN the row says the backup's list
  could not be read, in words, and the primary's session is untouched
- WHEN either server's refresh is reused THEN only that server's session is lost

**Not built in `0.11.1`; built for `0.11.2`** (`RELEASE-0112-01` Part A — the change's tasks name its tests).
**Verified on the fake pair** (two fake engines, different keys and passwords, each verifying bearers against its
own keys): every acceptance bullet above in the bridge suite (`backup-session.integration.test.ts`,
`backup-media.integration.test.ts`), the console in a real browser on Linux (`backup-engine.spec.ts`, in the
`E2E` step of <https://github.com/yasermostafaee/cg/actions/runs/37227120747>), and the whole path by hand on
`pnpm dev:station --fake --pair`. **Owed:** a run on two real engines (none is available to us yet).

## [~] R-086 — Sign CG Bridge in as `cg-bridge` (Playout `2.9.4`+) ⟨priority: medium⟩ — FILED 2026-10-04 by `RELEASE-0111-01-A` A4; BUILT by `RELEASE-0112-01-C` C3 · `openspec/changes/backup-session/` (tasks 2.7, 5.1)

**Answered and built 2026-10-04 (`RELEASE-0112-01-C` C3, `PLAYOUT-CG-RESPONSE-0111-INSTALLER-v1.md` §3):** from
`2.9.4` `/api/cg/meters` serves `cg-bridge` every CG-licensed programme channel, as `cg-admin` (up to `2.9.2`:
no such account; `2.9.3`: the account, its meters empty). «Sign in CG Bridge…» offers `cg-bridge` for an engine
whose own `GET /api/v1/system/version` is `2.9.4` or newer, and `cg-admin` otherwise — never `cg-bridge` for
`2.9.3`; any account typed is accepted (`suggestedBridgeAccount`, per engine — `R-085`). The one in-app line
names where that account's password is shown (each engine's «تنظیمات ← اتصال به CG Control» → «حسابِ داخلیِ CG
Bridge»; which engine's page the client shows: [confirm with the Playout team], delta B question 4). A bridge
signed in as `cg-bridge` is not a station admin: over the network its AMCP waits for that engine admin's
«تأیید» — the engine line reads `amcp-pending`; over loopback nothing is needed. Tests: the meters flow with
the `cg-bridge` token on a `2.9.4` fake (control: none on `2.9.3`), and the offer by version
(`bridge-engines.test.ts`, `bridgeSessionBanner.dom.test.ts`).

**What:** «Sign in CG Bridge…» suggests the account `cg-bridge` when the Playout's version (`R-084`) is at least
`2.9.3`. **Why:** the Playout team built a CG-only account for the bridge (`PLAYOUT-CG-RESPONSE-0110-111-v1.md`
§3.2–§3.3): role `viewer`, `cg_channels: []`, a random password per install shown beside `cg-admin` in «تنظیمات ←
اتصال به CG Control» → «حسابِ داخلیِ CG Bridge», accepted even with `AllowViewerSignIn` off, and its own refresh
family — so a reuse, or a «گذرواژهٔ تازه», on it touches no `cg-admin` console, and a new `cg-admin` password no
longer cuts CG Bridge off. **Enough for** D4, D9, D10, D11, `/api/cg/license` and D8 (they check the token, not
its role). **⚠ Not enough for `/api/cg/meters`:** it filters by the token's `cg_channels`, so a `cg-bridge` token
gets `: ping` and no data for any channel. **What CG Bridge would do signed in as `cg-bridge` today** (measured by
reading the code, `RELEASE-0111-01-A`): its meters stream uses CG Bridge's OWN session whenever it has one
(`usableBearer`: own first, a console's only while it has none), and reopens an open stream on its own session the
moment it arrives (`playout-meters.ts` `restart`) — so the meters would be EMPTY on every channel: the bars at the
floor, the badge `— LUFS`; there is no fallback to a console's token while CG Bridge holds its own. **Also:** D1
still needs the CG license; and AMCP's automatic acceptance of the first bridge needs `station-admin`, so a
separate-server CG Bridge signed in as `cg-bridge` waits as pending for the admin's «تأیید» (a loopback CG Bridge
needs nothing). ~~**Waits on:** the Playout team serving the meters to `cg-bridge` (we ask), or a decision to read
the meters with another token. **Not built now.**~~ Answered (`2.9.4`) and built — see the note at the head of
this item.

## [~] R-087 — The NOT CONNECTED banner: no way into test mode, and actions drawn for red ⟨priority: medium — before `0.11.2`'s tag⟩ — FILED 2026-10-04 by `RELEASE-0112-01-A` · `openspec/changes/console-polish/` (tasks §12)

**What:** (A1) the red `NOT CONNECTED — NOTHING CAN REACH AIR.` banner no longer offers `Enter test mode` — the
only operator door into the simulator there ever was. The mode's own code stays: every Playwright spec boots it
through the harness flag (`window.CG_E2E`), and the TEST MODE banner keeps its way out. (A2) every action on a red
(`alarm`) banner is drawn for red by one banner-scoped rule in the shared button declaration — the first action
a white fill with dark-red ink, the others white text, a white focus ring, each state (hover, active,
`focus-visible`, disabled) drawn for red — with existing tokens only and no blue anywhere on the red. **Why:** the
owner, 2026-10-04 (`Claude outputs/BANNER-BUTTONS-owner-screenshot-2026-10-04.png`): test mode "has no use for
now", and `Retry connection` was the console's blue outline on the red — hard to read and plainly not designed
for it; `Set up again` was a muted grey not designed for red either. **Acceptance:**

- WHEN the bridge is not reachable THEN the banner offers `Retry connection` (and, inside CG Control, `Set up
again`), and nothing on the page names test mode
- WHEN a red banner carries actions THEN none is blue in any state; text is ≥ 4.5 : 1 against what it stands on
  and the focus ring ≥ 3 : 1 against the banner, measured in Chromium

**Supersedes in part:** `R-006` bullet 3 ("Test mode is an EXPLICIT operator switch") — the switch is gone; the
mode stays for the test harness.

## [ ] R-088 — A single D2 re-send within 10 s of the first send, for a transport failure ⟨priority: low⟩ — FILED 2026-10-04 by `RELEASE-0112-01-C` C2 · filed only

**What:** when a D2 (refresh) reached the Playout but its answer was lost (a timeout, a dropped connection —
today's "outcome unknown"), CG Bridge would send the SAME refresh token once more, but only within 10 s of the
first send, instead of losing the session. **Why:** the Playout team's rule (`PLAYOUT-CG-RESPONSE-0111-INSTALLER-v1.md`
§4): a spent refresh token that comes back within 10 s gets `401` with no other effect; after 10 s the whole
family is revoked (theft). So a re-send inside the window costs at worst a `401`, and could save a station admin's
sign-in after a lost reply. **Not built:** `RELEASE-0112-01-C` asked for it to be filed, not added — today every
unknown outcome means the token is never sent again (`CENTRAL-BRIDGE-01-A`, kept per engine by `R-085`).
**Acceptance (sketch):** WHEN a D2's answer is lost THEN the token is sent once more only if less than 10 s have
passed since the first send, and never after; WHEN that second answer is lost too THEN the session is lost as
today.

## [~] R-089 — The backup core gets every line on its OWN mirror channel; an unknown mapping sends it nothing ⟨priority: critical — before any hand-over with a backup engine⟩ — FILED 2026-10-05 by `RELEASE-0113-01` Parts A–C · `openspec/changes/backup-channel-map/`

**What:** for each channel N that CG declares on the primary engine (A), CG Bridge knows the number M of N's
mirror on the backup engine (B), and sends B every line for N on M — layers unchanged — or, with no valid M,
nothing for N at all. **The mapping's source, in this order:** (1) B's own D4, read with B's own token
(`R-085`), by the Playout team's rule (`PLAYOUT-CG-RESPONSE-0112-PAIR-v1.md` §3, Playout `2.9.5`): the rows
whose `mirrorOf.id` is A's D4 id for N and whose `mirrorOf.playout` names A's engine — the HOST compared, the
port ignored; an empty `playout` accepted only when exactly one row in B has that id; zero or more than one
matching rows is no mapping; and never A's `mirrors[].casparChannel`, which is recorded at creation and never
refreshed; (2) a station admin's explicit entry in Station setup → Servers → Backup engine (`CH N (primary) →
CH M (backup)`), for engines before `2.9.5` or when D4 gives none, checked against B's D4; (3) when the two
disagree, no mapping, said. **Valid only when** B's row is `cgLicensed: true`, has A's `videoMode`, and its
`casparHost` (rule 9: loopback = B's machine) is server B. **Kept current:** B's D4 on its own cycle, at B's
sign-in and on B's reconnect; a mapping that disappears or changes while CG has layers on that channel stops
every line to B for it, sends no clean-up anywhere, and takes the new mapping at the channel's next take.
**After a failover:** every send uses M; a take on a channel with no mapping is refused in words (`No backup
channel is known for CH N`) with nothing sent. The former primary-only programme-monitor limitation is
superseded by `R-104`: a valid mapping enables independent A/N and B/M picture returns and one selected local
sound/meter source. **Why:** `B-316`. **Acceptance:**

- WHEN B's D4 (`2.9.5`) names A's channel 1 by `mirrorOf` at B's channel 2 THEN every line for A's channel 1 —
  a take, an UPDATE, a look switch, a swap, a clear, a `CLEAR ALL`, a restore and a failover catch-up — reaches
  B as `2-…`, and not one line reaches B's channel 1, a preview channel or any unmapped channel
- WHEN `mirrorOf.playout` names A by another spelling (a name where CG knows an IP), or two rows name the same
  id, or B publishes no `mirrorOf` at all THEN that channel has no mapping and B is sent nothing for it, unless
  a station admin's entry is given and checked
- WHEN an entry names a B channel whose `videoMode` differs or whose `cgLicensed` is false THEN it is refused in
  words beside its line
- WHEN a mapping changes while the channel is live THEN B is sent nothing more for it, and no line goes to a
  guessed channel
- WHEN B is the primary and a channel has no mapping THEN a take there is refused in words and nothing is sent
- WHEN anything goes to A THEN its line is unchanged, line for line, against `0.11.2`'s wire
- the status bar reads `BACKUP B · n of m channels mapped`; each channel's own view reads `Backup: CH M on
<host>` or `Backup: not mapped — nothing is sent to the backup`

## [~] R-090 — The console's check judges only what a console needs: no verdict about the machine it runs on ⟨priority: high — the owner's question: "when the Playout runs on another server, why does a console check this machine's ports or engine at all?"⟩ — FILED 2026-10-07 by `RELEASE-0114-01` Part A1 · `openspec/changes/console-check-scope/`

**What:** the check (first-run and Station setup → Check) carries no line about local ports ("Ports 5280, 7911 and
6251/udp are free for this station") and no topology advice ("UDP 6250 belongs to the engine here, so CG Control
belongs on a separate machine") — leftovers of the era when CG Control carried its own bridge. A console may run
on any machine, the Playout's included; the ports are CG Bridge's, wherever it runs. CG Bridge's own state comes
from CG Bridge: its `/health` names a port it cannot open and what holds it, and the console says so naming the
machine — `CG Bridge on <host> cannot open UDP 6251: held by <process> (PID n)`. Every line CG Bridge writes
about its own machine names it as CG Bridge's, never "this machine". An older CG Bridge's `ports` and `topology`
lines are dropped by the console. **Acceptance:** a check against the fakes has no `ports` or `topology` line; a
CG Bridge whose OSC port is held shows the line above; the old strings are gone from the tree.

## [~] R-091 — CG Bridge on this machine and not running: `Start CG Bridge`, and `Free the port` only for a holder of ours ⟨priority: medium⟩ — FILED 2026-10-07 by `RELEASE-0114-01` Part A5 · `openspec/changes/console-check-scope/`

**What:** when the resolved CG Bridge address is this machine and nothing answers there, CG Control reads its
own Windows (the `CGBridge` service, what listens on TCP 5280) and says, in words:
`CG Bridge is installed here but not running.` with `Start CG Bridge` — which asks Windows for administrator rights (the UAC prompt is the app's
own step) and starts the service; or that TCP 5280 is held by `<process> (PID n)`, offering `Free the port` only
when the holder is ours (an older CG Bridge, or a CG Control `0.9.x` sidecar `cg-bridge.exe`) and never stopping
anything else; or that CG Bridge is not installed here. No PowerShell line in the app or the guide. **Acceptance:**
the three states and the two offers in dom tests; the classification (ours or not) and the service read in the
shell's own tests; a foreign holder is never offered `Free the port`.

## [~] R-092 — The check shows what needs attention, and folds the passes ⟨priority: medium⟩ — FILED 2026-10-07 by `RELEASE-0114-01` Part A6 · `openspec/changes/console-check-scope/`

**What:** each group shows its failures, warnings and waits in full; its passes fold into one line
(`Reachable · 4 OK`); a group with only passes is that one line; one `Show all` control opens every line, and
the choice is remembered per viewer. **Acceptance:** dom tests for a mixed group, an all-pass group, the toggle
and its memory; the persisted-key census lists the key.

## [~] R-093 — Remove explanatory prose from the connection banner and Layers panel ⟨priority: low — the owner's standing rule⟩ — FILED 2026-10-07 by `RELEASE-0114-01` Part C · `openspec/changes/console-check-scope/`

**What:** the banner keeps the state, the address and the one fact an operator acts on
(`Takes are refused until it is back.`), and drops the explanations ("nothing is listening on port 5280 there", "switched off, a wrong
address, or a firewall", "something there answers, but not as CG Bridge", "On-air commands are refused, not
queued: reissue them …"); `Loading the layer list…` loses "Waiting for the bridge to send the declared rows. This
is not an empty list — the rows appear as soon as it answers." On 2026-11-10 the owner also removed the
instruction strip below the Layers table, returning its height to the scrollable list.
**Acceptance:** verify the banner, loading text and footer removals. In Chromium, the list reaches the
bottom border of its panel.

## [~] R-094 — CG Control does not close on a slip ⟨priority: medium⟩ — FILED 2026-10-07 by `RELEASE-0114-01-B` B2 · `openspec/changes/close-guard/`

**What:** any close the shell can intercept shows one dialog, `Close CG Control?`, with `Close` and `Cancel`
(focus on `Cancel`, `Esc` = Cancel) and, only when true, the fact `N items stay on air.`; the browser console
asks with its own leave prompt while signed in. Closing sends nothing to CG Bridge or CasparCG. **Acceptance:**
the desktop smoke (UIA): a close shows the dialog, `Cancel` keeps the window, `Close` exits; Playwright: the leave
prompt while signed in; a test that nothing goes on the wire.

## [~] R-095 — One address to give: each address a host and a port, the defaults placeholders, one `Connect` ⟨priority: high — the owner, 2026-10-10: "a station is one Playout; I give only its address"⟩ — FILED 2026-10-11 by `SERVERS-SIMPLIFY-01` Part A (T1, T5) · `openspec/changes/servers-simplify/`

**What:** Station setup's `Servers` tab is `Connection`. Its Playout card states the two addresses as facts —
`192.168.21.32 : 8080`, and CG Bridge's with where it is (`On the Playout machine` or `Separate server`) — each
with `Change`. An address is edited as a `Host` and a `Port`, the defaults their placeholders (the Playout's port
`8080`; CG Bridge's host the Playout's, its port `5280`); an empty field IS the default; a whole address pasted into
a `Host` fills both. `Connect` is the one commit, offered as soon as a field changed beside the fact `Not connected
yet`; it runs the check where the fields resolve and saves only where CG Bridge answers (`B-317`). `Check` stays a
test. The Set up page asks with the same fields (one component, one rule). **Acceptance:** jsdom for the fields
(split, paste, empty = default, the comparison); Chromium for the card and the Set up page, the port on its host's
row; a Linux `e2e` run.

## [~] R-096 — Playout stations derive their engine and display `APASAI Playout Engine` ⟨priority: high — the owner read `Primary server` as "where the bridge is"⟩ — FILED 2026-10-11 by `SERVERS-SIMPLIFY-01` Part B (T2, T3) · `openspec/changes/servers-simplify/`

**What:** in a station whose CG Bridge advertises `auth: playout`, the console calls the engine
`APASAI Playout Engine` in setup, checks and operator diagnostics. The `APASAI Playout Engine A` card shows
`On the Playout machine`, its stored host, ports and health as facts. `APASAI Playout Engine B · backup`
stays addable and editable with the default ports as placeholders. The status bar and subtitle keep the
redundancy role (`Primary A`). The graphics address sits behind `Advanced` with the title
`Where APASAI Playout Engine fetches graphics` and automatic Host and Port defaults. Its candidate
addresses belong to the CG Bridge machine. Saved standalone stations use `CasparCG` for the engine.

## [ ] R-097 — A status-bar fact while the Playout's readings are dropped ⟨priority: low — filed only⟩ — FILED 2026-10-11 by `SERVERS-SIMPLIFY-01` (T6) · `openspec/changes/servers-simplify/`

**What:** while this station's CasparCG host does not join the Playout's (`B-327`), the Playout's meters, sources
and grants are dropped. Say so in the status bar as a fact, beside the server it is about, so an operator who
never opens Station setup still learns it. **Not built in `SERVERS-SIMPLIFY-01`** (the owner's instruction: file, do
not build).

## [~] R-098 — Preserve existing standalone CasparCG stations and present Playout enrollment ⟨priority: high — owner, 2026-11-10⟩ — `openspec/changes/servers-simplify/`

**What:** Fresh interactive CG Bridge Setup and CG Control present the APASAI Playout Engine connection.
Existing standalone installations keep their direct CasparCG connection and editable host, AMCP port and
OSC port. CG Control continues to read the saved standalone mode and local Bridge address. Connection
uses `CG Bridge` for the saved standalone connection. Explicit unattended installer mode flags remain available.

**Why:** Existing standalone CasparCG stations need to remain usable after an upgrade. Fresh setup presents
the APASAI Playout Engine workflow.

**Acceptance:**

- WHEN an administrator runs the unattended installer with `/MODE=standalone` THEN the installed Bridge connects to local or remote CasparCG using the configured AMCP port. Only the local machine can reach the unauthenticated control socket.
- WHEN CG Control opens a saved standalone station and verifies its local Bridge THEN it can Take a template without Playout sign-in or licence discovery. Reading the saved record preserves its mode and address. Missing or incompatible Bridge leaves that record intact.
- WHEN the standalone Bridge verifies the running CasparCG channel list THEN CG Control operates only matching configured channels. Missing channels remain configured for repair or recovery and Take is refused before sending a mixer command to them.
- WHEN a standalone Bridge's configured CasparCG is checked THEN it reports its actual AMCP result. Host and port edits survive restart. Connection shows the saved standalone connection under `CG Bridge`.
- WHEN Setup opens on an installed standalone service without a mode argument THEN it shows the CasparCG maintenance page and preserves the installed mode. The page names CasparCG 2.5.0 Stable as tested.
- WHEN fresh interactive Setup or CG Control enrollment opens THEN it presents the APASAI Playout Engine connection. Existing Playout addresses, sign-in, channel grants, licence gates and on-air behavior stay in force.
- WHEN remote CasparCG fetches a graphics page THEN it can reach the configured graphics HTTP address without gaining access to the control socket.
- WHEN an administrator deliberately switches the same Bridge to Playout THEN the unattended installer accepts `/MODE=playout`. `Set up again` in CG Control opens the ordinary Playout address setup.

## [~] R-099 — An outage documents itself: one log line per change of the license the bridge holds ⟨priority: medium⟩ — FILED 2026-10-12 by `DONGLE-RECOVER-01` A2 · `openspec/changes/dongle-recover/`

**What:** CG Bridge writes one stderr line, with the time it saw it, each time the license fields a take reads
change (`licensed`, `reason`, `playoutState`, `graceUntil`, `maxChannels`), and one each time D4's `playlist` or
`cgLicensed` changes for a channel. Nothing is written while they do not change, and a failed read is not a change.
No token and no Playout message text are logged. The backup engine's readers log through its own prefix.

**Why:** the owner's 2026-10-11 dongle test left no record of when the bridge began and stopped refusing takes; it
had to be read backwards from a count of refresh refusals. Whether the Playout's window reads `licensed:false` is the
open question this line settles on the next outage (`DONGLE-RECOVER-01` H5).

**Acceptance:** `license-change-lines.test.ts` — one line per change for both readers, none across many unchanged
reads (control: every read happened), none for an unreachable Playout.

## [x] R-100 — the operator loads a book of pictures on a row and turns its pages: `12 / 300`, Previous, Next, Go to ⟨priority: high — confirmed by the owner 2026-10-14: the OPERATOR changes the book⟩ — FILED 2026-10-14 by `IMAGE-PAGES-01` · `openspec/changes/archive/2026-10-21-add-image-pages/` · the Designer half is [[D-163]]

**What:** on a row whose template has a page list, the Inspector opens `Manage pages…` to add or replace
pictures from files or a folder. Dropping files or a folder on the Inspector still replaces pictures.
The files are sorted naturally, checked against the limits (4 MB and 3840 × 2160 pixels a picture, 500 pages a
row), sent to CG Bridge on the existing signed-in socket and stored there by content hash beside the template
store. The Inspector reads `12 / 300` with Previous, Next and a page box; the row shows `12 / 300`, its NEXT
turns the page and PREV is in its menu. Each press sends ONE `CG UPDATE` naming that one page by its address on
the template server (`__cg.page`), and CasparCG fetches it from `GET /page/<sha256>.<ext>`; a row with nothing on
its layer changes state only; a row's presses apply one at a time. Pages survive a bridge and a console restart,
leave with their row, and every console on the channel sees the same book. **Why:** the owner's book read on air;
see [[D-163]]. **Transport, measured (design.md §0.4):** the pictures first rode inside the `CG UPDATE`, and
CasparCG 2.5.0 kept ~2.6 MB of memory per 1 MB update for the life of the process — overturned for the page route
the prompt asked for (`SECURITY.md` amended). With it: main process flat over 1,198 turns, 2 ms replies, no blank
frame.
**Acceptance:** WHEN a folder of 300 pictures is loaded and applied THEN `300 pages` in natural order; WHEN Next /
Previous / `۱۲` THEN `2 / 300`, `1 / 300`, `12 / 300`; WHEN a picture is over a limit THEN a refusal naming it;
WHEN the bridge restarts THEN the row keeps its pages and page; WHEN the row is removed THEN its pictures are
deleted unless another row names them; WHEN a second console looks THEN it sees the same book.
WHEN a Sequence field is selected THEN the Inspector shows one `Manage pages…` entry beside its existing
thumbnails and page navigation, and picture or folder replacement is available in the dialog
(`openspec/changes/book-in-cg-control/`).
WHEN the operator opens Manage pages THEN adding pages, replacing pictures and organizing
pages have distinct groups and accessible names. Replacement and removal are visually distinct.
WHEN a numbered Sequence with authored or operator-loaded pictures ends naturally on PGM or accepts a layer Stop
THEN the layer and Inspector counters return to `1 / total`, the next Play starts at page 1, and the reset
sends no page turn or Play to PGM. A playing PVW keeps its current picture through the reset.
The page list and its Auto/Manual setting are retained.
WHEN the operator presses Next in the Preview toolbar THEN the rehearsed picture advances locally,
the layer and Inspector stay on the applied page, and Manage pages marks the two pages separately.

## [x] R-101 — the Inspector checks a text field against its pattern before Update, so a mistyped Azan time is refused at the console instead of silently ignored by the page ⟨priority: medium — the Azan time is the first field whose bad value changes nothing on air without a word⟩ — FILED 2026-10-15 by `AZAN-DESIGNER-01` (item 4) · BUILT 2026-10-16 by `RUN-NEXT-VERSION-02` (Q14) · `openspec/changes/archive/2026-10-21-field-pattern-refusal/`

**What:** a text field carrying a `pattern` (the Designer writes one, e.g. the `Time (HH:MM)` preset on a clock's
data key, [[D-141]]) is checked in CG Control's Inspector before Apply/Update. The check tries the value as typed
and with its digits read as Latin, as the Designer's preview form already does (`template-value-digits`), so `۲۰:۳۲`
is a time. A value that fails shows one line under the field and is not sent. **Why:** today the Inspector sends any
text. A time like `25:00` reaches the page, which refuses it (`parseTimeOfDay` answers nothing). The page then keeps
the old target, as `D-141` §4.2 requires. Its `clock-target-unparseable` report reaches no console surface, so the
operator types a new azan time, presses Update, and the countdown keeps counting to the old one with nothing said.
**Acceptance:** WHEN an operator types `25:00` into a field whose pattern is the time preset THEN the Inspector says
it is not a time and sends nothing; WHEN `۲۰:۳۲` or `20:32` THEN it is sent; WHEN a field has no pattern THEN nothing
changes.

**[~] Countdown target precision follow-up (D-141, 2026-12-12) — `openspec/changes/countdown-target-entry/`**

- WHEN a template exposes a date-and-time or time-of-day countdown target THEN the Inspector summary, edit dialog and editable Repeater rows use the author’s precision. Time entry and the picker show hours, hours and minutes, or hours, minutes and seconds. Older templates retain seconds.
- WHEN a target is entered, picked or calculated from now THEN hidden units are zero at the effective local deadline. Done stages the value, Cancel discards the edit and Update applies the staged target. Existing validation and duration controls remain in force.
- WHEN a template uses minute or hour target precision THEN it requires runtime 1.3.8 or later. The compatibility requirement for explicit or default second precision stays unchanged.

## [~] R-102 — the template author may require file-only input and lock a live text file on CG Bridge ⟨priority: high — the owner, 2026-10-27⟩ — `openspec/changes/lock-file-backed-fields/`

**What:** extend an authored text/multiline/text-list field's existing file-source grant (image page
lists are not text sources) with two
independent optional policies. **File-only** removes the operator's manual value editor (including a
list's add/remove controls), while leaving file selection changeable. **Lock file** names a live text
file under CG Bridge's configured text-source root and removes every replace/detach route in CG
Control; it is available only when the author supplied a relative file path. With neither policy,
today's operator-choice behaviour is unchanged. Designer selects one text file directly from the
same network share configured as CG Bridge's text-source root, previews its current content as the
actual field value on the authoring canvas, and stores only its filename relative to that root.
Text-list fields may also author their initial delimiter from a persistent custom catalogue managed
under Designer's Edit menu.
For the fully constrained **File only + Lock file** case, a keyless eligible element also offers
**Use fixed file** in its own always-visible Inspector section rather than under Dynamic/Data. Checking
it immediately hides Items and reveals Browse; unchecking removes the fixed source and restores
Items. Repeater is excluded because its structured rows use **Rows and data file…** or the outer
Sequence's **Page data…** instead. A legacy Repeater fixed source remains visible only for detaching.
After selection, that same section continues to show the checked mode, fixed source and
preview/settings action.
Designer creates the required runtime field/binding internally and hides its reserved id from the
Data key input, Variables table and Dynamic/Data. The selected file's session value is
shared by the file-preview modal, canvas and composition Preview and survives selection changes. File
content, delimiter selection and interpreted values have one spacious modal rather than occupying
the narrow Inspector, and that modal links directly to delimiter management. The installed Designer
labels the complete Windows/UNC path separately from the Bridge-relative saved name; browser mode
explicitly says the platform hides the full path. Its Reload action re-reads the same session-selected
disk/share file, reapplies the delimiter and updates every Designer preview without another Browse;
the native shell refuses paths not chosen in that session. While that preview is available, the duplicate Inspector
Items/Rows section is hidden; otherwise Items/Rows sits immediately after Filter and before
Dynamic/Data. File-only values are visible but read-only in composition Preview, including list shape.
The full chosen Windows/UNC path is shown for verification, while only the Bridge-relative filename
is persisted. A fixed text-list starts with an explicit new-line
delimiter; because it is
not a dynamic operator field, Designer does not show **CG Control default** for it.
**Why:** newsroom subtitle/crawl files are continuously saved again by another system. Some templates
must guarantee that the operator cannot accidentally type over that feed, alter its item count, or
point the field at a different file. The file must stay external and live rather than becoming a
snapshot embedded in `.vcg`.
**Acceptance:**

- WHEN the author enables **File only** on a file-capable field THEN CG Control renders no manual text,
  textarea or list item editor for it; the operator can still choose/change its file unless file lock
  is also enabled
- WHEN the author records a relative bridge file and enables **Lock file** THEN CG Control shows the
  authored file as a fact and offers Reload, but no choose, replace or detach action
- WHEN the author chooses a text file directly from the shared root THEN Designer displays its
  current content consistently in the large file-preview modal, canvas and composition Preview,
  hides the duplicate Inspector Items/Rows section, keeps it after selection changes, and saves only
  its Bridge-relative filename, never the UNC root, file bytes or transient preview value
- WHEN a File-only field appears in Designer composition Preview THEN its current value remains
  visible but no edit, add, remove, reorder or per-field Update control is available
- WHEN a keyless eligible element chooses a fixed file THEN Designer authors File only + Lock file
  without asking for or displaying a Data key, while CG Control receives the same runtime contract;
  a text-list stores new line explicitly and has no **CG Control default** delimiter option
- WHEN a Repeater has no legacy fixed source THEN Designer does not offer **Use fixed file** and
  routes structured row files only through **Rows and data file…** or its outer Sequence
- WHEN the author adds or edits a custom delimiter under **Edit → Manage delimiters** THEN list-file
  fields offer it, store its literal value, and remain unchanged if that catalogue entry is later
  renamed or removed
- WHEN a text-list field has an authored delimiter THEN CG Control initially enables splitting with
  that delimiter while keeping the existing split controls available only while the file is
  unlocked; **Lock file** also removes the split toggle and delimiter picker
- WHEN neither policy is enabled THEN the existing manual editor, local File System Access picker,
  detach action, split controls and Reload behaviour stay unchanged
- WHEN Reload follows another process saving the file again THEN CG Bridge reads its current UTF-8
  bytes and stages them through the normal Update path; no read operation writes to air by itself
- WHEN the configured file is missing or unreadable THEN the applied/on-air value is kept and the
  operator sees a legible error naming the file
- WHEN the operator inspects an attached file in CG Control THEN raw content, parsed fields and any
  unlocked list delimiter controls appear in one large modal rather than expanding the Inspector;
  preview reads alone neither stage nor apply the field
- WHEN a template requests an absolute path, `..` traversal or a file outside CG Bridge's configured
  text-source root THEN CG Bridge refuses the read and returns no bytes
- WHEN an older `.vcg` carries only `allowFileSource` THEN it behaves exactly as today: operator choice,
  no authored bridge path and no lock

**Notes:** the template stores a relative path only. CG Bridge resolves it below its configured
`textSourceRoot` (default: the service state home's `text-sources` folder; a UNC/network folder may be
configured). Automatic watch remains [[R-026]]; this item guarantees every explicit Reload sees the
latest saved bytes. Designer Browse/preview requires that the same root be exposed as a Windows share
to the authoring workstation and that the selected file be directly inside that root.

## [~] R-103 — Template import shows progress after file selection ⟨priority: medium — the owner, 2026-10-27⟩ — `openspec/changes/template-import-progress/`

**What:** after the operator selects a `.vcg`, replace the interactive Templates body with a clear
loading state that names the file while CG Control verifies, unpacks, renders and registers it. Block
repeat import, search, selection, delete, load and dismissal until the operation settles; cancelling
the Windows chooser does not enter loading. Success returns to the list with the imported template
selected; failure uses the existing pinned refusal.
**Why:** large templates can take several seconds and the current dialog looks idle after the chooser
closes, so the operator has no evidence that the first press is still working.
**Acceptance:** WHEN a selected package is still importing THEN the dialog names it and visibly shows
progress with conflicting actions unavailable; WHEN the chooser is cancelled THEN no loading state
appears; WHEN import settles THEN loading clears into the existing success or refusal state.

## [~] R-104 — CG Control can monitor the primary and backup programme returns together ⟨priority: high — requested after the client demo, 2026-11-01⟩ — `openspec/changes/monitor-backup-program-return/`

**What:** PROGRAM always offers **A**, **B** and **A + B**, even before a reserve Playout or channel mapping
is configured. An unavailable B remains a black, labelled no-signal position and opens no stream. In the
combined mode the two programme pictures can be arranged horizontally or vertically, each labelled with its physical
server/channel and its own signal state. The operator chooses the engine for the one local speaker
and loudness badge. VU can show that selection or compact scales for all known engines at once,
with the channel count measured for each output.
**Why:** during the client demo the backup Playout could not be verified beside the active output, so an
operator had to fail over before seeing whether its programme picture and sound were healthy.
**Acceptance:**

- WHEN server B is absent or the selected channel has no valid backup mapping THEN A/B/A+B controls remain
  visible, a selected B position is black and says there is no return signal, and no backup picture, sound or
  meter is requested
- WHEN a valid backup exists THEN the operator can select A, B or A + B and the preference is remembered on
  that console
- WHEN A + B is selected THEN both programme pictures are visible at once with stable A/B and physical-channel
  labels, and either feed independently hides a stale frame and reports its own signal state
- WHEN a programme picture belongs to the engine reported as active THEN a visible outline identifies that
  picture and follows an active-engine change without resizing the tiles.
- WHEN A + B is selected THEN the operator can arrange the two pictures horizontally or vertically and the
  selected layout applies in the workspace and fullscreen, even when the workspace panel is narrow, without
  reconnecting either feed. The console remembers the layout and shows both controls in the interface language.
- WHEN the workspace narrows the PROGRAM panel THEN the toolbar wraps to keep status, picture controls and
  audio controls visible and operable.
- WHEN monitor sound is enabled THEN exactly one chosen engine is heard; changing the source moves the sound,
  loudness and the default selected-source VU without changing any on-air audio
- WHEN All meters is enabled THEN each visible picture has its own compact, labelled scale, including an empty
  scale for an engine with no data. An empty scale also stays beside the picture when the selected sound engine
  is out of view in selected-meter mode. Display, sound and meter visibility are independent.
- WHEN failover changes the current primary THEN the physical A/B labels remain stable and the default/follow
  audio source follows the current primary unless the operator explicitly selects another source
- WHEN B is requested THEN CG Bridge authorizes the logical channel, maps it to B's physical channel, uses B's
  core programme port and B engine's own meter session, and never exposes another channel or token

**Reserve programme parity, 2026-11-17.** With the media ID fix in 1.2.10, the operator sees media on
both programme returns. The reserve still needs equivalent clip phase, eligible preset/Focus
effects, and its own verified clean Playlist route. The PGM meters report each engine's
actual output. Test agreement with reference media and equivalent audio routing and gain.
See `openspec/changes/monitor-playout-redundancy/` for the current legacy and External CG v2 stages.

## [~] R-105 — A healthy but empty live source shows its authored fallback on air ⟨priority: high — the owner, 2026-11-02; clarified 2026-11-08 and 2026-11-10⟩ — `openspec/changes/black-empty-live-plate/`

**What:** Keep the geometry of an assigned, healthy Live Source visible when its upstream currently has no picture, such as an ended playlist. The Designer fallback picker offers Bars, solid colour and project/shared pictures for one or more plates. New plates start with Bars and older plates retain their previous fallback.
**Why:** A transparent/missing plate makes a multi-box layout collapse visually even though the source assignment itself is valid.
**Acceptance:**

- WHEN Show fallback on air is checked THEN a valid plate paints its chosen background in PGM.
  An empty source exposes the background and a contained source exposes it in the uncovered space.
- WHEN Show fallback on air is unchecked THEN the empty and uncovered regions in PGM are transparent.
  The selected Bars, colour or picture remains visible in Designer and PVW, and the choice stays saved.
- WHEN an author creates a new plate THEN it starts with Bars selected
- WHEN Bars is selected THEN actual SMPTE Bars are rendered on air and their thumbnail is visible in the Designer picker
- WHEN a solid colour or picture is selected THEN it becomes the fallback; black is one available colour
- WHEN picture resumes THEN it covers the selected fallback without re-taking the template
- WHEN a full-picture fit meets a raster edge near a pixel centre THEN the live producer covers
  the same last output pixel as the fallback. Preserve ordinary fractional edges, contain
  margins and mask windows.
- WHEN the operator switches presets and a fallback-enabled plate's source or fitted coverage
  changes THEN the incoming fallback waits for the mixer transition. Restore the authored
  fallback after the transition so a missing source or contain margin is still visible.
- WHEN the source is invalid or unavailable THEN the existing refusal still prevents the take or update

## [x] R-106 — PVW Live Source markers follow Play and the Safe Area control is removed ⟨priority: high — the owner, 2026-11-02⟩ — `openspec/changes/pvw-plate-lifecycle/`

**What:** PVW starts with the graphic and its Live Source markers hidden; Play reveals both and Stop hides both. Remove the Safe Area toggle.
**Why:** Markers appearing before the template make PVW look partly on before Play, and the Safe Area control is not used.
**Acceptance:**

- WHEN a row first enters PVW THEN its Live Source markers are hidden with its template
- WHEN Play is pressed THEN the template and its Live Source markers appear together
- WHEN Stop is pressed THEN both disappear together
- WHEN PVW is shown THEN no Safe Area control or guide state is offered

## [x] R-107 — Calendar setting names its actual Lunar Hijri correction ⟨priority: medium — clarified with the owner, 2026-11-02⟩ — `openspec/changes/clarify-lunar-hijri-correction/`

**What:** Rename the broad **Calendar** station setting to **Lunar Hijri correction** and explain
that it shifts only Lunar Hijri display/entry when the officially announced day differs from the
calculation. Gregorian and Solar Hijri selection remains per field in Designer.
**Why:** A section named Calendar that contains only one Lunar Hijri control looks like an incomplete
calendar selector rather than a station-wide correction.
**Acceptance:** WHEN an operator opens station settings THEN the rail and card identify a Lunar Hijri
correction, explain when it is needed, and say that zero/**As calculated** needs no change.

## [~] R-108 — Imported templates reload from their original file, singly or together, without silently choosing the row-data authority ⟨priority: high — the owner, 2026-11-08⟩ — `openspec/changes/reload-imported-template-sources/`

**Shared template folder** — `openspec/changes/shared-template-folder/`. The template picker can
browse the path configured under Station setup → Shared files and its subfolders, list `.vcg`
packages, and import the selected package into the active channel through the usual import flow.
The chosen package remains visibly selected. Up opens its parent folder and is unavailable at the
configured root. The list previews packages using their embedded thumbnail or a still from the
authored scene where available. The whole preview fits inside each Shared folder thumbnail, including
artwork near the edges of a legacy scene. Templates imported here support Reload and Reload all from their
original shared path, using the same identity and row-data decisions as chooser imports.
The selected template's Plates value is the number of declared live plates.
The Shared folder browser lists subfolders first, with larger yellow folder icons, then packages by
most recent file modification. The header reverses the package order. The enlarged dialog has a
fixed viewport-bounded size and scrolls the list internally, including when switching to an empty folder.

**Imported template previews.** The main Templates list shows a thumbnail for each visible
imported template with preview data. Details shows a larger preview of the selected template and
fits the full picture in its slot. For local and shared imports, the Bridge stores the embedded
PNG separately for the listed version, including when the source package is too large to retain.
The Bridge can also read the embedded thumbnail or an authored still from a bounded retained
package. Other consoles on the channel can use these previews. A missing preview keeps the row
selectable with its icon. A Bridge without the preview capability keeps the existing catalogue.
Shared folder, catalogue rows and Details use a checkerboard behind the transparent areas of
both embedded and generated previews. The artwork keeps its authored colors.
For a legacy picture Sequence with no embedded thumbnail, the authored still uses its first
authored PNG or JPEG page when that image fits the preview bounds. This includes older
folder-backed Quran exports whose pages are JPEGs.

**What:** a direct **Templates** button in the main CG Control header opens the current channel's
catalogue without requiring an empty layer and without inventing a Load destination. When CG Control
imports a `.vcg` through the Windows chooser, it remembers that file for the template on the current
channel. The Templates dialog offers Reload on that template and Reload all for every visible
template whose source this console remembers. Before reading the file, the operator chooses either
to keep the current data of rows already holding the template, or to replace those row values with
the defaults in the reloaded package.

**Why:** newsroom templates are commonly edited in a shared folder after the first import. Requiring
operators to find and import every package again is slow and, without an explicit data choice, makes
it unclear whether current CG Control text/images or the edited file should win.

**Acceptance:**

- WHEN every layer is occupied, or the operator only wants to refresh packages, THEN the main
  header's Templates button still opens the current channel's catalogue with management actions and
  no Load commit
- WHEN an imported package with preview data is visible in the main Templates catalogue THEN its
  row shows a thumbnail and selecting it shows a larger, contained preview in Details
- WHEN a package was imported through the chooser and its original local/UNC file still exists THEN
  its row offers Reload and Reload all includes it
- WHEN the operator chooses **keep current data** THEN the package/catalogue entry updates while
  existing row field values and live frame placement overrides stay unchanged
- WHEN the operator chooses **use file defaults** THEN rows holding that template on the current
  channel receive the reloaded fields and clear saved live frame placement overrides across presets.
  An active programme keeps its frame geometry until the next permitted Take. PVW shows the new
  authored frame geometry after the reset is accepted.
- WHEN the package id behind a remembered file changes THEN Reload all skips it with a visible
  reason and single Reload lets the operator explicitly approve or cancel replacing that entry
- WHEN the operator approves the replacement THEN the existing catalogue id, label, row bindings
  and Source defaults survive and the new package id becomes the expected identity for future reloads
- WHEN the file is missing, inaccessible or permission is refused THEN the existing catalogue entry
  and row data remain available and the dialog reports the failure
- WHEN a package arrived by drag/drop, or this CG Control has never remembered its source, THEN
  Reload is disabled with a reason; importing it through the chooser establishes the source
- WHEN another CG Control opens the same channel THEN it does not inherit an unusable workstation
  path; source handles are local to each console while the template catalogue remains Bridge-owned

**2026-11-10 owner follow-up:** Reload must also refresh layers already assigned to that template, without removal and re-addition. Keep row identity and explicit field authority. A live producer may finish its current run without interruption; verify that the next Take uses the refreshed template.

## [~] R-109 — Live-frame audio state is visible on both the frame and its layer-row icon ⟨priority: high — the owner, 2026-11-08⟩ — `openspec/changes/show-live-plate-audio-state/`

**What:** Each Live Source placeholder in PVW carries a real volume-on or volume-muted icon beside
its existing intent wording. The layer row's audio button uses the same ON/MUTED answer instead of
always drawing the same volume icon. The layer row also names each frame enabled for programme
audio beside a speaker icon, visible with the mixer closed.
**Why:** The compact row icon looked enabled even while every visible frame was muted, and the frame
status depended too heavily on reading a small label.
**Acceptance:**

- WHEN any shown plate on a row is asking for sound THEN the row audio button shows Volume On and
  names the state in its tooltip/accessibility label
- WHEN no shown plate is asking for sound THEN that button shows Volume Muted
- WHEN shown frames have confirmed seats and enabled programme audio THEN the layer row names each
  beside a speaker icon. Held, muted, Playlist route-copy and unconfirmed seats do not get the mark.
  The mark reports enabled routing without implying measured signal presence.
- WHEN a PVW frame has no local listening control THEN its configured programme sound state
  can be read from its frame label
- The Layers and PGM controls continue to show recorded programme audio intent.
- WHEN an operator listens to an available input from its PVW plate THEN the plate and the PVW
  toolbar show the same local listening state. One live input can be heard at a time. Direct NDI
  uses its existing local stream and authorized Playout inputs can use their preview audio session.
- WHEN the source leaves the active preset, Preview stops, or the monitor is hidden THEN its local
  preview audio is stopped. These controls leave programme audio and measurements unchanged.
- WHEN an assigned file is visible in PVW THEN it starts paused and plays only from its own
  Play/Pause control. Supported audio starts muted and can be listened to separately on the plate.

## [~] R-110 — The operator can control the original Playlist programme audio ⟨priority: high — the owner, 2026-11-08; programme gain contract supplied in 2.18.17⟩ — `openspec/changes/control-playlist-program-audio/`

**What:** Add an operator gain control for the Playout Playlist programme output, at minimum when
that output is not used by any on-air Live Source frame. The control targets the canonical programme
mix owned by Playout; the duplicated `route://N-L` frame remains `VOLUME 0` under contract v1.3.
**Why:** The operator needs to control the programme sound even when Playlist picture is not part of
the active multi-box look, without creating the approximately +6 dB duplicate path the existing
anti-interference rule prevents.

The operator can mute the original Playlist output from Live plate audio while a multi-plate
layout is on air, whether or not its picture is used. Show the Playlist alongside the frame volume
controls with a level slider and On, Off and Solo. Disable the slider while the output is muted and
keep its configured level visible for when sound returns. On sets unity gain and unmutes. Off mutes
while keeping the configured gain. Bridge sends the retained gain and the mute flag with the revision from
the same read, including for automatic mute and restoration. A refused operation must leave the
other mixer rows visible and usable.

**Acceptance:**

- WHEN no on-air frame uses a Playlist output THEN an authorized operator can read and set that
  programme output's gain
- WHEN the Playlist output is used by an on-air frame THEN its route-copy layer remains locked at
  zero; any allowed programme adjustment acts on the original Playout-owned path, never the copy
- WHEN Playout cannot report or accept programme gain THEN the control is unavailable with a reason
  and CG Bridge sends no speculative AMCP command to Playout's layer
- The [2.18.17 handoff](../integration/playout/source-previews-2.18.17-adoption.md) defines
  authorized read/set, revision, range, persistence and peer replication. CG must verify the
  owning Engine and its authorized operator session before enabling writes.
- Live plates exposes the programme gain control even when the frame list is empty. Control
  on a backup Engine requires a separately verified acting operator session there. Station
  acceptance remains open.
- WHEN the owning Playout Engine supports mute and a multi-plate layout is on air for the selected
  channel THEN the authorized operator can mute and unmute the original Playlist output without
  changing its configured gain, pictures or the audio of other sources. The control remains usable
  with the Playlist frame visible, absent, or superseded by Focus.
- WHEN opening Live plate audio THEN the same original Playlist gain and mute controls are
  available as a row alongside the live plate controls. The slider shows percentages, marks 100% as unity, and keeps
  the boost range up to the Playout maximum (about 398%). Zero selects mute. An actual mute preserves the configured level and
  disables the slider until the output is audible. A refused edit keeps the current controls usable.
- WHEN the operator solos the Playlist from a confirmed multi-plate row THEN CG Bridge silences
  that row's plates before enabling the original Playlist at unity. WHEN the operator solos a frame
  THEN Bridge confirms that the original Playlist and the other plates of that row are silent before
  raising the selected frame. This leaves other rows and channels alone. An active automatic mute
  blocks raising the Playlist before any sibling changes. A failed mute leg never enables the
  selected target or reports Solo complete.
- WHEN configuring automatic Playlist mute on a layer THEN the operator can enable it for
  individual presets and focused plates, initially off. Confirmed Focus uses the focused plate's
  choice. Return uses the preset's choice. A preview or refused switch does not change programme
  audio. Existing manual or external mute keeps precedence.
- WHEN the operator sets gain to 0 dB while muting the original Playlist THEN clearing the last
  eligible layout releases the CG-owned mute and keeps the configured 0 dB gain.
- WHEN the operator changes a preset or Focus with a manual mute active THEN that manual mute
  stays in effect.
- WHEN Stop or Clear completes for that channel's final on-air multi-plate layout, individually or
  through a bulk action, THEN a mute made by CG Control for those layouts is released and the
  Playlist resumes at its configured level without reopening the dialog. The Bridge verifies the
  owning Engine and most recent owned revision, retries transient failures after a fresh read and
  can recover an acknowledged mute after a Bridge restart with a fresh authorized session.
  An external Playout mute and any still-active automatic or manual request remain in effect.
- WHEN no multi-plate layout is on air THEN the existing numeric gain remains available for an
  authorized operator on a compatible Playout Engine.
- WHEN a Playout Engine supports gain only THEN numeric programme gain remains available and the mute
  action is unavailable.

## [~] R-111 — A maximized monitor can keep the selected layer and Inspector visible ⟨priority: high — the owner, 2026-11-08⟩ — `openspec/changes/monitor-selected-layer-companion/`

**What:** When PROGRAM or PREVIEW is maximized and a layer was already selected, the monitor header
offers three session-only layouts: monitor only, monitor plus the selected layer, or monitor plus the
selected layer and its Inspector. The compact layer companion shows only the selected row. Switching
between these layouts never clears the selection, and clicking that already-selected compact row does
not toggle it off. With no selected layer the companion icons stay visible and disabled. The
monitor retains all available space.
**Why:** Operators need the larger confidence-monitor picture without losing the row state and fields
they are actively checking; fullscreen should change presentation, not silently change editing context.
**Acceptance:**

- WHEN PGM or PVW is maximized with no selected layer THEN it remains monitor-only, with the
  layer and Inspector icons visible and disabled
- WHEN a layer is already selected THEN the maximized monitor offers monitor-only, selected-layer and
  selected-layer-plus-Inspector layouts, defaulting to monitor-only
- WHEN the operator switches to monitor-only and later restores either companion layout THEN the same
  layer remains selected and reappears without a new row click
- WHEN the selected row is clicked in the compact companion THEN it stays selected
- WHEN the Inspector is shown to the right of the maximized monitor THEN closing it returns to the
  selected-layer layout without clearing the selected layer
- WHEN either companion layout is active THEN the selected layer occupies one unscrolled row
  below the picture without headers
- WHEN the Inspector is included THEN its separate right column spans the workspace height
- WHEN any panel is maximized THEN hide the app header and status footer, keep the panel's own
  controls and applicable alerts, and restore the bars on exit
- WHEN the monitor header is narrow THEN the preview tools and layout controls retain distinct hitboxes

## [~] R-112 — Distinguish Live layouts in the Layers table ⟨priority: medium — the owner, 2026-11-09⟩ — `openspec/changes/distinguish-live-layout-rows/`

Use **Live layouts** for the section that holds multi-frame graphics and for that category in
Templates. A grey rule, neutral background and layout icon mark the transition from ordinary
graphics. Draw the divider once before the first visible layout row. Keep existing row aliases
and the station's layer assignments.

## [~] R-113 — Show the selected preset's dynamic fields in Inspector ⟨priority: medium — the owner, 2026-11-10⟩ — `openspec/changes/show-inspector-fields-for-selected-look/`

**What:** Show the selected Look's fields and shared fields. Match ownership by the managed composition instance.
Give a title bound in a reused single-frame composition one value across the presets containing that frame.

**Acceptance:** Switching Look tabs changes the field list and preserves drafts. Root fields and other
shared groups remain visible. If the catalogue lacks ownership metadata, use a coherent
Look map from the same channel's retained template page. Keep all fields accessible when there
is no verified ownership map.

- WHEN the same authored title travels with a reused live frame in multiple presets THEN editing
  it updates every occurrence on that row. Apply and Discard use the ordinary field controls.
- WHEN a preset contains its own title or a different frame THEN its field value remains independent.

## [~] R-114 — Rename text file delimiters ⟨priority: high — owner, 2026-11-10⟩ — `openspec/changes/rename-text-delimiters/`

**What:** Allow administrators to rename the built-in and custom delimiter labels in Station setup.

**Why:** Owner workflow confirmed on 2026-11-10.

**Acceptance:**

- WHEN a label changes THEN the delimiter keeps its stable id and split value, including existing field assignments.

## [~] R-116 — Read Word documents as text file sources ⟨priority: high — owner, 2026-11-10⟩ — `openspec/changes/read-word-text-sources/`

**What:** Offer .doc and .docx alongside plain-text inputs in file-source selectors for ticker and compatible fields; remove JSON from new picks.

**Why:** Owner workflow confirmed on 2026-11-10.

**Acceptance:**

- WHEN a supported Word document is selected THEN read its visible text as plain text and preserve Persian and paragraph boundaries. WHEN an existing JSON assignment is reopened THEN it still loads; removing the picker option does not delete existing data.

## [~] R-117 — ON PVW and Play are independent on each layer ⟨priority: high — owner, 2026-11-10⟩ — `openspec/changes/independent-pvw-and-program/`

**What:** Keep ON PVW and Play available together on a loaded layer. Inspector edits appear immediately in the browser preview and reach PGM only after the operator presses Update on air. An off-air Update stores the values for the next Take.

**Why:** Operators need to check changes while the same row is on air, without switching off the preview or applying a draft to PGM.

**Acceptance:**

- WHEN a bound row is already playing THEN ON PVW is available and does not mute, reload, start or stop any CasparCG producer.
- WHEN a row is on PVW and Play is pressed THEN Take uses the applied values; PVW and its draft stay available.
- WHEN the operator edits the Inspector THEN PVW reflects the draft without sending it to air. Update on air commits it; Update on an off-air row stores it without a playout command.
- WHEN a Position draft differs from the applied placement THEN Layers shows the existing draft
  badge beside that row name with space between them, even if Position is the only edit. The on-air row's Update action includes
  Position. Applying or discarding the draft clears the badge when no other drafts remain.
- WHEN an older Bridge does not advertise independent PVW THEN its existing rehearsal protections remain in force. An off-air Update waiting for its reply does not end legacy rehearsal or restore its layer volume.
- WHEN Layers shows a bound row THEN the ON PVW column precedes Play, and the toolbar offers Stop All and Clear All. Row Remove remains available under its existing guard.
- WHEN Bridge verifies a supported resident page THEN its Position anchor and offsets can be
  drafted in PVW and applied with Update on air. A configured backup does not alone lock Position.
- WHEN the resident row has Live Source plates and Bridge verifies all of its visible seats THEN
  Update on air moves the artwork and occupied frames together, retaining the input producers and
  crop. The Bridge respects each engine's verified channel, page and input ownership. Unverified
  ownership or a move that sends a visible seat entirely outside the raster prevents the
  corresponding on-air Position update. When the Update also
  changes source bindings or an input crop, the console applies changed fields and bindings first,
  then the crop, then Position against the verified seats. A draft that fails or has not been sent
  remains available.
- WHEN a row is ON PVW THEN its retained page has a labelled template outline in the Preview raster, including before Preview Play and after Preview Stop. Use the authored visual element boxes where measurable, with the page footprint as a fallback.
- WHEN **Move template** is off in PVW THEN template outlines remain visible and dragging does not change Position. The tool starts off and is available when an eligible template is ready.
- WHEN the PVW toolbar shows its editing tools THEN **Move template** comes before **Crop input**,
  followed by **Edit frames** when available. **Crop input** appears for eligible **Crop edges**
  plates on PVW and enables after Preview Play. The editing tools use bordered icons with localized
  accessible names and tooltips at every width. The Safe Areas toggle and its settings share an edge.
- WHEN the operator selects a ratio in Safe Areas settings THEN the explanation follows that guide
  frame. It identifies the EBU reference for full-screen 16:9, the SMPTE reference for digital
  576- and 480-line 4:3 material, and proportional guides for Auto and custom frames. The
  100% frame and the additional 80% guide are described separately.
- WHEN the operator enables **Move template** and drags an editable template in PVW THEN select its row and stage its Position offsets in Inspector. Preserve the current anchor when known. The outline and preview follow the move in channel coordinates and the existing Update or Update on air action applies it.
- WHEN the operator switches **Move template** off or switches to **Crop input** or **Edit frames** THEN template dragging stops and completed Position drafts remain available for Update or Discard. The same Position locks apply to Inspector and Preview.
- WHEN the operator presses **Reset position** in an editable Position section THEN the
  template's authored anchor and offsets are staged and PVW follows immediately. **Discard**
  restores the applied position. **Update** or **Update on air** applies the reset.

## [~] R-118 — Monitor up to four linked Apasai Playout engines ⟨priority: high — owner, 2026-11-14⟩ — `openspec/changes/monitor-playout-redundancy/`

**What:** Show separate PGM pictures and signals for the configured engine and up to three reserves
of the selected channel. Identify the verified active engine and listen to a single programme return.
Send CG commands to the active engine after its external-graphics transfer contract is verified.
The opt-in static HTML pilot routes Control's Play, Update, Stop and Clear through complete,
prepared channel layouts. It verifies the owner, journals the request and recovers the
applied template state after a Bridge restart. The static HTML pilot passed on a real licensed
.26 pair, including the reserve's render before and after ownership transfer. A separate,
opt-in .37 DualReady pilot lets one durable Bridge continue graphics operations while the
other Engine is absent and use Playout's complete checkpoint for recovery.

**Acceptance:**

- WHEN the channel has four linked engines THEN Programme can show their named returns in a two-by-two grid.
- WHEN Playout confirms a control owner THEN identify that engine and let Follow use its programme audio.
- WHEN ownership is unknown THEN show no active designation and keep Follow silent.
- WHEN the configured Playout stops responding THEN keep each previously linked PGM return
  available as long as its own Engine can still verify the same channel and output. Keep
  the operator's explicit picture and sound selection available independently of the owner.
- WHEN the operator selects a verified B return or Follow resolves to it THEN the PGM meter shows that return's levels. A return without Playout meter telemetry uses its own stereo PCM peaks. The operator can show or hide the meter independently of listening. While shown, missing data leaves an empty meter scale.
- WHEN an opt-in channel uses quorum External CG v2 and ownership is confirmed THEN CG commands reach only the active engine's managed API.
- WHEN Core returns the exact External CG v2 migration refusal during legacy Play
  preparation THEN Bridge explains the refusal and keeps the unfinished preparation muted.
- WHEN the isolated managed pilot is connected and direct AMCP observation is unavailable
  THEN bound graphics commands still go through the verified Playout API. AMCP health and
  unbound layer controls retain their own reachability checks.
- WHEN both members report the same managed graphics revision but different programme keys
  THEN each PGM tile still reflects its own verified return.
- WHEN the Bridge restarts with an applied static graphic THEN Control restores its confirmed
  data and on-air state. A freshly prepared renderer shows the applied data without playing the entrance.
- WHEN an eligible finite manual cut sequence shows a page THEN Next uses the absolute
  page in Playout's applied layout, including after a restart or owner transfer. The last page
  holds and Stop returns the sequence to its first page.
- WHEN an installed Bridge opts one declared channel into DualReady THEN its configured
  Engine sessions remain independent and a confirmed returning member restores the
  same applied text, picture or manual page without replaying the entrance.
- WHEN a timed crawl or automatic sequence is eligible for recovery THEN verify its
  exact applied playback phase on the returning member, including its active page where applicable.
- WHEN a Sequence Folder uses a single finite manual Cut sequence with its pictures bundled
  in the export THEN Previous and Go to page change the same confirmed absolute page on
  Playout. The pilot uses the bundled pictures and leaves preview navigation local.
- WHEN the reserve Core restarts with a confirmed manual Cut page THEN Playout restores the
  same page and applied fields to the reserve's programme without a new Bridge layout command.
- WHEN a quorum reserve is behind on a committed layout THEN it catches up through Playout
  before handoff. A two-member quorum group that loses a voter keeps its existing output and
  refuses new managed commands until quorum returns. Quorum Play requires all configured
  template preparations.
- WHEN a prepared replica becomes the owner THEN the existing graphic remains available and the former owner's fence cannot change that output. Verify with the real CG Bridge and Control.
- WHEN one Bridge uses a fresh, explicitly enabled two-Engine .37 DualReady group and the
  unselected Engine is absent THEN graphics Play, Update, Stop and Clear use only the selected
  Engine's verified local permit and preserve the latest full checkpoint.
- WHEN contact with the selected DualReady Engine is lost THEN Bridge may select the other
  configured Engine after verifying its reported checkpoint. Bridge restores the last confirmed
  layout or retries the exact unresolved intent before accepting the next layout. The selected
  Engine remains selected when its peer returns. Ambiguous receipts and unrecognized checkpoints
  block new writes.
- WHEN a DualReady reserve returns or Playout provisions a replacement THEN Playout brings it
  to the latest complete layout and retains required assets. A graphic removed by Clear stays
  removed. Verify the behavior with Bridge and two licensed .37 Engines before station use.
- WHEN a backup is healthy but a row has media or live inputs unavailable there THEN Layers keeps
  the template name and a short backup status. Inspector expands to show the affected inputs and reasons.

**Backup-failure authority, 2026-11-24.** Playout .37 offers DualReady for availability on two
Engines. It relies on one durable Bridge controller and reports `globallyExclusiveOwner: false`.
Each Engine enforces its local permit. An isolated former selection can learn of a newer selection
when connectivity returns. Programme and Playlist authority keep their own Playout rules.
The Bridge pilot starts only on a fresh empty DualReady group with its first configured Engine.
Adopting an inherited checkpoint and activating the installed Bridge service remain separate work.

## [~] R-119 — Animate on-air live frame placement ⟨priority: high — owner, 2026-11-14⟩ — `openspec/changes/animate-live-frame-placement/`

**What:** Let the operator select Cut, Linear, Ease in, Ease out, Ease in/out, Bounce or Elastic and independently enable Fade for live frame placement and preset switches. Let the operator use Cut, Fade, Push or Slide over for an input change in the same frame.

**Why:** Operators need to reframe a running shot without restarting its input or abruptly changing the layout.

**Acceptance:**

- WHEN an eligible on-air row has a frame placement draft THEN the operator can choose motion, Fade and duration in Position. PVW follows the draft immediately and Update on air runs the chosen effect.
- WHEN two ordinary frames overlap only in transit during Update on air THEN the selected
  motion runs at their existing native depths. The lower picture passes behind the upper.
- WHEN moving or resizing an ordinary frame with **Allow overlap when moving or resizing**
  THEN it may settle overlapping another frame at the authored programme depth. This
  permission is off by default and preserves the existing Move and Resize requirements.
- WHEN Fade is enabled with Cut THEN the frame fades out, switches geometry, then fades in. WHEN Fade is enabled with motion THEN opacity dips while the frame moves.
- WHEN the effect runs THEN the seated image, mask and attached artwork follow the same placement and the input and its audio continue. Stop, Clear and emergency silence retain priority.
- WHEN a running template lacks effect support THEN regular frame placement remains available under its existing guards.
- WHEN applying an on-air frame placement with mirror-sync THEN the verified active page moves in place. Any configured effect runs on the active engine, and matching reserve pages and seats receive the settled result.
- WHEN switching between presets that share the same authored plate and running input THEN the shared frame moves and resizes from the outgoing placement to the incoming placement without starting the source again. The same applies to the reverse switch.
- WHEN a verified departing masked group would be painted in the wrong order during the reverse movement THEN the entire group exits before the shared frame moves. Returning to the previous preset restores its mask and plate order.
- WHEN previewing a preset or input change THEN the selected effect runs on PVW independently of PGM. Direct dragging and sizing stay immediate.
- WHEN a preset adds or removes frames THEN the incoming and outgoing pictures and masks animate. Shared frames stay above departing frames during movement. Once the effect settles, linked titles follow the destination preset's authored visibility.
- WHEN the preset effect selects a direction for departing plates THEN each eligible exiting plate and its attached artwork slide toward that edge and fade together. When a higher native seat would obscure retained programme content on that path, the programme uses Fade for that departing group.
- WHEN the preset effect selects a direction for arriving plates THEN each eligible arriving plate and its attached artwork slide in from that edge and fade in together. The incoming and outgoing directions are selected independently.
- WHEN an animated preset changes a retained plate's aspect or input fit THEN the input keeps playing and its framing moves with its box. The native mixer and template artwork share a scheduled phase start on each supported engine.
- WHEN the operator enables the preset Fade option THEN the shared picture also fades while changing position or size. Independent Preview uses the same channel-frame budget. Preview follows a confirmed programme switch without replaying its effect.
- WHEN the active engine has a verified resident preset and can animate a legacy A/B switch
  safely THEN a configured B alone does not force the active engine to Cut. The reserve receives
  the corresponding settled preset through the Bridge's guarded mirror.
- WHEN a plate has a mask THEN its operator Crop is unavailable. Its mask and the Crop of an eligible unmasked neighbor remain editable.
- WHEN swapping one independently seated input THEN the operator can use Cut, Fade, Push or Slide over inside that plate, including in a multi-plate layout. Push and Slide over enter from the chosen side and keep the plate, artwork and neighbouring inputs fixed. An eligible held input or a single preserved mask rectangle may be reused. A refused effect keeps the working input applied.
- WHEN a moving source fill overhangs the programme aperture perpendicular to travel THEN Bridge refuses that direction before writing to the engine and points to an eligible direction, Fade or Cut.
- WHEN a verified mirror-sync pair is active THEN the engine holding programme runs the input effect and the verified reserve receives the settled input using its own media.
- WHEN a row preset is confirmed THEN the local PVW follows it unless the operator has chosen another Inspector preset since the row request began. A refused update keeps the existing PVW cue.
- WHEN the same engine reconnects after a preset effect was interrupted THEN the previous arrangement and its resident artwork recover together, and only temporary arriving seats are muted and cleared.

## [~] R-120 — Author Live layouts in CG Control ⟨priority: high — owner, 2026-11-15⟩ — `openspec/changes/author-live-layouts/`

**What:** Create, edit and duplicate live layouts from CG Control. Store stable frame inputs and titles, reusable preset arrangements, an optional color/image/video background and layout-wide effects.
**Why:** Operators need to prepare a programme and move between panel and individual guest shots during a show.
**Acceptance:**

- WHEN opening New multi-plate layout THEN it starts with no frames or presets. The operator can add either first, choose each preset's members and grid arrangement, and bind a title and input to each frame.
- WHEN authoring a multi-plate layout THEN the operator can add up to six plates and include all six
  in a preset. The saved layout reopens with the same plates, inputs and arrangement.
- WHEN creating, editing or duplicating a layout from Templates THEN the action and editor title
  use the corresponding multi-plate label in English, Persian or Arabic. A new layout starts
  with a localized name. Editing opens the saved name for that layout.
- WHEN choosing a background or layout-wide effect THEN the operator can preview it and reuse it across that layout's presets.
- WHEN choosing Background → None THEN the space around the frames remains transparent in previews and the exported package, including during Focus and Return.
- WHEN focusing a frame or returning THEN PVW and PGM use the configured effect and Return restores the original preset, positions, titles and inputs.
- WHEN another frame is selected during Focus THEN the chosen Cut, Fade, Motion, Push or Slide over plays directly between solo views with their existing inputs.
- WHEN Focus switches with Push or Slide over THEN each frame's attached graphics follow its movement and clip to the same visible area as the picture in PVW and PGM.
- WHEN the operator styles titles THEN the layout-wide style applies to every frame and individual frames may override it. Box dimensions, padding, alignment, vertical offset, text color, background, stroke, shadows, corner radius and wrap save with the layout. Imported fonts are packaged in the VCG.
- WHEN choosing Digits under Title style Advanced THEN Persian, Latin or Arabic-Indic digits appear in authored titles, the exported VCG, and dynamic title updates.
- WHEN opening Advanced plate controls THEN Plate appearance contains the authored fit, aspect ratio, border and mask. Operator permissions in CG Control contains access to moving, resizing and editing the mask. The editor uses Plate consistently with Designer.
- WHEN giving the operator permission for an ordinary plate THEN Advanced plate controls
  also offers **Allow overlap when moving or resizing** beside Move and Resize. Saving
  and reopening retains that plate's selection.
- WHEN selecting a saved live layout in Templates THEN Export .vcg saves its verified package as a file. Using Import a .vcg restores the layout, embedded assets and editor access.
- WHEN setting a plate border THEN the operator can set its color and width. Width zero hides the border. The rectangular border has the same thickness on all edges, follows the plate through presets and Focus, and saves with the VCG. The editor shows its selection outline outside the authored border.
- WHEN a selected plate touches another plate or the canvas edge THEN the selection outline remains visible on every side without changing picture order.
- WHEN the operator presses Zero gap THEN both gaps in that preset become zero. The preset's margins, arrangement and assigned plates are preserved.
- WHEN the operator edits a preset name THEN the field is in the Preset tab. Add preset opens that tab with the name ready to edit.
- WHEN editing a preset in Arrange THEN the operator can set the default aspect ratio and input fit for that preset. Each plate can override either value in that preset. Aspect ratio sets the shape of the plate. Crop edges fills that shape with a centered crop and Fit whole picture contains the entire input. A portrait panel and a 16:9 single-plate preset can show the same source with different framing. Focus continues to fill the programme canvas.
- WHEN selecting a position in a preset THEN the selected frame swaps with its occupant. A frame's optional Focus label identifies it on both PVW and PGM controls.
- WHEN adding text to a frame THEN each text can inherit the frame's style and have its own editable value, position and overrides.
- WHEN selecting a preset or frame THEN the editor marks the selection with a steady header and keeps Arrange in the editor's main scroll area. Focus remains available for each frame of a panel or solo preview.
- WHEN rehearsing a direct solo frame switch in the editor or PVW THEN the configured switch effect plays.
- WHEN Show title in Focus is off THEN the title is absent from its solo view and follows the regular preset visibility on Return.
- WHEN arranging a preset with at least two frames THEN its horizontal and vertical gaps are visible beside the arrangement tools.
- WHEN one layout is on air THEN the operator can create and edit another one or duplicate the running layout for the next programme. Designer-authored layouts remain available through the existing workflow.

## [~] R-121 — Edit masks and attach frame templates inside New multi-plate layout ⟨priority: medium — owner, 2026-11-15⟩

**What:** Reuse Designer VCGs as graphics or masked live inputs bound to a frame across presets. Adjust their placement and the direct frame mask in the New multi-plate layout preview.
**Why:** An operator can fit prepared artwork around a captured subtitle strip or a live shot while keeping the shared layout editable.
**Acceptance:**

- WHEN an operator selects a frame and opens Advanced THEN they can edit a rectangular input mask with handles and numeric values, or attach a Designer VCG to the chosen frame across its presets and Focus views.
- WHEN the attached VCG is artwork THEN it renders over the current frame input. WHEN it uses a masked live plate THEN the selected input feeds that plate and the authored artwork, mask and relative geometry are preserved.
- WHEN the operator attaches multiple graphics THEN they can reorder and position them independently. WHEN the operator moves or resizes an attachment THEN the preview updates and Save, Edit and Duplicate preserve the order, placement and packaged assets.
- WHEN moving a frame or switching preset, Focus or Return THEN its artwork moves and takes the same effect with it. Regular presets restore their saved placements and the shared input mask follows the same frame.

The frame graphics importer renders verified still artwork and can carry one shared masked plate per frame.
A masked attachment uses the frame's selected input. Save keeps the original attachment sources so Edit and Duplicate
remain self-contained. Older presets keep their authored placements until that frame's graphics are edited.
Distinct existing masks retain their preset bindings where making them shared would change the picture.
Repeatable playback and independent timeline animation within imported artwork need a separate runtime design.

### Pre-air source audio indicators

The source picker, assigned-input fields, and Station setup show vertical source meters flush with the
picture of each live input and Playlist output. Equal-width rails display every channel delivered with
the measurement. An input with no channel count yet shows two empty rails with a neutral outline.
Station setup opens Live sources in Grid view and also offers List view. Both views display an
input's specific video format as read-only metadata and omit the format label when Playout supplies
Auto or no format. The New multi-plate layout preview offers an off-by-default VU toggle.
When on, meters beside eligible frames use their full frame height. PGM meters stay with their respective
engine pictures, including when all pictures and meters are visible.
Source defaults, the picker, and Station setup identify the last server to supply the input list. A cached
list keeps its own server identity even if the active programme engine changes.
The Bridge groups visible live inputs and Playlist outputs into bounded, authenticated requests to the
engine that supplied the source list. On an engine without independent source telemetry, a currently
checked input can use fresh readings from its preview lease. Unavailable or stale readings leave the
meter empty. Media clips and stills have no meter in the layout or input picker.

## [~] R-122 — Restore programme graphics after a short Apasai Playout outage

- WHEN the active engine reconnects within the configured window THEN Bridge may re-take only previously confirmed programme rows that are verified empty on that same engine. The default window is five seconds. A value of zero disables automatic recovery.
- WHEN playback survived the outage, a row was deliberately stopped or cleared, or the active engine changed THEN automatic recovery sends no new take for that row.
- WHEN the window expires or a row cannot be recovered THEN the remaining affected rows use the operator-confirmed recovery notice.
- WHEN a station admin edits the window in Connection → Advanced THEN Apply servers saves it with the connection settings.

## [~] R-123 — Choose separate interface and feedback languages in CG Control ⟨priority: medium — owner, 2026-11-23⟩ — `openspec/changes/control-languages/`

**What:** In General, the operator can set English, Persian or Arabic independently for interface text and command feedback. An explicit selection in the installer sets both languages on the next launch (P-079). Without a setup choice or saved preferences, they are English.

**Acceptance:**

- WHEN the operator keeps the interface in English and selects Persian or Arabic feedback THEN action confirmations and refusals use that language.
- WHEN CG Bridge or Playout rejects an operation THEN CG Control uses the feedback language for the explanation, including all recognized reasons, even when the reply carries English diagnostic text.
- WHEN an operation returns an unrecognized diagnostic THEN the operator sees a localized summary and technical details remain available to diagnose the cause.
- WHEN the operator selects Persian or Arabic as the interface language THEN the settings, labels, fields and tables flow right to left and numeric transport fields and authored names retain their own direction.
- WHEN a field shows a translated placeholder THEN it follows the interface direction. Entered values retain the direction set for their content.
- WHEN Persian or Arabic is the interface language THEN modal tabs, Inspector fields, option labels, tooltips, confirmations and statuses use that language, while action messages use the selected feedback language.
- WHEN interface text or action feedback names the product THEN it displays CG Control in English lettering within the selected language.
- WHEN the operator uses a password field THEN the tooltip and accessible name describe the next action in the interface language. They show Show password while the value is masked and Hide password while it is visible.
- WHEN Station setup shows an assigned graphic THEN the template name is aligned with the table direction, and the tooltip uses its display name. The visibility switch knob stays on its track in both RTL positions.
- WHEN the operator reads the first action column in Layers THEN the localized heading names both Load and Remove and the button names its available action.
- WHEN the operator opens Layers, Station setup, the Inspector or a removal confirmation THEN generated layer names agree across views in the current language and custom names stay as entered.
- WHEN the operator opens the source picker THEN its title is centered and A/B indicators stay beside thumbnails in the Inputs and Media lists and at the end of each Media grid caption (the left edge in RTL).
- WHEN the operator hovers a source preview THEN its status and tooltip are localized. The source lists label the catalogue server independently of the picture or audio provider, and the A/B indicators stay beside the picker chevron in Inspector and source defaults.
- WHEN the operator reads the Channel tab in Persian or Arabic THEN the dimensions and frame-rate units keep their technical order, and the video and output explanations are localized.
- WHEN a title, status, tooltip or feedback sentence in Persian or Arabic starts with a Latin name THEN that name leads from the right and retains the order of its letters. The message direction comes from the selected feedback language.
- WHEN the operator hovers a Layers preset with a Persian or Arabic name in the English interface THEN the authored name comes before the separator, followed by the plate count and its label as one phrase.
- WHEN the operator opens Station layers THEN column labels and descriptions follow the interface direction, with separate isolation for authored values and technical identifiers.
- WHEN the PGM status strip wraps THEN audio controls remain flush with its right edge in English and its left edge in Persian or Arabic.
- WHEN a preset is selected in the Inspector THEN it has the standard button shape and its selected color remains visible.
- WHEN Advanced or an Inspector section is collapsed THEN its chevron points left in RTL and right in English. When expanded it points down.
- WHEN a Persian operator views an inherited preset input THEN the generated label uses «پیشفرض» and keeps the source name as authored.
- WHEN a developer edits a translation value before building THEN CG Control bundles the updated catalog. The root README links to the catalog source files.

## [~] R-124 — Arrange CG Control panels and save UI profiles ⟨priority: medium — owner, 2026-11-23⟩ — `openspec/changes/configure-control-workspace/`

**What:** Choose the physical monitor order, whether layers are above or below monitors, and the
Inspector side. Choose stacked or side-by-side regular and live layers from the Layers panel.
Save and restore these settings and panel dimensions in local UI profiles.

**Acceptance:**

- WHEN a workspace option is changed THEN its panel moves and current previews and selected layers stay active.
- WHEN a UI profile is loaded in any supported interface language THEN the saved physical positions and dimensions return.
- WHEN an operator wants to restore the default panel arrangement THEN they can reset it in Settings → General → Workspace.
- WHEN the Layers panel has room and the operator chooses side-by-side groups THEN regular
  and live layers appear in separate columns with their own headers and the existing layer actions.
- WHEN the Layers panel becomes too narrow THEN it displays the groups in one list while
  retaining the operator's layout preference.

## [~] R-125 — Control local video preview per plate ⟨priority: medium — owner, 2026-11-23⟩ — `openspec/changes/author-live-layouts/`

**What:** Give video plates in New multi-plate layout local Play/Pause and both PVW and New multi-plate layout a reset control after playback starts.

**Acceptance:**

- WHEN the editor preview first shows a video THEN it stays paused until that plate's Play is pressed.
- WHEN Reset is pressed after playback then only that video's local preview returns to the start and pauses.
- WHEN a preset contains both an NDI input and a video THEN each plate displays only its assigned source. Video preview transport appears only on the video plate.
- WHEN the operator opens the Plate tab THEN the Layout effects disclosure is available there and its choices apply across the layout.
- WHEN the operator chooses a known library video in New/Edit multi-plate layout THEN its poster
  appears before local Play. A saved layout with an available library video displays it in PVW.
- WHEN a library video is visible in PVW THEN its local media transport supplies the speaker status.
  The plate does not repeat the Programme mute state beside the local control.
- WHEN the operator chooses Reset to defaults in Arrange THEN the selected preset returns
  to its factory arrangement, including gap, margins and placement, and retains its sources.

## [~] R-126 — Group everyday CG Control settings in General ⟨priority: medium — owner, 2026-11-23⟩ — `openspec/changes/organize-control-general-settings/`

**What:** Put language, workspace and the Lunar Hijri correction in one General tab.

**Acceptance:**

- WHEN Settings is opened THEN General contains the date correction and local preferences.
- WHEN a station admin changes the correction THEN the existing bridge write and authorization apply.

## [~] R-127 — Confirm reset of the delimiter list ⟨priority: medium — owner, 2026-11-23⟩ — `openspec/changes/confirm-delimiter-reset/`

**What:** Explain how replacing custom delimiter choices can affect future file settings for graphics.

**Acceptance:**

- WHEN the operator cancels the warning THEN the list stays unchanged.
- WHEN the operator confirms THEN the shipped delimiter list is restored.

## [~] R-128 — Read localized Audit logs in a chosen calendar ⟨priority: medium — owner, 2026-11-23⟩ — `openspec/changes/audit-calendar-and-localization/`

**What:** Show the Audit controls and recorded actions in the interface language. Choose Gregorian, Jalali or Lunar Hijri for Audit in Settings → General. The choice is saved on this console and defaults to Gregorian.

**Acceptance:**

- WHEN the interface uses Persian or Arabic THEN Audit filters, result and action labels, empty and read states, and technical labels use that language and follow right-to-left layout.
- WHEN the operator selects a calendar THEN the table, selected event details and date filters all read dates in it. Lunar Hijri applies the station correction.
- WHEN a valid date filter is entered or picked THEN Bridge receives that local day's Gregorian bounds as UTC instants. Invalid or reversed date ranges issue no filter request.
- WHEN an event is opened or copied THEN its original UTC stamp, identifiers and audit data remain available.

## [~] R-129 — Float CG Control panels on a second display — `openspec/changes/float-control-panels/`

**What:** Let the operator detach and redock PGM, PVW, Layers and Inspector as workstation-local windows. Keep a single CG Control session across the workspace. Give operators individual and combined visibility controls for docked monitors. Docked monitors use the companion layouts from R-111. Detached monitors maximize independently on their own display.

**Acceptance:**

- WHEN the operator detaches a panel THEN its window can move to another display and maximize there, and the other panels remain available in the main window.
- WHEN an operator edits a field in the Inspector window THEN Keyboard digit mode follows the active input language on each keystroke, including after the keyboard language changes.
- WHEN a detached PGM or PVW is maximized THEN the window contains the monitor and its own controls. Layers and Inspector remain visible in their existing windows and use the same selection and draft.
- WHEN PGM or PVW is maximized inside the main window THEN the existing R-111 controls remain available for docked companions. A separately detached Layers or Inspector panel retains its existing placement and a single interactive surface.
- WHEN a main toolbar tooltip overlaps docked panels THEN its full text remains visible above those panels and the tooltip leaves panel controls clickable.
- WHEN a command toast overlaps the docked Layers panel or another docked panel THEN its full message remains visible, panel controls remain clickable, and assistive technology receives one announcement.
- WHEN both monitors are docked THEN the main toolbar offers a combined visibility control and a separate control for each monitor. An individual control changes its own monitor. The combined control hides both when both are visible and shows both when either is hidden.
- WHEN one monitor is detached THEN the toolbar names and controls the remaining docked monitor. WHEN both are detached THEN monitor visibility controls are absent until a monitor redocks.
- WHEN PGM or PVW redocks THEN the returning monitor becomes visible in the main window. The other monitor retains its own visibility.
- WHEN the operator changes monitor visibility THEN the selected row and drafts are preserved and no playout command is sent. Monitor visibility is session-only and follows the shipped defaults on a new session.
- WHEN Inspector is detached and the operator clicks the already selected row again THEN the row remains selected and Inspector stays open. Selecting a different row updates that same Inspector.
- WHEN the operator changes window or companion layout THEN active preview and monitor sound retain their state. No duplicate input or output preview is opened and no playout action is sent as a result of a layout change.
- WHEN the operator chooses Exit floating THEN the same panel returns to its previous place in the main window, including its current state.
- Detached windows offer Exit floating as the only action that dismisses them while CG Control is running. A system close request such as Alt+F4 leaves the panel available. Closing CG Control through the main window retains the existing close behavior and ends the whole session.
- WHEN a local UI profile is saved or restored THEN it includes detached panels' positions and sizes. A window returns to a visible display when its previous display is disconnected.
- Verify docked and detached maximize and restore, repeated and changed row selections, editable drafts, return signals, preview and audio, Exit floating, the native close guard and display removal in the packaged Windows application with two displays.

**Prototype evidence:** Windows kept the same preview iframe, WebRTC connection and advancing
video and audio when it docked, detached, maximized, restored and redocked the same WebView2
panel window. The detached close guard held an independent close request. The prototype used
one display. The installed-workspace verification also covers playback continuity across detach
and redock, with two displays when available.

## [~] R-130 — Carry a masked overlay with its base plate across presets ⟨priority: medium — owner, 2026-11-28⟩ — `openspec/changes/author-live-layouts/`

**What:** In New/Edit multi-plate layout, link a live plate to another plate. Store its placement
relative to the base once, with the upper plate's existing independent source and shared mask.

**Acceptance:**

- WHEN a preset includes the base plate THEN the linked plate appears above it and takes no separate arrangement slot.
- WHEN the base plate is moved or resized in another preset THEN the overlay follows its relative placement and keeps the same mask.
- WHEN the base plate is omitted from a preset THEN its overlays are omitted automatically.
- WHEN the layout is saved, reopened or rehearsed THEN the link, source, mask, placement and foreground order agree with Programme.
- WHEN the operator invokes Focus THEN the selected base expands with its linked overlays and their masks. Only independent plates are offered as Focus destinations.
- WHEN the operator presses the corner Focus control in New/Edit multi-plate layout THEN it opens Focus even where another shot overlaps that corner.
- WHEN linked plates overlap and their media previews are available THEN each plate has independently usable preview transport controls.
- WHEN CG Control rebuilds an older verified authoring package THEN it restores linked overlays in the derived Focus looks. A row on air continues with its current page until that page can be replaced safely.
- WHEN the operator returns from Focus THEN the originating preset and its overlays are restored.
- WHEN an existing row is showing a legacy overlay-only Focus THEN the operator can return to its original preset or select a valid Focus.
- WHEN the operator edits a plate THEN Overlay on is below Focus label.
- WHEN a plate moves or resizes during a preset or Focus transition THEN its mask, border,
  title and attached artwork travel with it through the transition.

## [~] R-131 — Show the clean Playlist picture behind PVW graphics ⟨priority: medium — owner, 2026-12-01⟩ — `openspec/changes/pvw-playlist-background/`

**What:** Add a PVW control that switches between the transparency checkerboard and the clean
Playlist picture for the selected channel. Keep rendering graphics locally over the background.

**Why:** Operators can check the placement, contrast and transparency of a graphic against the
picture it will accompany on air.

**Acceptance:**

- WHEN the console has no saved preference THEN PVW uses the checkerboard and offers
  **Show Playlist behind preview**. The choice persists on this console and follows PVW through
  docking, maximizing and floating.
- WHEN Playlist background is selected and its current picture is available THEN the clean
  Playlist source for the selected logical channel on its verified active engine fills the
  preview raster behind the graphics. Selecting **Show transparency checkerboard** restores it.
- WHEN the channel or active engine changes, the connection is recovering, or the clean picture
  cannot be confirmed THEN PVW shows the local graphics over the checkerboard and reports
  **Playlist picture unavailable** until a current picture arrives. PVW never substitutes the
  PGM return.
- WHEN the operator switches the background or uses the preview transport THEN the background
  remains silent and the programme output and controls stay untouched.
