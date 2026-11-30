## Ownership boundary

`playlistOf` identifies a source as the output of a Playout programme channel. Its Live Source copy
is a second route on a CG-owned layer and remains at zero under contract v1.3. Programme gain belongs
to the original Playout path, so the control requires a Playout endpoint; it is not implemented as
`MIXER ... VOLUME` against the Playout-owned playlist layer.

The [2.18.17 handoff](../../../docs/integration/playout/source-previews-2.18.17-adoption.md)
defines GET and PUT `/api/v1/channels/{code}/programme-gain` on the Engine that owns the output.
Use the acting operator's bearer and the current D4 code. Send the expected revision, a gain
from −60 to +12 dB and an optional ramp from 0 to 5000 ms. A 202 means the setting was saved
and native confirmation is pending. Re-read after a conflict or uncertain reply.

The original Playout path is adjustable while its CG frame copy is muted. Peer replication is
asynchronous. CG reads the new owning Engine after failover and needs an operator session
authorized on that Engine before writing. Disable the control when the owner, capability or
session cannot be verified.

The Bridge reads the active owner's state with the acting console session. An edit ticket binds
the revision to that socket, logical channel, owner mapping and bearer. A new owner or expired
ticket requires a fresh read. Both IPC channels are optional for older Bridge versions.

The active Live Source ledger reports whether a visible frame currently uses the Playlist output.
It compares the recorded route to the current catalogue and reports unknown when an adopted or
old-epoch record cannot confirm that match. The dedicated Playlist row lives alongside the frame
gain controls in **Live plate audio**. The slider preserves the configured gain while muted and
becomes editable when audio resumes. **0 dB** sets unity gain. A saved change awaiting native
acknowledgement is shown as pending and read again.

The current console session is issued by Engine A. While B is the active owner the control displays
the need for a B-authorized operator session. The backup's station service session remains scoped to
its existing duties.

## Playlist mute

The read-only OpenAPI from Playout `2.20.0-beta.4-build.18` on 21.32 advertises an optional nullable
`muted` boolean in `ProgrammeGainRequest`, on the existing programme-gain contract. An authenticated
read and an authorized write on the target station still need to verify the returned state and
confirm that the native output applies it independently of the video layout. A boolean state from the
owner distinguishes mute support from an absent or null state. An owner that reports gain only
retains numeric gain control.

The mute action explicitly changes only the native Playlist audio state through the authorized owner.
Keep the configured gain when submitting the edit, use the existing revision and owner guards, and
show a pending state until Playout confirms the change. After an owner change or uncertain reply,
read that owner's state again before enabling another write. The manual mute is independent of the
automatic preset and Focus policies, frame copies and local monitor audio. Offer the on-air mute action while
the selected channel has an on-air multi-plate layout. Keep the original numeric Playlist gain
available independently, including when the plate list is empty.

Track whether CG Control muted a previously audible output for the multi-plate layouts on that
channel. Once the final on-air multi-plate layout is confirmed stopped or cleared, release only the
mute owned by that session. Individual and bulk Stop and Clear share this condition. Stopping one
layout while another remains on air preserves the mute. Use normal owner and revision checks for the
restoration, preserving a pre-existing Playout mute. Preset switching and Focus keep the multi-plate
session active even when they hide the Playlist frame.

## Automatic playlist mute by preset or Focus

Live plate audio can store the automatic mute requests for each named preset and each base frame's
Focus on the loaded row. The Bridge validates a single toggle against the row's template and the
acting operator's channel scope, publishes the amended row, and retains the policy alongside its
other settings. Missing entries are off. With a base frame in Focus, its setting applies in place of
the preset setting. Preview and unconfirmed changes leave the programme output alone.

The Bridge evaluates the confirmed Take or look change and uses the same serialized Playout owner,
authorization, target and revision checks as manual mute. The original output is kept muted while
any confirmed automatic request or the independent manual mute is active. Leaving the last
automatic target releases a mute acquired by CG Control when no manual request remains. A confirmed
Stop or Clear releases both requests when the final layout is off air.

When a mute applies together with a gain edit, keep the successful mute revision and carry it
forward through subsequent authorized gain edits. A pending revision may gain a core generation
when Playout confirms it. A conflicting known generation, target or revision preserves Playout's
current state. When the final layout's Stop or Clear is confirmed before the Runtime's off-air state
settles, retry the owned release on that state change without a console read.

A confirmed look change can reach Bridge while the programme status or channel catalogue is still
settling. Keep the acting session in memory for that request, then reconcile through the per-channel
queue when the status settles. Recheck the current look policy, channel owner and acting session
before writing. If the status is unsettled, an explicit manual unmute waits until Bridge can
determine which requests remain active.

Save acknowledged ownership beside the retained Bridge stack. Record the Engine and programme
target, the acknowledged revision and Core generation if supplied, and whether a manual mute
remains active. Keep bearer credentials in memory. A fresh authorized operator session can recover
this receipt after Bridge restart. The same target and exact owned revision must still be confirmed
when releasing it. An older read keeps the receipt pending and a newer verified revision supersedes
it. Failed releases retry from a fresh read with a short bounded delay. An already applied release
settles on readback without a repeat write.

When the initial mute write loses its response before Bridge can record its acknowledgement, a
later matching muted value cannot prove who changed it. Keep that output under Playout ownership.
An authorized operator can explicitly unmute it after the layout ends.

## Shared mixer Solo

Use one row-scoped request for On, Off and Solo on the Playlist and for frame Solo on a linked
station. Resolve the current row, channel and plate set on Bridge. Serialize against concurrent
fader and look changes and verify the same on-air row, authenticated owner and output identity
through the action. Clear and Stop can still interrupt the mixer.

On sets original Playlist gain to 0 dB and unmutes in the same revision-checked request. Off mutes
at the configured level. Playlist Solo silences the selected row's plates before enabling the
original at unity. Frame Solo confirms the original Playlist is muted via the owning Engine and
confirms the other plates on the same row at zero before enabling its target. Hidden sibling
intents are also set to zero. The duplicated Playlist frame remains locked at zero.

Preflight an active automatic mute before changing sibling levels. A refused or unconfirmed mute
leg prevents the raise. Report which stage could not be verified, and retain confirmed changes
in the mixer instead of making a speculative raise or claiming full success. Standalone frames
retain frame-only Solo where there is no Playout-owned original to control.

Re-read the original after silencing siblings, even when it was already on at unity. A changed
Playout revision cancels Playlist Solo and reports the completed sibling phase. Frame Solo also
checks that the original is still silent immediately before raising the frame.
