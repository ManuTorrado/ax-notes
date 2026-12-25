Feature: Themes
  Scenario: Personalize the editor
    Given Light is selected by default
    When I select Dark in Settings under Themes
    Then the editor and dialogs immediately use dark colors

  Scenario: Manage local themes
    When I install a valid JSON theme
    Then it remains selected after reloading
    And installing a duplicate or invalid file preserves the selection
    When I uninstall the selected theme
    Then Light becomes active
