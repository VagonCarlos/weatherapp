# Tasks

> Presentational, CSS-only change. The search ("Search") submit button lives in
> `src/web/App.tsx` (`<button type="submit">Search</button>`) and is styled by
> the `.search button` rule in `src/web/style.css`, which reads the `--button-bg`
> token (currently yellow `#facc15`). Only the stylesheet changes; no markup,
> component, store, UI-logic, or domain code is touched. See `design.md` for the
> chosen green and the contrast rationale.

## 1. Styling (`src/web/style.css`)
- [x] 1.1 In the `:root` block, change the `--button-bg` token value from the
  yellow `#facc15` to a **green** that meets WCAG 2.1 AA (contrast ≥ 4.5:1)
  against the button's label color — recommended `--button-bg: #22c55e;`. Do not
  rename the token, and leave the other palette tokens (`--accent`, `--bg`, …)
  unchanged (`--accent` still styles the input focus ring, the button focus ring,
  and the today forecast card).
- [x] 1.2 In the `.search button` rule, keep `background: var(--button-bg);` as
  is (no literal color on the rule). Keep the dark label `color: #082f49` with
  the recommended `#22c55e` (≈ 6.1:1, AA-legible); only if a darker green is
  chosen instead, switch the label to `#ffffff` and confirm it still meets
  ≥ 4.5:1.
- [x] 1.3 Keep `.search button:hover` visually distinct on green — retain the
  `filter: brightness(0.95)` affordance, tuning the factor only if the hover
  state is no longer perceptible against the new background.
- [x] 1.4 Keep the visible keyboard focus indicator on green — retain the
  `.search button:focus-visible` outline (currently `2px solid var(--accent)`);
  confirm it stays clearly visible against green, adjusting only if it does not.

## 2. Verify gates
- [x] 2.1 Run `npm run typecheck`, `npm run lint`, `npm test`, and
  `npm run build` — all must exit 0. This is a CSS-only change, so no test files
  are added or modified and the existing suites stay green and unchanged.
- [x] 2.2 Manually run `npm run dev`, open the page, and confirm the "Search"
  submit button now has a green background, its label is clearly legible, its
  hover and keyboard-focus states are visible, and submitting a city still
  performs a search without reloading the page.
- [x] 2.3 Confirm the diff is limited to `src/web/style.css` (no markup or logic
  changes) and that no API key, token, or secret was introduced.
