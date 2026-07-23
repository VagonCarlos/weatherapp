# Design: Change the Search Button Color to Green

## Technical Approach
`src/web/style.css` models its palette as CSS custom properties in `:root`
(`--bg`, `--panel`, `--accent`, `--button-bg`, `--error`, …). A prior change
already moved the search button's background onto a dedicated `--button-bg`
token, currently set to `#facc15` (yellow), and the `.search button` rule pairs
it with a dark label `color: #082f49`. This change is therefore a single-token
value edit — repoint `--button-bg` to green — with no markup, component, store,
UI-logic, or domain change, and no rename of the token or the rule.

## Relationship to the prior "yellow" change
This supersedes the button color introduced by
`chenge-search-button-color-to-yellow`. That change established the named
"Search Button Color" requirement (yellow) in the `web-ui` capability; the
delta here **modifies** that same requirement to specify green. Because the
button already reads its color from `--button-bg`, no structural rework is
needed — only the token's value moves from yellow to green.

## Architecture Decisions

### Decision: Reuse the existing `--button-bg` token instead of a new token or literal
The button already consumes `--button-bg`, so the green value lives in the same
obvious place as the rest of the palette and stays trivial to tune. Adding a new
color-specific token (e.g. `--button-green`) or hardcoding the green on the rule
(or, worse, inline on the JSX) would fragment the palette and break the
established pattern. The `--accent` token is left untouched because it also
drives the input focus ring (`.search input:focus-visible`), the button focus
ring (`.search button:focus-visible`), and the today forecast card's emphasis —
only the button background changes.

### Decision: Use a green that meets WCAG 2.1 AA, keeping the dark label
The button pairs its background with a dark label (`#082f49`). A bright green
such as `#22c55e` contrasts with that dark label at roughly 6.1:1 — comfortably
above the 4.5:1 AA threshold for normal text — so the label stays legible with
**no markup change**, mirroring how the yellow variant kept the same dark label.
If a deeper, more saturated green is preferred instead (e.g. `#15803d`), the dark
label would fall below AA, so in that case the implementer switches the label to
white (`#ffffff`), which meets AA (~5.0:1) against `#15803d`. The default path is
the bright green with the existing dark label, because it is the smallest change
that preserves the contrast guarantee. Note: white text on a *mid* green like
`#16a34a` fails AA (~3.3:1), so that pairing is explicitly avoided.

### Decision: Preserve hover and keyboard-focus affordances
The button uses `filter: brightness(0.95)` on `:hover` and a
`.search button:focus-visible` outline (`2px solid var(--accent)`, sky blue).
Both continue to work on green: the brightness dip still reads as a visible
darkening, and a sky-blue focus ring remains clearly distinct against green. The
implementer keeps both and only tunes the brightness factor or the outline if a
state ever stops being perceptible — so the color change never degrades hover
feedback or keyboard accessibility.

## File Changes (implement stage — not this stage)
- `src/web/style.css` — change the `:root` token `--button-bg` from `#facc15`
  (yellow) to a green (recommended `#22c55e`); keep `.search button { background:
  var(--button-bg); }` and the dark label `color: #082f49` (or switch the label
  to white only if a darker green is chosen); keep `.search button:hover` and
  `.search button:focus-visible` as they are, tuning only if needed.
- No other files change. The CLI, React components, store, UI logic, domain
  module, and all test suites are untouched (there are no automated tests over
  CSS).
