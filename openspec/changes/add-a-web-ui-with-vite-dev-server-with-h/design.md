# Design: Add a Web UI with Vite

## Technical Approach
Two front ends, one domain module. The browser UI imports the existing
`src/weather.ts` (URL builders, geocoding, forecast fetch, WMO interpretation,
formatting, `WeatherError`) — the same module the CLI uses — so there is no
second copy of the Open-Meteo access logic.

Layering:
- `src/weather.ts` — unchanged domain module (network via injectable `fetch`).
- `src/web/ui.ts` — **pure, DOM-free** UI logic: input validation, a
  `CurrentWeather` → `CardView` mapper (reusing `formatCurrentWeather`), a
  `WeatherError` → message mapper, and `performSearch` returning a
  discriminated `SearchState`. This is where all testable behavior lives.
- `src/web/store.ts` — a zustand store holding the current `SearchState` and a
  `search(raw)` action that drives the flow through `ui.ts`. Thin glue: no
  data derivation, no fetching of its own.
- `src/web/App.tsx` / `src/web/WeatherCard.tsx` — React components (the view
  layer): the form + results region and the presentational card. They read
  state from the store and render `CardView` fields; they hold no business
  logic.
- `src/web/main.tsx` — the React entry: finds `#root` and mounts `<App />`.
- `index.html` + `vite.config.ts` — Vite entry (React mount point) and
  configuration (with `@vitejs/plugin-react`).

Vite runs the dev server with React Fast Refresh HMR (`npm run dev`) and the
production bundle (`npm run build:web` → `npm run preview`). The CLI and its
`tsc` build are untouched in behavior.

## Architecture Decisions

### Decision: Reuse `src/weather.ts` in the browser; add no second client
The weather module uses only web-standard APIs (`fetch`, `Response`, `URL`,
`URLSearchParams`) and an injectable `fetch`, so it runs unmodified in the
browser. The web UI imports `fetchCurrentWeather`, `formatCurrentWeather`, and
`WeatherError` directly. This keeps a single source of truth for Open-Meteo
access — a bug fix or new field benefits both front ends — and satisfies the
task's "reuse the existing Open-Meteo client module" requirement literally.
`src/web/main.ts` never re-derives places, temperatures, or descriptions.

### Decision: Keep the view thin; put all UI behavior in a pure module
The React components and the zustand store only wire events and render state.
Everything with a rule — validation, view-model construction, error-message
selection, and the async search flow — lives in `src/web/ui.ts` as pure
functions/values over plain data. `performSearch(raw, deps?)` validates the
query, calls `fetchCurrentWeather` through the same `WeatherDeps` seam, and
resolves to a `SearchState`; it takes no DOM and produces no side effects. This
makes the UI logic unit-testable with `node:test` and a fake `fetch` — no
jsdom, no browser, no network — matching the repo's fixed test framework, and
shrinks the untested (view) surface to a minimum. The tests import only pure
`.ts`, so the runner never has to transform JSX.

### Decision: `SearchState` is a discriminated union held in a zustand store
UI state is modelled as
`{ status: 'idle' } | { status: 'loading'; city } | { status: 'success'; view: CardView } | { status: 'error'; message }`.
The zustand store (`src/web/store.ts`) holds one `SearchState` and exposes a
`search(raw)` action: it validates first (so blank input becomes an `error`
state with a hint and makes **no** network call), sets `loading`, awaits
`performSearch`, and stores the result. React components subscribe to the store
and render the current state; `App.tsx` renders idle/loading/error inline and
delegates the `success` case to `WeatherCard`. Tests assert on the
`SearchState` returned by the pure `performSearch` rather than on rendered
DOM, so behavior is verified without a browser. `CardView` holds display-ready
strings (`place`, `temperature`, `description`, and a `summary` from
`formatCurrentWeather`).

### Decision: zustand for state management (reviewer-directed)
Per reviewer direction, search state is managed with zustand rather than
component-local React state. The single store centralizes the `SearchState`
and the `search` action, keeps components presentational, and leaves a clean
seam should more UI state arrive later. The store is deliberately thin — it
calls the already-tested `ui.ts` functions and holds no derivation logic — so
the tested surface stays in the pure module and the store needs no
browser/React test harness. React (`react` + `react-dom`) and `zustand` are
added as runtime dependencies; `@vitejs/plugin-react`, `@types/react`,
`@types/react-dom`, and `eslint-plugin-react-hooks` are devDependencies.

### Decision: Friendly, leak-free error messages (parallel to the CLI)
`messageForError` maps `WeatherError` codes (`CITY_NOT_FOUND`, `HTTP_ERROR`,
`NETWORK_ERROR`) to short human messages and falls back to a generic message
for anything else — mirroring the CLI's `friendlyError` intent. It never
surfaces raw URLs, provider internals, or stack traces to the page. (The two
mappers are intentionally not shared yet: the CLI phrases messages for a
terminal, the UI for a card; extracting a shared mapper is deferred.)

### Decision: Typecheck browser (DOM + JSX) and Node sources under one command
The browser entry needs DOM types (`document`, events) and JSX. `tsconfig.json`
gains `"DOM"` and `"DOM.Iterable"` in `lib` alongside `"ES2023"`, plus
`"jsx": "react-jsx"` (the automatic runtime, so components need no `import
React`). The single `npm run typecheck` (`tsc --noEmit -p tsconfig.json`) then
covers `src/web` — including `.tsx` — with React types resolved from
`@types/react`/`@types/react-dom`. `types: ["node"]` stays; React types are
imported explicitly, and `skipLibCheck: true` suppresses any residual `.d.ts`
global overlap between `@types/node` and `lib.dom`. Fallback if the sandbox's
Node and DOM globals still collide:
split a `tsconfig.web.json` (DOM lib, `types: []`, includes only `src/web`)
from the Node config and run both from `typecheck`
(`tsc -p tsconfig.json && tsc -p tsconfig.web.json`); the observable gate
(one green typecheck) is unchanged either way. Pure `src/web/ui.ts` and its
`node:test` file need no DOM types and are unaffected regardless.

### Decision: Keep the CLI `tsc` build isolated from the Vite web build
`tsc`'s `dist/` and Vite's default `dist/` would collide. Vite's
`build.outDir` is set to `dist-web/` (git-ignored). `tsconfig.build.json` also
excludes `src/web/**` so the CLI build (`npm run build`) emits only CLI and
domain code — Vite owns the browser bundle. The CLI `build` therefore stays
green and unchanged in output.

### Decision: React for the view (reviewer-directed), pinned & aged deps
The reviewer directed a React implementation, so the page is built with React
(`react` + `react-dom`) and Vite's `@vitejs/plugin-react` (JSX transform + Fast
Refresh). Although the page is one input and one card, the component split
stays deliberately small (`App`, `WeatherCard`) and all logic remains in the
pure module. Every added package is exact-pinned to a well-aged release to
honor the `minimumReleaseAge` supply-chain intent; React's own `fetch` still
comes from the browser global, so the reused domain module runs unchanged.

### Decision: Style without importing CSS from TypeScript
Styles live in `src/web/style.css`, referenced via a `<link>` from
`index.html` — never `import`ed from a `.ts`/`.tsx` file. This avoids needing
an ambient `*.css` module declaration (or pulling in `vite/client` types)
purely to keep `tsc` typecheck green, and Vite still serves/HMRs the
stylesheet.

### Decision: Avoid lint-triggering patterns; add React-hooks linting
`@typescript-eslint/no-explicit-any` (from `recommended`) forbids `any`; error
handling uses `unknown`. The `#root` lookup in `main.tsx` uses an explicit
null check that throws a clear error when the element is absent, rather than a
non-null assertion. `eslint.config.js` is extended to lint `.tsx` and to apply
`eslint-plugin-react-hooks`' recommended rules to `src/web`, so hook usage in
components is checked; `dist-web/` is added to the ignore list.

## File Changes (implement stage — not this stage)
- `package.json` — add `react`, `react-dom`, `zustand` dependencies; add
  `vite`, `@vitejs/plugin-react`, `@types/react`, `@types/react-dom`,
  `eslint-plugin-react-hooks` devDependencies; add `dev`, `build:web`, and
  `preview` scripts. (`build`, `typecheck`, `lint`, `test` unchanged.)
- `tsconfig.json` — add `"DOM"`, `"DOM.Iterable"` to `lib`; add
  `"jsx": "react-jsx"`.
- `tsconfig.build.json` — also exclude `src/web/**` (tests already excluded).
- `eslint.config.js` — lint `.tsx`; apply react-hooks rules to `src/web`;
  ignore `dist-web/`.
- `vite.config.ts` (new) — `@vitejs/plugin-react`; `build.outDir: 'dist-web'`;
  root at project root.
- `index.html` (new) — `<div id="root">`, linked stylesheet, and
  `<script type="module" src="/src/web/main.tsx">`.
- `src/web/ui.ts` (new) — `CardView`, `SearchState`, `validateCity`,
  `toCardView`, `messageForError`, `performSearch` (reuses `src/weather.ts`).
- `src/web/ui.test.ts` (new) — `node:test` unit tests with a fake `fetch`.
- `src/web/store.ts` (new) — zustand store holding `SearchState` + `search`.
- `src/web/App.tsx` (new) — form + results region reading the store.
- `src/web/WeatherCard.tsx` (new) — presentational card from `CardView`.
- `src/web/main.tsx` (new) — React entry mounting `<App />` on `#root`.
- `src/web/style.css` (new) — card/layout styles, linked from `index.html`.
- `.gitignore` — add `dist-web/`.
- `src/weather.ts`, `src/cli.ts`, `src/cli.test.ts`, `test/smoke.test.js` —
  unchanged (kept green).
