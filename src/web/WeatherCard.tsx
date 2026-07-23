import type { CardView } from './ui.ts';

/**
 * Presentational card. Renders only the display-ready {@link CardView} fields;
 * it holds no business logic and performs no fetching.
 */
export function WeatherCard({ view }: { view: CardView }) {
  return (
    <article className="card">
      <h2 className="card-place">{view.place}</h2>
      <p className="card-temp">{view.temperature}</p>
      <p className="card-desc">{view.description}</p>
      <p className="card-summary">{view.summary}</p>
    </article>
  );
}
