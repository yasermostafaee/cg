## ADDED Requirements

### Requirement: Playlist programme gain SHALL not unmute the duplicated frame route

An authorized operator SHALL be able to read and set the Playlist programme output's gain through a
Playout-owned contract, at minimum while no on-air Live Source frame references that output. Every
`playlistOf` route copy on a CG-owned plate SHALL remain at zero. When the contract is unavailable,
the control SHALL be unavailable with a reason and SHALL send nothing to a Playout-owned layer.

#### Scenario: Playlist output is not used by an on-air frame

- **WHEN** the Playout gain contract is available and no on-air frame references the output **THEN**
  the authorized operator can read and set programme gain

#### Scenario: Playlist picture is used in a Live Source frame

- **WHEN** an on-air frame references the Playlist output **THEN** its route-copy volume remains zero
  and any permitted adjustment targets only the original programme path

#### Scenario: Playout does not expose gain control

- **WHEN** the read/set contract is absent or unhealthy **THEN** CG Control states that the control is
  unavailable and CG Bridge sends no speculative AMCP command

### Requirement: Playlist programme mute SHALL follow the multi-plate on-air session

CG Control SHALL offer a dedicated mute and unmute control for the original Playlist programme
audio when the authorized owning Playout Engine reports mute support and a multi-plate layout is on
air on the selected channel. It SHALL operate independently of the current preset, Focus selection,
and visibility of the Playlist frame. The operator SHALL be able to read the mute state and
distinguish changes awaiting Playout confirmation from confirmed changes. Numeric programme gain
SHALL remain available independently of multi-plate playback.

#### Scenario: Mute with the Playlist frame absent

- **WHEN** the operator mutes Playlist programme audio with the Playlist frame visible or absent
  **THEN** the original Playlist audio is silenced and its configured gain is preserved
- **AND** frame pictures, the mute state of the duplicated Playlist route, and the audio of other
  programme sources remain unchanged

#### Scenario: Change the active look and unmute

- **WHEN** the operator selects a different preset, enters Focus, or leaves Focus **THEN** the
  Playlist programme mute state remains in effect
- **WHEN** the operator unmutes the Playlist output **THEN** it resumes at its configured gain

#### Scenario: Stop or clear the last multi-plate layout

- **WHEN** the final on-air multi-plate layout for the channel stops or clears after CG Control
  muted its previously audible Playlist output **THEN** the original Playlist audio resumes at its
  configured gain
- **AND** this applies to individual Stop and Clear and to Stop All and Clear All, once the final
  layout is confirmed off air
- **WHEN** another multi-plate layout remains on air for the channel **THEN** the mute stays active
- **WHEN** the Playlist output was already muted outside CG Control **THEN** stopping or clearing
  the final layout leaves that mute in effect

#### Scenario: Older Playout Engine supports numeric gain only

- **WHEN** the owner reports numeric gain without a supported mute state **THEN** numeric gain
  remains available and CG Control shows that mute is unavailable
- **AND** CG Bridge sends no mute request or substitute gain write for that action
