# Design: Change the Search Button Color to Yellow

## Technical Approach
`src/web/style.css` already models its palette as CSS custom properties in
`:root` (`--bg`, `--panel`, `--accent`, `--error`, …). The `.search button`
rule currently sets `background: var(--accent)` (`#38bdf8`, sky blue) with a
dark label `color: #082f49`. This change adds one more token for the button
background and repoints the rule at it — a single-file, CSS-only edit with no
markup, component, store, UI-logic, or domain change.

## Architecture Decisions

### Decision: Introduce a `--button-bg` token instead of hardcoding the color
Keeping the yellow as a `:root` custom property (e.g. `--button-bg`) matches
how the rest of the palette is expressed, keeps the value in one obvious place
to tune later, and avoids a magic literal buried in a rule or (worse) an inline
`style={{ … }}` on the JSX. The existing `--accent` token is left untouched
because it also drives the input focus ring (`.search input:focus-visible`) and
the today forecast card's emphasis — only the button's background moves to the
new token.

### Decision: Use a yellow that meets WCAG 2.1 AA with a dark label
The button pairs a dark label with its background. A saturated yellow such as
`#facc15` gives a contrast ratio well above the 4.5:1 AA threshold for normal
text against the existing dark label color (`#082f49`), so the label stays
legible without switching to white text (white on yellow would fail AA). The
implementer keeps the dark label and only adjusts it if a different yellow is
chosen that would drop below 4.5:1. This preserves the requirement's contrast
guarantee rather than trading readability for the color change.

### Decision: Preserve hover and keyboard-focus affordances
The current button uses `filter: brightness(1.05)` on `:hover` and relies on
the default focus ring. On a lighter yellow, a subtle brightness bump can read
as weaker and the default focus ring can be less visible than on the darker
blue. The implementer keeps a perceptible hover (tuning the brightness factor
if needed) and adds a `.search button:focus-visible` outline mirroring the
input's focus style if the default ring is not clearly visible — so the color
change never degrades hover feedback or keyboard accessibility.

## File Changes (implement stage — not this stage)
- `src/web/style.css` — add a `--button-bg` yellow token to `:root`; set
  `.search button { background: var(--button-bg); }` (keeping the dark label
  `color`); keep `.search button:hover` distinct and add a
  `.search button:focus-visible` outline if needed.
- No other files change. The CLI, React components, store, UI logic, domain
  module, and all test suites are untouched (there are no automated tests over
  CSS).
