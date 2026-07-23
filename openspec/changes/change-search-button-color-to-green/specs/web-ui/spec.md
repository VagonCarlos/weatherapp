# Delta for Web UI

## MODIFIED Requirements

### Requirement: Search Button Color
The search form's submit ("Search") button SHALL be rendered with a **green**
background, defined through the shared stylesheet (`src/web/style.css`) — via the
`:root` color token `--button-bg` consumed by the `.search button` rule — rather
than as an inline style on the element. The button's label text color SHALL
maintain a contrast ratio against the green background that meets WCAG 2.1 AA for
normal text (≥ 4.5:1). The button's shape, size, hover affordance, and keyboard
focus visibility SHALL otherwise be preserved, and no other control changes
color.

#### Scenario: Search button renders green
- GIVEN the weather search page is served
- WHEN the page loads
- THEN the "Search" submit button has a green background
- AND the green value comes from the `--button-bg` stylesheet token, not an
  inline style

#### Scenario: Button label stays legible on green
- GIVEN the green search button
- WHEN its label is rendered
- THEN the label text color contrasts with the green background at WCAG 2.1 AA
  for normal text (≥ 4.5:1)

#### Scenario: Hover and focus affordances are preserved
- GIVEN the green search button
- WHEN the user hovers it with a pointer or focuses it with the keyboard
- THEN the hover state remains visibly distinct from the resting state
- AND a visible focus indicator is shown on keyboard focus

#### Scenario: Only the button color changes
- GIVEN the existing search form layout and behavior
- WHEN the button's color is changed to green
- THEN the city input, form layout, and results region are unchanged
- AND submitting a city still performs a search without reloading the page
- AND no other control (input, forecast cards, links) changes color
