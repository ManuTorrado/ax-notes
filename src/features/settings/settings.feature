Feature: Application settings
  Settings combines general preferences and plugin management.

  Scenario: Change sidebar visibility
    Given I opened Settings from the toolbar
    When I visit Plugins, return to General and clear Show sidebar
    Then the sidebar stays hidden for the session

  Scenario: Close settings
    Given the dialog is open and synchronization is idle
    When I press Escape
    Then the dialog closes and focus returns to the Settings button

  Scenario: Switch languages without translating notes
    Given English is the default interface language
    When I select Spanish in Settings
    Then the interface updates immediately and my notes remain unchanged
    And Spanish is still selected after restarting
    And both English and Spanish slash commands work
