import { existsSync } from 'node:fs';

import { chromium, defineConfig, devices } from '@playwright/test';

/**
 * Runtime E2E (R-001). The Runtime's first Playwright harness. Runs the SAME
 * shipped build via `vite preview` (matches turbo `test:e2e`
 * `dependsOn: ['build']` and the CI build→e2e order), Chromium, headless. The
 * app boots in test mode because the fixture sets `window.CG_E2E` before app JS
 * — see `tests/e2e/fixtures/runtime.ts`.
 *
 * Local: `pnpm test:e2e` (turbo builds first) starts a FRESH preview of that build;
 * export `PW_REUSE_SERVER=1` to keep one running for fast iteration. Mirrors the
 * Designer config.
 */
const PORT = 4174;

/**
 * Which browser binary Chromium runs against.
 *
 * - Explicit `PW_CHANNEL` always wins (e.g. `PW_CHANNEL=msedge`).
 * - CI runs the pinned, bundled Chromium — never auto-switch to a system
 *   browser, so the gate stays on the exact version `playwright install` pinned.
 * - Locally we AUTO-fall-back to system Chrome (`channel: 'chrome'`) when the
 *   bundled Chromium isn't installed (Playwright's browser CDN is geo-blocked
 *   from some locations, HTTP 403). See CLAUDE.md "E2E coverage".
 */
function resolveChannel(): string | undefined {
  if (process.env.PW_CHANNEL) return process.env.PW_CHANNEL;
  if (process.env.CI) return undefined;
  try {
    if (existsSync(chromium.executablePath())) return undefined;
  } catch {
    // executablePath() throws when no Chromium is registered → fall back below.
  }
  return 'chrome';
}

const channel = resolveChannel();

/**
 * How many Playwright workers this suite may run — P-034. Mirrors the Designer config:
 * CI stays at 1, an isolated run keeps Playwright's default, and a turbo-orchestrated
 * run takes the bound `tools/gate-hook/src/bounded-turbo-cli.mjs` exports. See that
 * file's `resolveE2eWorkers` for the arithmetic — a bare `turbo run test:e2e` used to
 * start both apps' suites at full width at once, and every test it broke was an
 * animate-within-N-milliseconds assertion.
 */
function resolveWorkers(): number | undefined {
  if (process.env.CI) return 1;
  const bounded = Number(process.env.CG_E2E_WORKERS);
  return Number.isInteger(bounded) && bounded >= 1 ? bounded : undefined;
}

/**
 * 🔴 `P-038` — THE SUITE MUST OUTLIVE ITS OWN OVERRUN LONG ENOUGH TO REPORT IT.
 *
 * Without this, a Runtime suite that overruns is killed by the CI job's
 * `timeout-minutes: 20` (`.github/workflows/pr.yml`), and turbo — which buffers a task's
 * output until the task COMPLETES — never flushes a line of it. A RED suite and a SLOW
 * suite then produce byte-identical evidence: job conclusion `cancelled`, zero runtime
 * output, and nothing to tell them apart. Measured three times (runs 33632277519
 * attempts 1 and 2, and 33637419829): 12 minutes of silence, then `The operation was
 * canceled`. Eleven genuinely failing specs rode two pushes looking exactly like flake.
 *
 * A `globalTimeout` BELOW the job cap makes Playwright itself end the run: it exits 1
 * with a summary, so the job concludes `failure` and names what failed. The cap stops
 * being the thing that decides.
 *
 * ⚠ **THE TWO SUITES SHARE ONE JOB, so their budgets must SUM under the cap.** CI runs
 * them SERIALLY (`bounded-turbo-cli` computes 1 concurrent task on the 4-vCPU runner), so
 * the arithmetic is 20 min cap − ~1.6 min setup − ~1 min build = ~17.4 min for both.
 * **Raise one and you must lower the other**, or the cap fires first and the evidence goes
 * back to being unreadable.
 *
 * 🔴 **REBALANCED 2026-09-15 — 8.5 (designer) + 7.5 (here) = 16, the same sum and the
 * same ~1.4 min of margin. THE SPLIT WAS WRONG, NOT THE TOTAL, and this suite's own
 * mechanism is what proved it.** Run 34894055817 (`189b5d43`) went RED having failed
 * nothing: `199 passed`, **`23 did not run`**, two errors belonging to no test —
 * _"Timed out waiting 300s for the test suite to run"_. That is P-038 working exactly as
 * designed (Playwright ended the run and SAID so, instead of the job cap eating the output),
 * and it is also the reading that a budget set against a 1.8 min suite had expired: this
 * suite now measures ~5.6 min of tests (300 s × 223/199, extrapolated from where the cut
 * landed) and the old 5 min could not hold even the tests, let alone the 120 s `webServer`
 * boot the budget must also cover.
 *
 * ⚠ **A BUDGET IS A DEADLINE, AND A RED DEADLINE IS INDISTINGUISHABLE FROM A RED SUITE
 * UNTIL SOMEBODY READS THE STEP.** The run's `conclusion` is `failure` either way; only
 * `23 did not run` tells the two apart. So do not "fix" a timeout like this by deleting or
 * skipping specs to fit — measure, and move the line.
 *
 * The numbers on 2026-09-15: designer 6.6 min measured green against 8.5 (~29 % headroom),
 * this suite ~5.6 against 7.5 (~34 %).
 *
 * 🔴 **REBALANCED AGAIN 2026-09-24 — 8.0 (designer) + 8.0 (here) = 16, the same sum.** This
 * suite measured 6.4 min at `00911e9a` (run 35896106572), and `C-016` adds its PROGRAM-return
 * spec (~0.5 min). Run 35921029508 then ran on a runner ~19 % slower (the designer took 6.8
 * against its 5.7 on the same span) and this suite reached its 7.5 with `3 did not run` —
 * inflated by that spec's own first-spelling failure and its retries, but the reading stands:
 * ~7.2 min on a slow runner against 7.5 is no headroom. At 8.0 each suite has ~15 % over its
 * slowest measured run. ⚠ **That is the last rebalance the fixed sum allows** — the next growth
 * of either suite needs the job cap in `pr.yml` raised and this arithmetic redone, which is the
 * owner's call (shared CI config), not a line to move again here.
 *
 * 🔴 **THE CAP WAS RAISED 2026-09-24 (`MULTI-CHANNEL-01`), AS THE NOTE ABOVE SAYS IT MUST BE — and
 * flagged to the owner as shared CI config, in its own commit so it reverts alone.** This suite
 * measured 7.7 / 7.7 / 7.9 min green against its 8.0 (runs 36033228077, 36035770252,
 * 36037329126: under 4 % headroom), and run 36039737205 went red having failed nothing —
 * `246 passed`, `10 did not run`, _"Timed out waiting 480s for the test suite to run"_ — one
 * flaky retry (`pgm-output-missing` §B-223's 15 s boot wait) was enough to cross it. The change
 * that caused the measurement owes its own specs on top. So: the job cap `20 → 24` min, this
 * budget `8 → 10`, the Designer's unchanged at 8.0. 8 + 10 = 18 min against 24 − ~1.6 setup
 * − ~1 build = ~21.4 usable — 3.4 min of margin, more than the old sum ever had. The next
 * growth redoes this arithmetic again, here.
 *
 * 🔴 **RAISED AGAIN 2026-09-30 (`CENTRAL-BRIDGE-01`), in its own commit and flagged as shared CI
 * config.** Run 36661037161 (`4d7d1bfd`) went red having failed nothing: `307 passed`, `3 did not
 * run`, _"Timed out waiting 600s for the test suite to run"_ — the suite now needs ~10.2 min, and
 * this change adds specs of its own (two consoles on one bridge, the token refusals). So: the job cap
 * `24 → 30` min, this budget `10 → 14`, the Designer's unchanged at 8.0. 8 + 14 = 22 min against
 * 30 − ~1.6 setup − ~1 build = ~27.4 usable — 5.4 min of margin. The next growth redoes this
 * arithmetic again, here.
 *
 * 🔴 **THE DESIGNER'S HALF RAISED 2026-10-15 (`RUN-NEXT-VERSION-01`), 8 → 10, cap unchanged.** Run
 * 38668193061 (`15be0821`): the Designer suite ran out of its 8.0 having failed nothing
 * (`331 passed`, `2 did not run`); this suite used 12.9 of its 14.0 in the same run. 10 + 14 = 24
 * against ~27.4 usable — 3.4 min of margin. The next growth of either suite needs the cap raised.
 *
 * 🔴 **RAISED 2026-10-22 (`RUN-NEXT-VERSION-03`), in its own commit and flagged as shared CI config —
 * the cap WITH it, as the note above says.** Run 39629476965 (`4a5cd051`, 4-core runner, the suites one
 * after the other) went red having failed nothing: this suite `350 passed`, `2 skipped`, the 353rd cut
 * off by _"Timed out waiting 840s for the test suite to run"_ — the run added the book (PVW pictures,
 * fitting, the block, Manage pages) and the masked date-and-time specs, ~368 tests now needing ~14.6
 * min. The Designer suite used 9.3 of its 10.0 in the same run (under 7 % headroom). So: this budget
 * `14 → 17` (~16 % over the measured need), the Designer's `10 → 11`, the job cap `30 → 35`.
 * 11 + 17 = 28 against 35 − ~1.6 setup − ~1 build = ~32.4 usable — 4.4 min of margin. The next growth
 * redoes this arithmetic again, here.
 *
 * 🔴 **THE DESIGNER'S HALF RAISED 2026-11-07 (`prepare-0-12-6-installers`), 11 → 17, with
 * the cap (`35 → 40`).** Run 42364749060: Designer exhausted 11 minutes with no failed assertion
 * (`363 passed`, `60 did not run`), while this Runtime suite completed all 399 tests in 14.4 minutes.
 * A one-worker Windows control then exhausted a 14-minute trial after four timing retries (`385
 * passed`, `32 did not run`). The budgets are now 17 + 17 = 34 against ~37.4 usable inside the
 * 40-minute cap; the cap still cannot hide a suite overrun and retains setup/build room.
 *
 * Run 43636673813 reached the 17-minute Runtime deadline with 44 tests still to run out of 461.
 * The observed rate projects roughly 18.8 minutes for the full suite. Allow 21 minutes for
 * Runtime and retain 17 for Designer, with a 44-minute job cap for setup and build.
 *
 * Run 44211228849 reached 1260 seconds with 384 unique Runtime passes and 98 not run.
 * Its 404 successful attempts took 1181.233 seconds; removing the 20 serial-group retry
 * passes leaves 1010.233 seconds for 384 healthy cases. Failed/interrupted attempts cost
 * another 46.5 seconds. Even excluding every retry, the measured rate projects 21.3 minutes
 * for the current 486 runnable cases, plus about 32 seconds of observed suite overhead.
 * Allow 26 minutes (~19% headroom over that healthy projection), retain Designer's 17,
 * and keep the same six-minute setup/build margin by raising the shared job cap to 49.
 * Individual assertion timeouts, retries and coverage are unchanged.
 */
// Run 46300605597 hit 26 minutes with 119 cases unrun. Its successful cases
// plus local timings for the previously untested cases account for over 25
// minutes before browser startup or retries. Allow 31 minutes for 592 cases.
// P-038 — run 49016182310 projects 21.2 minutes for all 574 Designer cases.
// Runtime 31 + Designer 25 + setup/build 6 = 62 minutes in pr.yml.
const CI_GLOBAL_TIMEOUT_MS = 31 * 60_000;

export default defineConfig({
  globalTimeout: process.env.CI ? CI_GLOBAL_TIMEOUT_MS : undefined,
  // P-036 — refuse to run against a stale build. See tools/gate-hook/src/e2e-staleness.mjs.
  globalSetup: './tests/e2e-global-setup.mjs',
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: resolveWorkers(),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: `http://127.0.0.1:${String(PORT)}`,
    headless: true,
    trace: 'on-first-retry',
    video: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel },
    },
  ],
  webServer: {
    command: `pnpm exec vite preview --port ${String(PORT)} --strictPort`,
    url: `http://127.0.0.1:${String(PORT)}`,
    // B-073 — never adopt an orphaned server serving a stale `dist/` (see the Designer
    // config for the full rationale). Fresh preview by default; `--strictPort` fails loudly
    // on an occupied port. PW_REUSE_SERVER=1 opts back into reuse for fast iteration.
    reuseExistingServer: process.env.PW_REUSE_SERVER === '1',
    timeout: 120_000,
  },
});
