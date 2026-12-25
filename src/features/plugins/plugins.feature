Feature: Plugin management
  JSON manifests declare text templates. Native integrations ship with the app.

  Scenario: Register commands
    Given I opened Plugins in Settings
    When I install the meetings example
    Then I can insert a task with "/follow-up"
    And "/meeting" remains available after restarting

  Scenario: Reject duplicate IDs
    Given the meetings plugin is installed
    When I import its manifest again
    Then I see a duplicate identifier error

  Scenario: Disable and remove a plugin
    Given I inserted a template into a note
    When I disable the plugin and confirm removal
    Then its commands disappear and the note retains the inserted text
