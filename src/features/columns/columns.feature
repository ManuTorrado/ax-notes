Feature: Column layouts
  Each row supports one to four columns, including empty columns.

  Scenario: Rotate an empty column
    Given the second column of a row is empty
    When I select it and choose Rotate left
    Then it becomes the first column
    And the adjacent column retains its blocks

  Scenario: Detach a column
    Given I selected a column in a multi-column row
    When I choose Detach
    Then a new row below contains the selected blocks
    And an empty column becomes a blank text block

  Scenario: Delete an empty column
    Given a row contains two columns
    When I delete the empty column
    Then the remaining column spans the row after reopening the page
