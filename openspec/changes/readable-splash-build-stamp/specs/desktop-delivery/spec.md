## ADDED Requirements

### Requirement: Startup build identity is self-explanatory

The CG Designer and CG Control startup splashes SHALL show the release version and build date with explicit operator-facing labels while preserving the source revision inside the structured diagnostic build identity only.

#### Scenario: Installed release build

- **WHEN** an installed release starts
- **THEN** its splash names Version and Build date and does not expose a Revision segment

#### Scenario: Development build

- **WHEN** no release version is available
- **THEN** the splash omits or truthfully labels the unavailable value and does not invent a release identity

### Requirement: Build identifiers use a unique Git prefix

Build metadata and the desktop installers SHALL share a unique Git prefix with at least eight
characters when Git provides a source revision. CG Control's settings rail SHALL display the
identifier in left-to-right order in every interface language. Station setup and Setup SHALL omit
the identifier when a source revision is unavailable.

#### Scenario: Git's default prefix is seven characters

- **WHEN** the products are built from a Git checkout with a default abbreviation of seven characters
- **THEN** the CG Control settings rail, CG Designer build metadata and all three Setup packages carry the same Git prefix of at least eight characters
- **AND** the CG Control settings rail displays it in left-to-right order in English, Persian and Arabic
