Feature: Pages and subpages
  The sidebar derives its tree from page links. Desktop builds use SQLite.
  The web editor uses browser storage.

  Scenario: Migrate existing notes
    Given SQLite is empty and ax-v1 contains notes
    When I open the desktop app for the first time
    Then it imports the notes and preserves the original copy
    And subsequent launches read changes from SQLite

  Scenario: Create a subpage
    Given I am editing Course
    When I type "/Page", press Enter and name the subpage Unit
    Then Course contains a link to Unit
    And I can collapse and expand Course in the sidebar

  Scenario: Customize a page emoji
    Given I opened a subpage
    When I choose an emoji above the title
    Then the tree and the link on the parent page show the emoji
    And I can change or remove it

  Scenario: Delete a parent page
    Given a page contains a subpage
    When I right-click the parent page and choose Delete
    Then the subpage remains at the root of the tree

  Scenario: Delete the last page
    Given only one page remains
    When I delete it
    Then a blank untitled page is created
