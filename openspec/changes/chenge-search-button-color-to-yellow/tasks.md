# Tasks

> Presentational, CSS-only change. The search ("Search") submit button lives
> in `src/web/App.tsx` (`<button type="submit">Search</button>`) and is styled
> by the `.search button` rule in `src/web/style.css`. Only the stylesheet
> changes; no markup, component, store, UI-logic, or domain code is touched.
> See `design.md` for the chosen yellow and the contrast rationale.

## 1. Styling (`src/web/style.css`)
- [x] 1.1 Add a yellow color token to the `:root` block alongside the existing
  palette tokens — e.g. `--button-bg: #facc15;` — choosing a yellow that meets
  WCAG 2.1 AA (contrast ≥ 4.5:1) against the button's dark label color. Keep
  the existing `--accent` token unchanged (it still styles the input focus ring
  and forecast cards).
- [x] 1.2 In the `.search button` rule, replace `background: var(--accent);`
  with the yellow token (`background: var(--button-bg);`). Keep the dark label
  `color` (currently `#082f49`) so the label stays AA-legible on yellow; adjust
  it only if the chosen yellow drops the contrast below 4.5:1.
- [x] 1.3 Keep `.search button:hover` visually distinct on yellow (retain the
  `filter: brightness(...)` affordance, tuning the factor if the hover state is
  no longer perceptible against the lighter background).
- [x] 1.4 Ensure the button keeps a visible keyboard focus indicator against
  yellow — add a `.search button:focus-visible` outline (mirroring the input's
  `:focus-visible` rule) if the default ring is not clearly visible.

## 2. Verify gates
- [x] 2.1 Run `npm run typecheck`, `npm run lint`, `npm test`, and
  `npm run build` — all must exit 0. This is a CSS-only change, so no test
  files are added or modified and the existing suites stay green and unchanged.
- [x] 2.2 Manually run `npm run dev`, open the page, and confirm the "Search"
  submit button now has a yellow background, its label is clearly legible, its
  hover and keyboard-focus states are visible, and submitting a city still
  performs a search without reloading the page.
- [x] 2.3 Confirm the diff is limited to `src/web/style.css` (no markup or logic
  changes) and that no API key, token, or secret was introduced.
