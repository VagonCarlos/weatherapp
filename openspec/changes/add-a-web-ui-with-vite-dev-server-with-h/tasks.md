# Tasks

> Reviewer direction (honored): build the web UI with **React** and use
> **zustand** for state management, pulling in everything those frameworks
> need. The domain layer (`src/weather.ts`) and the pure, DOM-free UI logic
> (`src/web/ui.ts`) are unchanged in spirit — React + zustand replace only the
> view/wiring layer. See `design.md` for the updated decisions.

## 1. Tooling & dependencies
- [x] 1.1 Add `vite`, `@vitejs/plugin-react`, `@types/react`,
  `@types/react-dom`, and `eslint-plugin-react-hooks` to `devDependencies`, and
  `react`, `react-dom`, and `zustand` to `dependencies` — all exact-pinned to
  versions that honor the repo's `minimumReleaseAge` supply-chain policy
  (no bleeding-edge releases).
- [x] 1.2 Add npm scripts: `dev` (`vite`) for the hot-reloading dev server,
  `build:web` (`vite build`) for the production bundle, and `preview`
  (`vite preview`) to serve it. Leave `typecheck`, `lint`, `test`, and
  `build` (the CLI `tsc` build) unchanged.
- [x] 1.3 Create `vite.config.ts` at the repo root using `defineConfig` from
  `vite` and the `@vitejs/plugin-react` plugin (JSX transform + Fast Refresh
  HMR). Set `build.outDir` to `dist-web` so the web bundle never collides with
  the CLI's `dist/`. Keep the config minimal and lint-clean (no `any`, no
  unused imports).
- [x] 1.4 Add `"DOM"` and `"DOM.Iterable"` to `compilerOptions.lib` and
  `"jsx": "react-jsx"` in `tsconfig.json` (keeping `"ES2023"` and
  `types: ["node"]`) so `src/web` (including `.tsx`) typechecks under the
  existing single `npm run typecheck`. If Node and DOM globals collide, apply
  the design.md fallback (a `tsconfig.web.json` and a two-project `typecheck`).
- [x] 1.5 In `tsconfig.build.json`, also exclude `src/web/**` (tests stay
  excluded) so the CLI `tsc` build emits only CLI/domain code to `dist/`.
- [x] 1.6 Add `dist-web/` to `.gitignore`.
- [x] 1.7 Extend `eslint.config.js` to lint `.tsx` files and apply the
  `eslint-plugin-react-hooks` recommended rules to `src/web`, and ignore
  `dist-web/`. Keep `.ts` linting under `typescript-eslint` recommended.

## 2. HTML entry
- [x] 2.1 Create `index.html` at the repo root with a titled document and a
  single React mount point `<div id="root"></div>`. The search form, city
  input, and results region are rendered by React (not static HTML).
- [x] 2.2 Reference the browser entry with
  `<script type="module" src="/src/web/main.tsx"></script>`.
- [x] 2.3 Add minimal, legible styling in `src/web/style.css` linked via a
  `<link rel="stylesheet">` from `index.html`. Do **not** `import` CSS from a
  `.ts`/`.tsx` file (keeps `tsc` typecheck clean without `vite/client` types).

## 3. UI logic module (`src/web/ui.ts`) — pure, reuses `src/weather.ts`
- [x] 3.1 Import `fetchCurrentWeather`, `formatCurrentWeather`, `WeatherError`,
  and the types `CurrentWeather` / `WeatherDeps` from `../weather.ts`. Do not
  reimplement any fetching, geocoding, or WMO-code interpretation.
- [x] 3.2 Define `interface CardView` with display-ready strings: `place`
  (e.g. `"Kyiv, Ukraine"`), `temperature` (e.g. `"13.4°C"`), `description`
  (e.g. `"Overcast"`), and `summary` (from `formatCurrentWeather`).
- [x] 3.3 Define the discriminated `SearchState` union:
  `{ status: 'idle' } | { status: 'loading'; city: string } | { status: 'success'; view: CardView } | { status: 'error'; message: string }`.
- [x] 3.4 Add `validateCity(raw: string)` returning
  `{ ok: true; city: string }` (trimmed) for non-empty input, or
  `{ ok: false; message: string }` for empty/whitespace-only input.
- [x] 3.5 Add `toCardView(weather: CurrentWeather): CardView` building the
  fields from the weather record and reusing `formatCurrentWeather` for
  `summary`.
- [x] 3.6 Add `messageForError(error: unknown): string` mapping `WeatherError`
  codes (`CITY_NOT_FOUND`, `HTTP_ERROR`, `NETWORK_ERROR`) to short, friendly
  messages, with a generic fallback for anything else. Never include raw URLs,
  provider internals, or stack traces. Use `unknown` (no `any`).
- [x] 3.7 Add `async performSearch(raw: string, deps?: WeatherDeps): Promise<SearchState>`:
  run `validateCity`; on failure resolve to `{ status: 'error', message }`
  **without** any network call; otherwise call
  `fetchCurrentWeather(city, deps)` and resolve to
  `{ status: 'success', view: toCardView(result) }`, or catch and resolve to
  `{ status: 'error', message: messageForError(error) }`.

## 4. React view + zustand store (the only DOM-aware layer)
- [x] 4.1 Create the zustand store `src/web/store.ts`: hold the current
  `SearchState` (initial `{ status: 'idle' }`) and expose an async `search(raw)`
  action that validates via `validateCity` (setting an `error` state with the
  hint and making **no** network call on blank input), otherwise sets
  `loading` then awaits `performSearch` and stores the resulting `SearchState`.
  All data derivation stays in `ui.ts`; the store only holds/updates state.
- [x] 4.2 Create `src/web/App.tsx`: a labelled controlled text input inside a
  `<form>` whose `onSubmit` calls `event.preventDefault()` and invokes the
  store's `search` action; render a results region driven by the store's
  `SearchState` (idle hint, loading indication, error message, or the card).
- [x] 4.3 Create `src/web/WeatherCard.tsx`: a presentational component that
  renders only the `CardView` fields (`place`, `temperature`, `description`,
  `summary`). No business logic or fetching in any component.
- [x] 4.4 Create the React entry `src/web/main.tsx`: look up `#root` with an
  explicit null check (throw a clear error if missing, not a non-null
  assertion), then `createRoot(...).render(<App />)` (wrapped in
  `<StrictMode>`). Keep components free of Open-Meteo/business logic.

## 5. Tests (`src/web/ui.test.ts`, `node:test`)
- [x] 5.1 Reuse the fake-`fetch` pattern from `weather.test.ts` (route
  geocoding vs forecast by URL, canned Kyiv JSON, toggles for non-OK/reject).
  No real network calls. Tests import only pure `.ts` (never `.tsx`), so the
  `node:test` runner never loads React/JSX.
- [x] 5.2 `validateCity`: rejects `""` and whitespace-only with a message;
  accepts and trims a normal city (e.g. `"  Kyiv  "` → `"Kyiv"`).
- [x] 5.3 `toCardView`: from a `CurrentWeather` fixture, produces the expected
  `place`, `temperature` (with `°C`), `description`, and `summary`
  (equal to `formatCurrentWeather` of the same record).
- [x] 5.4 `messageForError`: returns a friendly message for each `WeatherError`
  code and a generic one for a plain `Error`; assert the output contains no
  URL (`open-meteo.com`) and no stack-trace fragment.
- [x] 5.5 `performSearch`: with a fake `fetch` returning Kyiv fixtures →
  `{ status: 'success' }` with the expected `view`; empty geocoding results →
  `{ status: 'error' }` with the not-found message; non-OK response and a
  rejecting `fetch` → `{ status: 'error' }`; blank input → `{ status: 'error' }`
  using a fake `fetch` that throws if called (proving no request is made).
- [x] 5.6 Keep `test/smoke.test.js`, `src/weather.test.ts`, and
  `src/cli.test.ts` green and unchanged.

## 6. Verify gates
- [x] 6.1 Run `npm run typecheck`, `npm run lint`, `npm test`, and
  `npm run build` — all must exit 0 (CLI build output unchanged).
- [x] 6.2 Run `npm run build:web` and confirm the bundle is emitted under
  `dist-web/` and exits 0.
- [x] 6.3 Manually run `npm run dev`, open the served page, search a city
  (e.g. `Kyiv`), and confirm the current-weather card renders; edit
  `src/web/*` or the styles and confirm React Fast Refresh updates the page
  without a full restart (manual check; not part of the automated suite).
