Feature: Markdown formatting
  Block shortcuts apply as I type. Inline formatting appears when I leave the block.

  Scenario Outline: Convert a prefix followed by a space
    Given an empty text block
    When I type "<prefix>" followed by a space and "Example"
    Then the editor displays "Example" as a <format>

    Examples:
      | prefix | format        |
      | #      | level 1 title |
      | ##     | level 2 title |
      | ###### | level 6 title |
      | >      | quote         |
      | -      | bulleted item |
      | 1.     | numbered item |
      | - [x]  | checked task  |

  Scenario: Preserve source text
    When I type "**hello** and *world*" and leave the block
    Then the first word appears bold and the last word appears italic
    And the delimiters reappear when I edit the block

  Scenario: Write literal code
    When I start a block with three backticks and press Enter
    Then typing "# literal" preserves the hash sign
