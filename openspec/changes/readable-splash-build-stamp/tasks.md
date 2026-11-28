# Tasks

## 1. Shared splash identity

- [x] 1.1 Label release version and build date in the shared formatter; keep Git revision diagnostic-only.
- [x] 1.2 Keep development and `nogit` fallbacks truthful.
- [x] 1.3 Update shared and app splash tests.

## 2. Verification

- [ ] 2.1 Run focused checks, full gate and both splash E2E suites.

Integration follow-up, 2026-11-05: the merged formatter had labelled Version and Built but omitted
Revision, contrary to this accepted contract. The shared formatter now retains all available
identity values as `Version … · Revision … · Build date …`, without changing the structured build
object or advertising `0.0.0`/`nogit` as available identity. Four deterministic unit cases cover
release/source-only/no-Git/unavailable combinations; both browser assertions require the labelled
release identity. All four unit cases pass; the fresh 18-task app dependency build passes, as do
both complete splash browser suites within the integration batches. Both Designer TypeScript realms,
Runtime and splash-kit typechecks pass; splash-kit lint passes. The full repository gate and
carrying-commit Linux result are still owed and are not inferred from these focused checks.

Owner supersession, 2026-11-07: installed `1.0.0` splashes deliberately omit the visible Revision
segment. The shared structured build identity still retains the revision for diagnostics; only the
operator-facing text is `Version … · Build date …`.

## 3. Build identifier

- [x] Request a unique Git prefix of at least eight characters in the shared build stamp.
- [x] Use the same helper for packed installers and Setup preview.
- [x] Windows Chromium verified the identifier in English, Persian and Arabic with Git's default
      abbreviation set to seven. The Control and Designer stamps and the three Setup pack
      arguments all resolved to `dd439deb`.
- [ ] Verify the exact identifier inside each new Windows installer.
- [ ] Record the carrying Linux E2E result.
