## 1. External contract

- [x] 1.0 Ask for the programme-gain contract in the Playout team handoff for 2.18.10.
- [x] 1.1 Obtain the Playout team's authenticated programme-gain read/set contract in 2.18.17.
- [x] 1.2 Record range, ramp, persistence, ownership, A/B and on-air-frame policy in the [handoff record](../../../docs/integration/playout/source-previews-2.18.17-adoption.md).

## 2. Implementation after contract

- [x] 2.1 Add Bridge client, IPC and authorization coverage without addressing Playout-owned layers.
- [x] 2.2 Derive whether each Playlist output is referenced by an on-air frame.
- [x] 2.3 Add the operator control and unavailable reason. On B, an acting operator session is required.
- [x] 2.4 The six focused Playlist-route integration tests confirm `VOLUME 0` through take, swap
      and reconnect, plus refusal of any AMCP write to the original Playout layer.

## 3. Verification

- [x] 3.1 Focused contract/DOM/integration tests and the full gate passed on `c58750ec`.
      Fifty focused Bridge tests passed, including an authenticated WebSocket round trip to the
      simulated Engine and the station-fence, permission and lock censuses.
      Both package typechecks and scoped lint passed. Seven Runtime DOM and parity tests passed.
      Chromium on a fresh build verified the no-frame control, numeric bounds, staging unity,
      a single explicit Apply, pending-to-applied acknowledgement and the backup sign-in refusal.
- [ ] 3.2 Verify gain and duplicate-path behaviour with the real Playout plant.
- [x] 3.3 The carrying [Linux Playwright job](https://github.com/yasermostafaee/cg/actions/runs/42732260602/job/129553014124) on `c58750ec` completed successfully, including its actual `E2E` step. The real plant remains open in 3.2.

## 4. Original Playlist mute

- [x] 4.1 Confirm the read-only 21.32 OpenAPI for Playout `2.20.0-beta.4-build.18` advertises
      the optional nullable `muted` field in `ProgrammeGainRequest`.
- [x] 4.2 Carry mute state and edits over the authorized programme-gain path, preserving gain
      and compatibility with Playout versions that expose numeric gain only.
- [x] 4.3 Expose the independent mute control while a multi-plate layout is on air and localize its
      state and feedback in English, Persian and Arabic. Keep numeric gain available independently.
- [ ] 4.4 Verify that changing presets and Focus leaves mute unchanged, old responses still support
      numeric gain, and mute and unmute retain the configured gain.
- [ ] 4.5 Verify the authorized response and actual programme audio on the target station with a
      visible Playlist frame, a preset without that frame, and Focus on a different frame. Confirm
      other sources remain audible and the configured Playlist level returns when unmuted.
- [x] 4.6 Release a mute set by CG Control only after the final on-air multi-plate layout on that
      channel stops or clears. The authenticated loopback tests exercised Stop, Clear, Stop All
      and Clear All without a further UI read. Service tests covered a remaining layout,
      an in-flight mute and a pre-existing Playout mute.

## 5. Per-row automatic mute and Clear at unity

- [x] 5.1 Store per-preset and per-focused-frame requests on the authoritative row with default off.
- [x] 5.2 Reconcile only confirmed on-air targets through the existing authorized playlist gain path.
- [x] 5.3 Preserve independently requested manual and external mutes, and retain the CG-owned revision
      through confirmed gain changes and pending-to-applied acknowledgements.
- [x] 5.4 Authenticated Bridge loopback covered configured Take, Focus, policy edits on air,
      manual coexistence, and Stop/Clear and bulk verbs at the configured gain. The service suite
      also covered a pending write confirmed later and a Clear that settles later.
- [ ] 5.5 Verify gain at unity and both automatic and manual restoration with native Playout audio.
- [x] 5.6 Windows Edge covered row policy controls, gain bounds, preserved controls after a
      rejected edit, and table alignment with long mixed-direction names in all interface languages.

## 6. Playlist row and mute recovery

- [x] 6.1 Place the Playlist alongside the frame controls. Show the configured level as a percentage
      while muted and make the slider editable again when the output is audible.
- [x] 6.2 Preserve confirmed automatic actions through unsettled status. Persist acknowledged mute
      ownership without credentials and recheck the current owner and revision before release.
- [x] 6.3 Seventy-two focused Bridge tests passed across the service, HTTP client, authenticated
      loopback and route scope, with Bridge typecheck and scoped lint. Cases include a stale
      revision after Clear, 0 dB restore, process restart, lost apply and release replies, manual
      unmute while unsettled, and preservation of pre-existing or superseding Playout mute.
- [ ] 6.4 Confirm the latest slider layout and the restored native programme audio on the target
      station. Automated loopback checks the authorized contract and simulated output state.

## 7. Playlist On, Off and row-scoped Solo

- [x] 7.1 Route Playlist On, Off and both Solo targets through the owning row's Bridge mixer.
      Confirm mute legs before the raise and preserve the locked Playlist copy.
- [x] 7.2 Authenticated loopback confirmed both Solo directions, unity On, gain-preserving Off and
      final Clear. It also covered an active automatic policy, a refused sibling, a refused
      Playout or frame raise after sibling mutes, a locked visible Playlist copy, an external gate
      revision change at unity and Clear interrupting an in-flight Solo.
- [ ] 7.3 Confirm both Solo directions on the target station's native programme audio.
- [x] 7.4 The [Linux Playwright job](https://github.com/yasermostafaee/cg/actions/runs/46455986117/job/141979122638) for `59926b92` passed the mixer-row, refused-gain and off-screen Playlist restore scenarios. Native programme audio has its separate station checks above.

## 8. Playlist Off and frame Solo refused on the station

- [x] Carry the revision-matched configured gain in native mute requests from both mixer entry points, automatic preset or Focus changes and the final owned restore.
- [x] Exercise HTTP refusal of a missing gain, preserved non-unity gain, unity mute and restoration, and confirmation of original mute before enabling a soloed frame. The strict HTTP fixture rejected the previous Bridge at −6 dB and passed with the correction; 34 focused Bridge tests passed.
- [x] Verify refusal and Refresh in the live plate dialog at normal and narrow widths, including RTL. Chromium and Edge exercised refusal and Refresh at 1100, 500 and 380 pixels. The full [Linux Playwright job](https://github.com/yasermostafaee/cg/actions/runs/46504228437/job/142150178436) passed on `26527d92`.
- [ ] Confirm OFF, audible frame SOLO, and Stop/Clear restoration on the target Playout output with an authorized operator.
