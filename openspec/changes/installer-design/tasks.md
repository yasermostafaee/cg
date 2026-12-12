# installer-design — tasks (`INSTALLER-DESIGN-01` v2, `P-063`)

## 0. Design first

- [x] 0.1 The technology compared, with sources; (c2) chosen — a native Rust front end (`design.md` §0)
- [x] 0.2 Every screen of §2 drawn as a static page with the real tokens, faces, icons and tiles
      (`Claude outputs/INSTALLER-DESIGN-01-screens/mockup/`, generated from the repo's own sources)

## 1. CG Setup (`tools/setup-ui`)

- [x] 1.1 The command line read as NSIS reads it; `/S` (and Tauri's `/P`) hand it to the engine untouched
- [x] 1.2 The trailer: engine, configuration, tile, guide, each hashed; found before a certificate table
- [x] 1.3 The progress model: CG Bridge's logged steps (keyed to `cg-bridge.nsi`, tested); the apps'
      observed steps; within a step only bytes move the bar
- [x] 1.4 The pages' model and layout: Welcome, Location, Installing, Done, Error; the words in one file
- [x] 1.5 The painter: Direct2D / DirectWrite, the palette (tested against `theme.ts`), lucide icons,
      and each product's own tile in the rail and Welcome, rescaled per DPI.
- [x] 1.6 The window: frameless, DWM shadow and corners, its title bar, per-monitor DPI, keyboard,
      motion with reduced motion, the engine run and read on worker threads
- [x] 1.7 UI Automation: every text and control, Invoke / Toggle / RangeValue
- [x] 1.8 `cg-setup-pack`: icon, version, CG Bridge's `requireAdministrator`, the engine's version
      checked, the blobs appended
- [x] 1.9 Driven locally with a stand-in engine (the real engines must not run on the owner's machine):
      every page, exit codes 0 / 1 / 2, and the silent pass-through returning the engine's codes
- [x] 1.10 Refresh Designer's white tile and larger color accents, and Control's green accent.
      Verify 82 Windows Rust tests and offscreen setup captures at 100%, 150% and 200%, including
      reuse of the two exact-size tile bitmaps between paints.

## 2. Release tooling and CI

- [x] 2.1 `tools/release/src/pack-installers.mjs` (+ tests): sizes measured, `cg-setup-pack` per product
- [x] 2.2 `desktop.yml`: CG Setup tested and built (32-bit); the guide for Help; packed; engines kept
- [x] 2.3 The smokes: silent A/B against the engines; the apps' and CG Bridge's windows driven through
      UI Automation (fresh, update, error); the `setup-window` job (Server 2022 and 2025: WebView2
      blocked, the keyboard, 150 % / 200 %)
- [x] 2.4 The `installers`, `smoke`, `bridge-smoke` and `setup-window` jobs COMPLETED and GREEN on the
      pushed commit, each confirmed to have run — `11ff890c`,
      https://github.com/yasermostafaee/cg/actions/runs/37168047465 (`installers` success; `smoke`
      success, 65/65 + the setup flows 64/64; `bridge-smoke` success, 39/39 + 31/31; `setup-window`
      success on `windows-2022` 35/35 and `windows-2025` 35/35; `release` skipped: tag only). The run
      before it (`88e3be9a`, 37166490439) was green on every product behaviour and red on two harness
      defects, fixed in `11ff890c`.
- [x] 2.5 The `pr.yml` `e2e` job COMPLETED and GREEN, confirmed to have run — `11ff890c`,
      https://github.com/yasermostafaee/cg/actions/runs/37168047476 (Designer 293 passed, Runtime 327
      passed)

## 3. Evidence and docs

- [x] 3.1 Every page of every installer captured on the clean runners (run 37168047465's artifacts
      `installer-smoke`, `bridge-smoke`, `setup-window-*`), beside its mockup in the report
- [x] 3.2 Every installer's size before (engine) and after (installer), each under +15 MB — run
      37168047465: CG Bridge 23,630,140 → 24,471,859 (+841,719); CG Control 217,602,964 →
      218,444,598 (+841,634); CG Designer 226,206,057 → 227,047,531 (+841,474)
- [x] 3.3 `CG-BRIDGE-FOR-PLAYOUT.md` §2: what the installer is now, and its size
- [x] 3.4 `P-063` filed and its status kept current; the report written

## 4. `RELEASE-0111-01` Part A — CG Bridge's separate-server page (`P-065`, 2026-10-04)

Lane: FULL (delivery source: what the installer gives its engine).

- [x] 4.1 §A0 established: the engine's options, defaults, store and validation — the engine refuses none
      of the three with an exit code (`--write-service-config` checks only "not empty"; the service checks
      the Playout address when it starts, after the installer exited 0); the report §A0
- [x] 4.2 `address.rs` — `normalisePlayoutAddress` and `splitHostPort`'s host, ported; one table
      (`packages/shared-ipc/tests/fixtures/playout-addresses.json`) read by the TypeScript test and the
      Rust test; `stricter` names what the page refuses on purpose
- [x] 4.3 `field.rs` (one line of text: caret, select-all, paste, Persian digits → ASCII); `server.rs`
      (pre-fill: command line > stored > none; the AMCP host follows; refusals in words; the engine's
      options); the Playout page in `layout.rs`; the painter; the window's keys, `WM_CHAR`, Ctrl+A/V;
      UI Automation Value and SelectionItem; this machine's IPv4 list (`GetAdaptersAddresses`)
- [x] 4.4 Unit tests (`cargo test -p cg-setup`, 66): the table, the field, the page's model and layout
- [x] 4.5 The CG Bridge smoke (B–G) and both upgrade acceptances COMPLETED and GREEN, each job RAN — on
      `61026bc3`, Desktop <https://github.com/yasermostafaee/cg/actions/runs/37210021257>: the CG Bridge
      smoke 109/109 (its results files), the upgrade from `0.10.0` 75/75 and from `0.11.0` 75/75; PR
      <https://github.com/yasermostafaee/cg/actions/runs/37210021254> (`e2e` RAN: runtime 328, designer 293
      passed). The first run, `1adacf9a` (Desktop 37207692158), was red on ONE check — the smoke pressed a
      Cancel the page does not have; the script was fixed (`683cb613`), not the page
- [x] 4.6 The screens: unticked, ticked and filled, a refusal, and the upgrade from `0.11.0` opened
      pre-filled — captured on the clean runner by the CG Bridge smoke (Desktop
      <https://github.com/yasermostafaee/cg/actions/runs/37207692158>, `1adacf9a`, artifact `bridge-smoke`),
      in `Claude outputs/RELEASE-0111-01-screens/` beside CG Setup's own previews
- [x] 4.7 `RELEASE-0111-01-A` A2 — a loopback `casparHost` on a separate server: the clean runner has no
      Playout, so `tools/caspar-bridge/tests/service-config.test.ts` joins the file the page writes to
      the Playout host the rewrite keys on (control: the unticked file rewrites nothing); the rewrite
      itself is `playout-address.integration.test.ts` A4 and `central-bridge-service.integration.test.ts`
      §5

## 5. `RELEASE-0111-01` Part D — the release that carries the page (`0.11.1`, 2026-10-04)

Lane: FULL (delivery: the version, the floor and the guide a client follows).

- [x] 5.1 `0.11.1` set through `tools/release` (nine sources, one version); `P-031`'s floor moved to
      `0.11.1` — `0.11.0` was never delivered — with an empty `git diff v0.11.0` over the five floor files
- [x] 5.2 `docs/release/0.11.1/install-guide.fa.md`: the separate server is the page (picture 2, CG
      Setup's own painter with documentation addresses — a runner's capture would carry its real ones),
      not a PowerShell line; the Playout's own checkbox «CG Bridge هم نصب شود» marked
      `[confirm with the Playout team]`; the one side step left (a static IP, in Windows' settings)
- [x] 5.3 The Welcome and console pictures re-captured at `0.11.1` and committed — from Desktop
      <https://github.com/yasermostafaee/cg/actions/runs/37207692158> (`1adacf9a`): CG Bridge's Welcome
      (`bridge-smoke`) and CG Control's (`setup-window-windows-2025`), each cut to the 800 × 520 window at
      (28, 28); the four console pictures from `guide-shots`. `guide.test.ts` now refuses a picture that shows
      the version when it is byte for byte an earlier release's (red on the interim copies, measured)
- [x] 5.4 The clean-Windows acceptance at `0.11.1`: fresh 74/74 (0.11.0's 73 and the Playout page), from
      `0.10.0` 75/75, from `0.11.0` 75/75; the payload scan read 15 source files and 6 built ones, both apps'
      exes among them (the Installers job's log) — Desktop
      <https://github.com/yasermostafaee/cg/actions/runs/37210021257>, `61026bc3`, every job RAN
- [x] 5.5 `v0.11.1` (annotated, "APASAI CG 0.11.1") tagged on `61026bc3`, whose PR run
      <https://github.com/yasermostafaee/cg/actions/runs/37210021254> and Desktop run
      <https://github.com/yasermostafaee/cg/actions/runs/37210021257> COMPLETED GREEN, every job RAN. The
      tag's own run <https://github.com/yasermostafaee/cg/actions/runs/37212150743> ran every job again and
      opened the draft: "APASAI CG 0.11.1", a draft pre-release, exactly five files — read back,
      re-downloaded, four `OK` against `SHA256SUMS.txt`, the delivered bytes scanned (8 files, no finding).
      `v0.11.0` retitled `v0.11.0 — superseded, do not use`, still a draft. **Not published.**
- [ ] 5.6 The owner's check on `0.11.1` (Windows 11's corners, 200 %, the page looked at); then archive, on
      the owner's word

## 6. Unattended CG Control installation and current Windows upgrade checks

- [x] Reuse an installed NDI 5/6 runtime. The guided wizard offers the bundled vendor setup.
      Defer it on silent or passive installs or when the guided installer receives `/NDI=defer`.
- [x] Exercise the real language chooser before Welcome and read a docked Layers row from its own
      WebView2 document. Keep the separate engine-command and preserved-session assertions.
- [x] Verify fresh installation, silent upgrades with open apps and the restored on-air row on
      clean Windows runners. All four upgrade cases from 0.11.3–0.11.6 passed on `aeb45487`.
      [Windows acceptance jobs](https://github.com/yasermostafaee/cg/actions/runs/46330674515/attempts/1).

The first [Windows smoke run](https://github.com/yasermostafaee/cg/actions/runs/46330674515/job/141564352067)
verified the saved Persian and Arabic installer language requests. It could not read the language of
the first window after Finish or verify nested fullscreen. The runner logged access denied on
closing the launched processes and WebView2 rejected a scripted fullscreen request.

- [x] Read the setup process token before opening the installed shortcut. Unelevated setup launches
      it directly. Elevated or unknown setup retains the desktop-shell route and fallback.
- [x] The [Windows installer smoke test](https://github.com/yasermostafaee/cg/actions/runs/46464263395/job/142018632763) on `59926b92` passed the nested-preview fullscreen check. All 89 setup unit tests passed on i686 Windows.
- [x] Fresh offline installation, the eight upgrade paths, the CG Bridge service and the setup windows on Server 2022 and 2025 passed on the [Windows run](https://github.com/yasermostafaee/cg/actions/runs/46464263395).
- [x] Verified the first CG Control windows and their distinct process identities on [`dfaa1933`](https://github.com/yasermostafaee/cg/actions/runs/49030040900/job/150813751822). The earlier failure and the fix are recorded below.

## 7. Per-user Finish launch (P-063 and P-079)

- [x] Reproduced on [clean Windows](https://github.com/yasermostafaee/cg/actions/runs/49022514677/job/150797502736). Both launched apps denied the smoke access. Control process 6196 stayed open through the update and prevented the profile check.
- [x] Launch the installed binary at the wizard’s integrity level, preserving shortcut identity. Keep desktop delegation for elevated or unknown contexts. Record fresh process identity and the Control window before closing each launch.
- [x] All 90 native setup tests passed on Windows x64. Built the 32-bit wizard separately. The local 32-bit test executable required elevation and did not run.
- [x] [Windows smoke](https://github.com/yasermostafaee/cg/actions/runs/49030040900/job/150813751822) confirmed launch and close for Designer and Control. The captured Control windows showed Persian on fresh install (PID 3724) and Arabic after upgrade (PID 4732). The second launches confirmed the saved languages. All [Windows acceptance jobs](https://github.com/yasermostafaee/cg/actions/runs/49030040900) passed.
- [x] Linux Playwright `E2E` passed on [`dfaa1933`](https://github.com/yasermostafaee/cg/actions/runs/49030040899/job/150819961970).
