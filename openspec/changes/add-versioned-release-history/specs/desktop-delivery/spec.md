## ADDED Requirements

### Requirement: Release history SHALL be a versioned website-ready artifact

The repository SHALL keep one structured release-history source and generate a standalone HTML page with a
clickable section for each recorded version. The standalone page SHALL default to Persian in RTL and offer
manual English LTR and Arabic RTL views. It SHALL embed Vazirmatn and separate features and fixes in each language.
Each page SHALL contain at most fifteen numbered releases.
The public page SHALL omit the `next` draft and the per-version download sections.

#### Scenario: Changes are retained before hosting exists

- **WHEN** an accepted change is recorded in the `next` source entry **THEN** it remains available to
  release preparation and the public page shows the numbered releases

#### Scenario: Download sections are hidden

- **WHEN** a release entry has a host base URL or a missing URL **THEN** its public release card shows
  release notes without a downloads heading, file cards or download links

#### Scenario: Release history is paginated

- **WHEN** history has more than fifteen numbered releases **THEN** its first page shows the first fifteen
- **WHEN** Next or Previous is selected **THEN** the page shows the corresponding group of up to fifteen
  releases and updates the localized page counter
- **AND** Previous is disabled on the first page and Next is disabled on the last page
- **WHEN** history has one page **THEN** the page counter shows one page and both navigation buttons are disabled

#### Scenario: Version history opens inside both apps

- **WHEN** the user opens Version history from Designer Home, Designer Help or CG Control Station setup
  **THEN** the app shows the same packaged three-language page in its interface language
- **AND** choosing a different history language applies to the open view, and reopening starts
  in the app's current interface language
- **AND** Designer history fills the viewport and CG Control history uses its near-full-window layout
- **AND** each dialog has a Close footer action that returns to the surface that opened it

#### Scenario: Arabic release history

- **WHEN** the reader selects Arabic **THEN** release text, status labels, page counts and navigation use Arabic
- **AND** the history document reads right to left and the visible section follows the selected language
- **AND** version numbers, build identifiers and technical values keep their recorded text

#### Scenario: Older history source files

- **WHEN** the generator reads a schema version 1 or 2 source **THEN** the page retains its Persian and English views
- **AND** the old flat notes are available in their respective expandable sections

#### Scenario: Reveal the details of a release topic

- **WHEN** a numbered release is opened **THEN** its feature and fix topics show a localized
  title and number of changes, with their individual details collapsed
- **WHEN** a topic is activated by click or keyboard **THEN** its individual changes are shown
  and the other topics retain their disclosure state
- **AND** the topic outline, count and details follow the selected language and direction.

#### Scenario: Installer build requires recorded changes

- **WHEN** the Desktop workflow builds installers for a version absent from the release-history source
  **THEN** it stops before packaging and asks for that version's changes to be recorded
- **WHEN** an internal installer matches the explicit numeric candidate on the `next` draft
  **THEN** packaging accepts its version and the generated history continues to omit the draft

#### Scenario: Customer delivery determines the next product version

- **WHEN** an installer build is requested **THEN** use the recorded customer delivery and any
  newer confirmation from the owner. Ask the owner if delivery is still unknown.
- **WHEN** a delivery is confirmed **THEN** preserve its version number and installers and use
  the delivered source snapshot as the baseline for subsequent release decisions.
- **WHEN** the owner says a release is ready for delivery **THEN** assess the actual changes
  since that baseline and explain the recommended SemVer number before building the customer
  installers. The changes included with the highest compatibility impact determine the number.
- **IF** an included change breaks compatibility **THEN** increment major and reset minor and
  patch to zero.
- **IF** the highest impact is a backward-compatible feature or a new capability in an existing
  feature **THEN** increment minor and reset patch to zero.
- **IF** the release consists of backward-compatible fixes **THEN** increment patch alone.
- **WHEN** work is still internal **THEN** track it by build ID. Use a temporary, unreleased
  internal number above the last delivered version only if the installer format requires one.
- **WHEN** the final number is chosen **THEN** set the shared product version before building
  the customer installers. The last confirmed delivery supplies the baseline.
- **WHEN** preparing the numbered customer version **THEN** reconcile all shipped features,
  improvements and fixes across the internal builds since the last delivered source
- **AND** record each included change once in that version's topics and regenerate the HTML,
  retaining pending items under `next`

#### Scenario: Existing release assets stay exact

- **WHEN** the Desktop workflow generates the release-history page **THEN** it uploads that page as a
  separate workflow artifact and does not add it to the exact five-file GitHub release contract

#### Scenario: Public history displays release information

- **WHEN** the owner confirms that a version has been delivered **THEN** public history marks it
  as published and describes its changes in Persian, English and Arabic
- **WHEN** the release has a public release date **THEN** the release card can show that date
- **AND** customer-specific delivery dates stay in the internal release task record

#### Scenario: An internal build includes its own changes

- **WHEN** the installed version matches the candidate on the draft
- **THEN** both applications open the matching number first with its completed changes and a localized trial label
- **AND** planned checks stay private and the website omits the candidate
- **WHEN** the version already has a numbered entry
- **THEN** the application uses that entry exactly once
- **WHEN** the tracked public history or either packaged history disagrees with the source
- **THEN** installer packaging fails with the file to refresh

#### Scenario: Check a customer build from a clean Linux browser installation

- **WHEN** the verified release is a numbered customer version
- **THEN** both applications display its prepared or published status without a trial label in any language
- **AND** the Linux browser job uses a runner supported by the locked Playwright version even on a browser cache miss
