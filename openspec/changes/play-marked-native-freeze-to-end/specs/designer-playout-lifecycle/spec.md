## ADDED Requirements

### Requirement: Marked Freeze spans respect elapsed time on native artwork

For a native title with explicit Hold start and Outro start and Freeze behaviour, Manual and timed Auto-out SHALL advance across the initial Middle in real time. An authored non-empty Outro SHALL run to the active end before clearing a visible still background, including when its last animated overlay has been removed. This SHALL NOT add a delay to Static mode or an empty Outro.

#### Scenario: An author removes the last animated placement

- **GIVEN** a 25 fps rectangle with Hold start at 19, Outro start at 41, end 50 and a 3000 ms timed Freeze from Outro start
- **WHEN** Rehearse runs
- **THEN** it traverses 19 to 41 in 880 ms before the three-second wait
- **AND** the rectangle stays visible during the 360 ms exit and clears at the end

#### Scenario: An old title uses a trimmed placement

- **GIVEN** a nested title with a layer span from 19 to 47 over a static bar
- **WHEN** Rehearse reaches the first Hold marker
- **THEN** the cursor advances to 41 without skipping the Middle
- **AND** the background outlives the title through the remaining Outro

#### Scenario: An Auto-out title has only the Outro marker

- **WHEN** a timed Freeze with explicit Hold settings, still artwork and an Outro start plays without a separate Hold marker
- **THEN** it SHALL also retain the authored exit duration before clearing

#### Scenario: An older still only specifies a hold duration

- **WHEN** a D-020 still has no Hold start, explicit Hold behaviour or Hold source
- **THEN** the original hold timer runs from Play and the still cuts at expiry
