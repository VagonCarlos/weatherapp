# Proposal: Change the Search Button Color to Green

## Intent
The weather search page renders a submit ("Search") button whose background is
currently **yellow** — the `--button-bg` token in `src/web/style.css` is set to
`#facc15`, consumed by the `.search button` rule with a dark label
(`color: #082f49`). This change restyles that button to a **green** background
while keeping its label legible (a label color that meets WCAG 2.1 AA contrast
on green), and keeping the button's shape, size, hover, and focus affordances —
plus the whole search flow — unchanged. It is a purely presentational, CSS-only
change: the green reuses the existing `--button-bg` custom property in `:root`
(matching the file's token approach), not a hardcoded literal on the rule or an
inline style.

## Scope
In scope:
- Repoint the existing `--button-bg` token in `:root` (`src/web/style.css`) from
  the yellow `#facc15` to a **green** value that meets WCAG 2.1 AA (≥ 4.5:1)
  against the button's label color. The recommended value is `#22c55e`, which
  keeps the current dark label `#082f49` legible (≈ 6.1:1).
- Keep the `.search button` label `color` AA-legible on the new green — keep the
  dark `#082f49` label with the recommended green, or switch the label to white
  only if a darker green is chosen (see `design.md`).
- Keep the button's `:hover` distinguishable and its keyboard focus indicator
  visible against the new green background.

Out of scope:
- Any React/TSX, store, UI-logic, or domain (`src/weather.ts`) change — this
  touches styling only; markup and behavior stay as they are.
- Renaming the `--button-bg` token, or recoloring other controls (the input,
  forecast cards, the `--accent` focus ring) or a broader theme/palette redesign;
  only the search submit button's background changes.
- Dark/light theme toggles, new design tokens beyond the single button color,
  or accessibility work beyond preserving the label contrast and focus
  visibility.
- The CLI and the `typecheck` / `lint` / `test` / `build` gates, which keep
  working unchanged (there are no automated tests over CSS).

## Approach
The palette already lives as `:root` custom properties, and the button was
previously moved onto a dedicated `--button-bg` token. So the change is a
one-line value edit: set `--button-bg` to green. The recommended `#22c55e`
contrasts with the existing dark label (`#082f49`) at roughly 6.1:1 — well above
the 4.5:1 AA threshold — so the label stays legible without any markup change.
The current `.search button:hover { filter: brightness(0.95) }` still reads as a
perceptible darkening on green, and the `.search button:focus-visible` outline
(sky-blue `--accent`) stays clearly visible against green, so hover feedback and
keyboard accessibility are preserved. No markup, component, or logic changes are
needed; the page layout, submit behavior, and results region are untouched, and
no secret or dependency is introduced.
