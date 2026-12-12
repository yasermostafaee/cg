## Context

The source must be easy to update before packaging and the result must be uploadable to an ordinary company
web host without a framework or server-side renderer. Hosted file locations are not known yet.

## Decisions

- `docs/release/release-history.json` is the source of truth for public notes. The generator writes the HTML.
  Confirmed customer-delivered versions use published status and describe their changes in all three languages.
  A release date is optional and represents a public release date. Customer handover dates stay in
  the internal OpenSpec release task record.
- A confirmed delivery fixes that version and its installer artifacts. When the owner says a
  release is ready for delivery, compare it with the source snapshot of the last confirmed
  delivery and explain the recommended number before building customer installers. Use the
  highest impact across all included changes. Increase major and reset minor and patch for a
  compatibility break. Increase minor and reset patch for backward-compatible features or new
  capabilities in existing features. Increase only patch for a release of backward-compatible
  fixes. Review actual compatibility effects across supported upgrades, saved projects, and
  integrations. Commit labels are supporting evidence.
- Internal work uses build IDs and the `next` draft. Keep each accepted feature, improvement
  and fix as it lands and review the whole interval at delivery. When the installer format needs a numeric
  version before a customer release is decided, use an unreleased internal candidate higher
  than the last delivered version. Record this number as `candidateVersion` on `next` so the
  installer check can verify its notes while the public page omits the draft.
  The baseline for the customer version is always the last confirmed delivery.
- Set the selected version using `node tools/release/src/release-version.mjs --set <version>`
  before building the customer installers. Move the included changes into their numbered entry
  and regenerate the HTML. Pending items stay under `next`.
- `docs/release/index.html` is self-contained and responsive. The standalone page starts in Persian
  and uses embedded Vazirmatn. Embedded views pass the app's interface language through a URL fragment.
  The page selects the matching available panel on load and offers a manual language switch. Schema version 3
  requires all three translations. Sources using schema version 1 or 2 retain Persian and English.
  Native `details` elements make each
  numbered version independently clickable, with separate feature, fix and pending lists.
  Feature and fix topics are collapsed by default, with their localized title and item count
  in the summary. Each topic lists the individual changes when opened. Each schema v3 feature
  or fix may provide either a translated note or a translated topic with notes. Older flat
  notes remain readable in a default topic for their section.
  Each page contains at most fifteen numbered releases. Previous/next controls show a localized
  page count and enforce the first/last page boundaries. `next` entries remain authoring data.
- Designer Home and Help and CG Control Station setup open a self-contained page generated
  from the notes and the app version at build time. An internal candidate gets a localized
  trial label, its number and completed topics. Planned checks stay internal. The public file
  continues to omit the draft. The build cache includes the source, renderer and font inputs.
  Designer history fills the viewport. CG Control retains a 16px margin around its history window.
  Both dialogs keep their shared header and footer and use Close for the footer action.
- Historical release data can carry its optional `downloadBaseUrl`. The public page renders release
  notes and pagination. The installer filenames remain part of the release tooling's asset contract.
- Installer CI passes its current version to the generator. A missing matching history entry is a packaging
  error, so recording changes is part of the release boundary rather than an optional follow-up.
- The HTML is uploaded as `release-history-html`, separate from the exact existing GitHub release assets.

## Hosting

The self-contained generated HTML can be uploaded to the company website.
