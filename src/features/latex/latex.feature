Feature: KaTeX equations
  Notes store LaTeX source and support multiple expressions in one paragraph.

  Scenario: Write two inline expressions
    When I type "Area $$A$$ and radius $$r$$"
    Then two equations appear within the paragraph

  Scenario: Keep literal delimiters
    When I type an expression inside inline code or omit the closing delimiter
    Then the expression remains plain text

  Scenario: Create a standalone equation
    Given an empty text block
    When I type "$$" and press Enter
    Then the standalone equation editor opens
