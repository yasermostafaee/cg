## ADDED Requirements

### Requirement: Rehearse plays the authored exit before settling

Designer SHALL keep Rehearse on the actual exit span until Runtime clears the picture. Stop before a Loop middle Hold SHALL play the unchecked native elements’ Out-to-end span once.

#### Scenario: An exit changes visibility without keyframes

- **WHEN** Stop starts an Outro with an element that ends partway through the span
- **THEN** the cursor advances through the span while the element is visible
- **AND** the cleared picture settles at the active end

#### Scenario: Stop during the entrance of a mixed loop

- **WHEN** Stop precedes Hold and an unchecked element has an opacity ramp after Out
- **THEN** the element fades over the authored interval, even if no element loops

#### Scenario: Stop after the independent tail completes

- **WHEN** a loop has already played an unchecked element to its end
- **THEN** Stop never rewinds or repeats its exit
