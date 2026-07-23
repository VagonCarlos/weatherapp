# Proposal: Change the Search Button Color to Yellow

## Intent
The weather search page renders a submit ("Search") button whose current
background is the sky-blue accent (`var(--accent)`, `#38bdf8`) defined in
`src/web/style.css`. This change restyles that button to a **yellow**
background while keeping its label legible (a dark label color that meets
WCAG 2.1 AA contrast on yellow), and keeping the button's shape, size,
hover, and focus affordances — plus the whole search flow — unchanged. It is
a purely presentational, CSS-only change: the yellow is introduced as a
shared CSS custom property in `:root` (matching the file's existing token
approach), not as a hardcoded literal on the rule or an inline style.

## Scope
In scope:
- Add a yellow color token (e.g. `--button-bg`) to `:root` in
  `src/web/style.css`, with a value that meets WCAG 2.1 AA (≥ 4.5:1) against
  the button's dark label color.
- Update the `.search button` rule to use the yellow token for its
  `background`, keeping a dark `color` for AA-compliant label contrast.
- Keep the button's `:hover` distinguishable and its keyboard focus
  indicator visible against the new yellow background.

Out of scope:
- Any React/TSX, store, UI-logic, or domain (`src/weather.ts`) change — this
  touches styling only; markup and behavior stay as they are.
- Recoloring other controls (the input, forecast cards, links) or a broader
  theme/palette redesign; only the search submit button changes.
- Dark/light theme toggles, new design tokens beyond the single button color,
  or accessibility work beyond preserving the existing label contrast and
  focus visibility.
- The CLI and the `typecheck` / `lint` / `test` / `build` gates, which keep
  working unchanged (there are no automated tests over CSS).

## Approach
Introduce the yellow as a `:root` custom property so the value lives with the
other palette tokens (`--bg`, `--panel`, `--accent`, …) and is trivial to
tune, then point `.search button`'s `background` at it. The existing dark
label color (`#082f49`) already contrasts strongly with yellow, so the button
stays readable at WCAG 2.1 AA; the change keeps that dark text (adjusting only
if the chosen yellow ever drops below the 4.5:1 threshold). Hover keeps the
existing `filter: brightness(...)` affordance, and the button remains
keyboard-focusable with a visible focus ring against yellow. No markup,
component, or logic changes are needed, so the page's layout, submit behavior,
and results region are untouched, and no secret or dependency is introduced.
