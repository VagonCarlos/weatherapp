import { useState, type FormEvent } from 'react';
import { useWeatherStore } from './store.ts';
import { WeatherCard } from './WeatherCard.tsx';

/**
 * The weather search page. Owns the controlled input, delegates the search to
 * the zustand store, and renders the current {@link SearchState}. No Open-Meteo
 * or view-model logic lives here — that all comes from `ui.ts` via the store.
 */
export function App() {
  const [city, setCity] = useState('');
  const state = useWeatherStore((store) => store.state);
  const search = useWeatherStore((store) => store.search);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void search(city);
  };

  return (
    <main className="app">
      <h1>Current weather</h1>

      <form className="search" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="city">City</label>
          <input
            id="city"
            name="city"
            type="text"
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="e.g. Kyiv"
            autoComplete="off"
          />
        </div>
        <button type="submit">Search</button>
      </form>

      <section className="results" aria-live="polite">
        {state.status === 'idle' && (
          <p className="hint">Search for a city to see its current weather.</p>
        )}
        {state.status === 'loading' && (
          <p className="status">Loading weather for {state.city}…</p>
        )}
        {state.status === 'error' && (
          <p className="status error" role="alert">
            {state.message}
          </p>
        )}
        {state.status === 'success' && <WeatherCard view={state.view} />}
      </section>
    </main>
  );
}
