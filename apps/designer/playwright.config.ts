import { existsSync } from 'node:fs';

import { chromium, defineConfig, devices } from '@playwright/test';

/**
 * Designer E2E (P-005). Runs the SAME shipped build via `vite preview` (matches
 * turbo `test:e2e` `dependsOn: ['build']` and the CI build→e2e order), Chromium,
 * headless. The app boots in test mode (no native dialogs) because the fixture sets
 * `window.CG_E2E` before app JS — see `tests/e2e/fixtures/designer.ts`.
 *
 * Local: `pnpm test:e2e` (turbo builds first) starts a FRESH preview of that build;
 * export `PW_REUSE_SERVER=1` to keep one running for fast iteration. CI: a separate
 * `e2e` job builds, caches the browser, then runs this.
 */
const PORT = 4321;

/**
 * Which browser binary Chromium runs against.
 *
 * - Explicit `PW_CHANNEL` always wins (e.g. `PW_CHANNEL=msedge`).
 * - CI runs the pinned, bundled Chromium — never auto-switch to a system browser,
 *   so the gate stays on the exact version `playwright install` pinned.
 * - Locally we AUTO-fall-back to system Chrome (`channel: 'chrome'`) when the bundled
 *   Chromium isn't installed. Playwright's browser CDN is geo-blocked from some
 *   locations (HTTP 403 "this service is not available in your location"), so the
 *   bundled download can't run there; this lets `pnpm test:e2e` work out of the box
 *   without anyone exporting `PW_CHANNEL` each time. See CLAUDE.md "E2E coverage".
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
 * How many Playwright workers this suite may run — P-034.
 *
 * CI stays at 1 (unchanged, and it wins outright). Locally the number comes from
 * `CG_E2E_WORKERS`, which `tools/gate-hook/src/bounded-turbo-cli.mjs` computes so that
 * `turboTaskConcurrency × workersPerSuite` fits the box; the arithmetic and its
 * invariant live there, with unit tests, and this file only reads the answer.
 *
 * Unset means an ISOLATED run — `pnpm --filter @cg/designer test:e2e`, or a hand-typed
 * `playwright test` — which is not contended and keeps Playwright's own default. That
 * is the same reasoning as the vitest half: the hazard is the PRODUCT of two fan-outs,
 * so capping a single-suite run would cost time and buy nothing.
 */
function resolveWorkers(): number | undefined {
  if (process.env.CI) return 1;
  const bounded = Number(process.env.CG_E2E_WORKERS);
  return Number.isInteger(bounded) && bounded >= 1 ? bounded : undefined;
}

/**
 * 🔴 `P-038` — the CI budget for THIS suite. The reasoning, the measurements and the
 * shared-cap arithmetic live once, in `apps/runtime/playwright.config.ts`; this is the
 * other half of the SAME sum and is meaningless read alone.
 *
 * 8.0 min here + 10.0 min there = 18 min, against ~21.4 min of usable room inside the job's
 * `timeout-minutes: 24` (raised from 20 on 2026-09-24, `MULTI-CHANNEL-01`; the arithmetic is
 * in the runtime config). This suite measures 5.7–6.8 min green (runs 35896106572 and
 * 35921029508, the second on a runner ~19 % slower) and must also cover its own `webServer`
 * boot, so 8.0 min is ~15 % headroom over the slowest measured run. **Raise this and you must
 * lower the runtime budget by the same amount.**
 *
 * ⚠ **LOWERED FROM 8.5 ON 2026-09-24** for the same reason as the last time: the Runtime suite
 * outgrew its 7.5 (`C-016`'s spec on a slow runner) and the SUM is fixed.
 *
 * ⚠ **LOWERED FROM 11 ON 2026-09-15, and nothing about this suite prompted it** — the
 * Runtime suite outgrew its 5 and the SUM is fixed, so the room had to come from the half
 * that was not using it. This suite has never spent more than 6.6 of its 11. If it grows
 * past ~7 min, raise it here and lower the other, or raise the job cap in `pr.yml` and
 * redo the arithmetic in one place: the runtime config, which owns it.
 *
 * 🔴 **RAISED 2026-10-15 (`RUN-NEXT-VERSION-01`, deltas A–H), 8 → 10, in its own commit and flagged
 * as shared CI config — the cap is UNCHANGED.** Run 38668193061 (`15be0821`) went red having failed
 * nothing: `331 passed`, `2 did not run`, _"Timed out waiting 480s for the test suite to run"_ —
 * the suite now needs ~8.2 min on the 4-core runner (it measured 5.7–6.8 before this run added the
 * steps, the date and time control, the Steps dialog, the picker and the timeline-sound specs). The
 * sum the cap allows still has room: 10 + 14 = 24 against ~27.4 usable (see the runtime config).
 *
 * 🔴 **RAISED 2026-10-22 (`RUN-NEXT-VERSION-03`), 10 → 11, with the cap (`30 → 35`) — flagged as shared
 * CI config.** Run 39629476965: this suite used 9.3 of its 10.0 (`343 passed`), under 7 % headroom,
 * while the Runtime suite ran out of its 14.0. 11 + 17 = 28 against ~32.4 usable (the runtime config).
 *
 * 🔴 **RAISED 2026-11-07 (`prepare-0-12-6-installers`), 11 → 17, with the cap (`35 → 40`).** Run
 * 42364749060 reached the 11-minute deadline without a failed assertion: `363 passed`, `60 did not
 * run`, and Playwright named the deadline itself. A one-worker Windows control run then reached a
 * 14-minute trial budget with `385 passed`, `32 did not run` after four timing retries, proving that
 * 14 minutes was not enough slow-runner headroom. The Runtime half completed all 399 tests in 14.4
 * minutes in the CI run, so 17 + 17 = 34 remains below the ~37.4 minutes available inside the
 * 40-minute job cap. Playwright, not the outer job, still owns any future overrun.
 */
// Run 46300605597 spent 16.6 minutes on 512 cases. The two suite budgets and
// the six-minute runner setup allowance are accounted for in the runtime config.
const CI_GLOBAL_TIMEOUT_MS = 20 * 60_000;

const workers = resolveWorkers();

export default defineConfig({
  // Locally: no global timeout (Playwright's default), so the key is absent rather than undefined.
  ...(process.env.CI ? { globalTimeout: CI_GLOBAL_TIMEOUT_MS } : {}),
  // P-036 — refuse to run against a stale build. See tools/gate-hook/src/e2e-staleness.mjs.
  globalSetup: './tests/e2e-global-setup.mjs',
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // Unset ⇒ Playwright's own default, so the key is absent rather than undefined.
  ...(workers === undefined ? {} : { workers }),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: `http://127.0.0.1:${String(PORT)}`,
    headless: true,
    trace: 'on-first-retry',
    video: 'off',
  },
  // `channel` is resolved above: unset in CI (pinned bundled Chromium) and when the
  // bundled browser is present locally; falls back to system Chrome locally when it
  // isn't (geo-blocked CDN). Override with `PW_CHANNEL=chrome|msedge`.
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...(channel === undefined ? {} : { channel }) },
    },
  ],
  webServer: {
    command: `pnpm exec vite preview --port ${String(PORT)} --strictPort`,
    url: `http://127.0.0.1:${String(PORT)}`,
    // B-073 — do NOT silently adopt whatever is already on PORT. `reuseExistingServer`
    // used to be on for every local run, so an ORPHANED `vite preview` left over from an
    // EARLIER build kept serving a stale `dist/` — the suite then tested old code and the
    // same commit passed or failed depending on which server happened to be listening
    // (the "identical runs, different results" flake). Default to a fresh preview of the
    // build turbo just produced; `--strictPort` makes an occupied port a LOUD failure
    // instead of a silent stale serve. Opt back in with PW_REUSE_SERVER=1 for fast
    // iteration when you know the running server matches your build.
    reuseExistingServer: process.env.PW_REUSE_SERVER === '1',
    timeout: 120_000,
  },
});
