Feature: Block editing
  Pages contain rows of movable blocks that retain their type and content.

  Scenario: Move a block across columns
    Given the first column of a two-column row contains an equation
    When I drag the equation into the second column and reopen the page
    Then the second column displays the equation

  Scenario: Move a selection
    Given I selected two blocks by dragging from empty space
    When I drag either block by its handle
    Then both blocks move together in their original order
    And pressing Escape clears the selection

  Scenario: Navigate between lines and blocks
    Given the cursor is on the second line of a block
    When I press ArrowUp
    Then the cursor moves to the first line of the same block
    And pressing ArrowUp again moves it to the previous block

  Scenario: Undo selected block deletion
    Given I have selected multiple blocks
    When I press Delete
    Then the selected blocks disappear
    When I press Control+Z
    Then the blocks return to their original positions
