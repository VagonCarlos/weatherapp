# Proposal: Add a Web UI with Vite

## Intent
Today the app is CLI-only: `weatherapp current <city>` prints one line to a
terminal. This change adds a browser front end for the same capability — a
single **React** page with a city search input and a current-weather card —
served by Vite with a hot-reloading dev server (`npm run dev`). Search state is
managed with **zustand** (per reviewer direction). Crucially it **reuses** the
existing Open-Meteo client (`src/weather.ts`) rather than reimplementing any
fetching, geocoding, or WMO-code interpretation; the browser and the CLI share
one domain module. UI *logic* (input validation, view-model building,
error-to-message mapping, and the search state flow) is factored into a pure,
DOM-free module so it is unit-tested with the project's `node:test` runner,
with no browser or headless harness. The CLI, and the `typecheck` / `lint` /
`test` / `build` gates, keep working unchanged.

## Scope
In scope:
- Vite + React tooling: `vite`, `@vitejs/plugin-react`, and React type/lint
  packages as exact-pinned devDependencies, plus `react`, `react-dom`, and
  `zustand` as runtime dependencies — all honoring the repo's supply-chain
  (`minimumReleaseAge`) policy. A `vite.config.ts` using the React plugin and
  npm scripts `dev` (dev server with React Fast Refresh HMR), `build:web`
  (production bundle), and `preview` (serve the built bundle).
- An `index.html` entry with a React mount point; React renders a city search
  form (labelled text input + submit) and a region that shows a current-weather
  card or an error/status message.
- A zustand store (`src/web/store.ts`) that holds the `SearchState` and drives
  the search flow through the pure logic module.
- A DOM-free UI logic module (`src/web/ui.ts`) that reuses `src/weather.ts`:
  - `validateCity` — trims input and rejects empty/whitespace-only queries;
  - `toCardView` — turns a `CurrentWeather` into display-ready strings,
    reusing `formatCurrentWeather` for the summary line;
  - `messageForError` — maps `WeatherError` codes to friendly UI messages
    without leaking URLs or stack traces;
  - `performSearch` — validates, calls `fetchCurrentWeather` (through the
    module's injectable `fetch`), and returns a discriminated `SearchState`
    (`idle` | `loading` | `success` | `error`).
- Thin React components (`src/web/App.tsx`, `src/web/WeatherCard.tsx`) and a
  React entry (`src/web/main.tsx`) that read state from the zustand store and
  render it. No Open-Meteo/business logic lives in the components beyond
  wiring the form to the store's `search` action.
- Unit tests (`src/web/ui.test.ts`, `node:test`) for all UI logic, driven by
  a fake `fetch` — offline and deterministic. Tests import only the pure `.ts`
  logic, never JSX, so the `node:test` runner needs no browser or React.
- Toolchain updates so the browser sources (including `.tsx`) typecheck and
  lint alongside the Node sources under the existing single `typecheck` /
  `lint` commands, and so the CLI's `tsc` build stays isolated from the Vite
  web build.

Out of scope (later tasks):
- Additional state beyond the single search flow, routing, and data caching
  libraries — zustand holds just the current `SearchState`.
- Multi-day/hourly forecasts, extra metrics (humidity, wind), unit toggles
  (°F), and geocoding disambiguation — the UI shows exactly what the current
  `current` capability provides.
- Styling beyond a minimal, legible card; theming, responsive design polish,
  and accessibility beyond basic labelling.
- Deploying/hosting the built bundle, service workers, and offline caching.
- Replacing or changing the CLI; its behavior is untouched.

## Approach
Share one domain module across two front ends. The browser code imports the
existing `src/weather.ts` exactly as the CLI does, so there is a single
source of truth for Open-Meteo access and no duplicated network logic. The
same dependency-injection seam (`WeatherDeps = { fetch }`) that makes the CLI
testable makes the web logic testable: `src/web/ui.ts` is pure and
DOM-agnostic, so `performSearch` and its helpers run under `node:test` with a
canned `fetch` and never touch the network or a browser. A zustand store
(`src/web/store.ts`) holds the `SearchState` and calls that pure logic; the
React components (`App.tsx`, `WeatherCard.tsx`) and the entry (`main.tsx`) only
read the store and render display-ready fields — keeping the untested,
view-only surface small. Vite provides the dev server with React Fast Refresh
HMR (`npm run dev`) and a production bundler (`npm run build:web`) that emits to
its own output directory so it never collides with the CLI's `dist/`.
Open-Meteo is keyless, so no secrets enter the repo, env, logs, or the shipped
bundle.
