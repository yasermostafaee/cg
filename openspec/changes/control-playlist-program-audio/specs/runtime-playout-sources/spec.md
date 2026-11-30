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

#### Scenario: Adjust the Playlist row in Live plate audio

- **WHEN** the operator opens Live plate audio **THEN** the Playlist row SHALL provide the original
  output's level slider and On, Off and Solo beside the frame volume controls
- **WHEN** the Playlist is muted **THEN** its configured level SHALL remain visible and the gain
  slider SHALL stay disabled until the original output is audible
- **WHEN** the operator sets the slider or selects unity gain **THEN** the control SHALL identify
  100% as unity, support the Playout boost range and keep mute separate from the configured gain

#### Scenario: Mute with the Playlist frame absent

- **WHEN** the operator mutes Playlist programme audio with the Playlist frame visible or absent
  **THEN** the original Playlist audio is silenced and its configured gain is preserved
- **AND** frame pictures, the mute state of the duplicated Playlist route, and the audio of other
  programme sources remain unchanged

#### Scenario: Change the active look while manually muted

- **WHEN** the operator selects a different preset, enters Focus, or leaves Focus **THEN** the
  Playlist programme mute state remains in effect
- **WHEN** the operator unmutes the Playlist output **THEN** it resumes at its configured gain
  unless the active automatic policy also requests mute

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

### Requirement: Playlist automatic mute SHALL follow the confirmed preset or Focus

An operator authorized for the channel SHALL be able to save an independent automatic Playlist mute
for each named preset and each focusable base frame of the row. The Bridge SHALL store it with the
row and publish changes to operators authorized for the same channel. Disabled or absent settings
SHALL request no automatic mute. The focused frame's setting SHALL apply while that frame is in Focus.

#### Scenario: Apply a configured preset or focused base frame

- **WHEN** a configured target enters programme after a confirmed Take or look switch **THEN** the
  Bridge SHALL request mute from the verified owning Playout using the acting operator's authorization
- **WHEN** the operator rehearses the target in Preview or the programme switch is refused **THEN**
  the original Playlist mute SHALL remain unchanged
- **WHEN** the layout enters a target that does not request mute **THEN** its CG-owned automatic
  mute SHALL release once no other confirmed request or manual request requires it
- **WHEN** the confirmed layout change arrives while the programme status is unsettled **THEN**
  Bridge SHALL re-evaluate the saved request when it can confirm the current status and owner
- **WHEN** the operator asks to unmute while the programme policy is unsettled **THEN** Bridge
  SHALL defer the request and expose the current known mute state

#### Scenario: Clear after setting gain to unity and muting

- **WHEN** the operator sets gain to 0 dB and mutes the original Playlist during the multi-plate
  layout **AND** Clear is confirmed for the final layout **THEN** a mute acquired by CG Control
  SHALL release at 0 dB without a further read from the console
- **AND** subsequent authorized gain edits SHALL preserve ownership of that mute while it is active
- **AND** a pre-existing or superseding Playout-owned mute SHALL remain in effect

#### Scenario: Restore a verifiable mute after a delayed reply or restart

- **WHEN** a release is uncertain or the owner reports a revision older than the acknowledged
  mute **THEN** Bridge SHALL keep the mute receipt and check the revision again before writing
- **WHEN** the read confirms the release already applied **THEN** Bridge SHALL settle without
  repeating that write
- **WHEN** Bridge restarts with a saved mute receipt **THEN** only a fresh authorized session and
  matching Engine, target and revision shall allow Bridge to release it
- **WHEN** the original mute write lost its acknowledgement **THEN** Bridge SHALL leave automatic
  release to a future explicitly verified action and SHALL preserve the output's reported state

### Requirement: Playlist and frame Solo SHALL use the confirmed owning row

For a confirmed multi-plate row the Bridge SHALL perform the combined Solo action as a single
request. The original Playlist audio SHALL only use the authorized programme gain endpoint and
the duplicated frame route SHALL remain silent. A failure or unconfirmed muting step SHALL prevent
raising the target and SHALL disclose that some earlier legs may have changed.

#### Scenario: Solo the Playlist or a frame

- **WHEN** the operator solos the original Playlist **THEN** Bridge SHALL mute every frame of that
  row before enabling the original at unity
- **WHEN** the operator solos a frame in that row **THEN** Bridge SHALL confirm original Playlist
  mute and silence the other frame inputs before raising that frame
- **AND** it SHALL leave unrelated rows and channels unchanged
- **WHEN** the Playlist is governed by an active automatic mute **THEN** Playlist On and Solo
  SHALL be refused before modifying sibling levels

#### Scenario: Set the original Playlist On or Off without changing frames

- **WHEN** the operator selects On **THEN** Bridge SHALL set 0 dB and unmute the original Playlist
- **WHEN** the operator selects Off **THEN** Bridge SHALL mute the original and retain its
  configured gain
- **WHEN** the final row stops or clears **THEN** an owned mute SHALL be released under the same
  verified restoration rules as the manual Playlist mute

#### Scenario: An Engine validates numeric gain on a mute change

- **WHEN** a console mutes the original Playlist in either mixer, solos another frame, or an automatic policy mutes the output **THEN** the Bridge SHALL send the exact configured gain from the revision it is changing together with the mute flag.
- **WHEN** the final layout releases a CG-owned mute **THEN** it SHALL send the configured level from the matching current revision and request unmute.
- **WHEN** a mixer operation is refused **THEN** its localized feedback SHALL keep the adjacent frame controls visible and operable, including in a narrow dialog.
