Feature: Manual Git synchronization
  The desktop plugin exchanges notes.json on the ax-notes branch
  using the local Git installation and credentials.

  Scenario: Refresh the editor
    Given I installed and enabled Git in Settings
    When I enter a repository and click Sync now
    Then pending changes are saved before synchronization
    And the editor displays the synchronized notes

  Scenario: Preserve concurrent edits
    Given two devices synchronized the same page
    When both devices edit the page and sync
    Then the local version is preserved alongside a copy of the conflicting version

  Scenario: Propagate a deletion
    Given both devices have the same page revision
    When I delete it on the first device and sync both devices
    Then neither device displays the page
