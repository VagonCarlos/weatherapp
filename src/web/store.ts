/**
 * zustand store for the search flow.
 *
 * Thin glue over the pure logic in `ui.ts`: it holds the current
 * {@link SearchState} and exposes a `search` action. All validation and data
 * derivation live in `ui.ts`, so the store carries no business logic and needs
 * no test harness of its own.
 */
import { create } from 'zustand';
import { performSearch, validateCity, type SearchState } from './ui.ts';

export interface WeatherStore {
  /** The current search state, rendered by the React view. */
  state: SearchState;
  /**
   * Validate and run a search. Blank input becomes an error state with a hint
   * and performs no network request; a valid query shows `loading` and then
   * the terminal result from {@link performSearch}.
   */
  search: (raw: string) => Promise<void>;
}

export const useWeatherStore = create<WeatherStore>((set) => ({
  state: { status: 'idle' },
  search: async (raw) => {
    const validation = validateCity(raw);
    if (!validation.ok) {
      set({ state: { status: 'error', message: validation.message } });
      return;
    }
    set({ state: { status: 'loading', city: validation.city } });
    set({ state: await performSearch(validation.city) });
  },
}));
