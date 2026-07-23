import type { DayView, ForecastView } from './ui.ts';

/**
 * Presentational three-day forecast row. Renders only the display-ready
 * {@link ForecastView} strings (place plus three day cards ordered previous,
 * today, next); it holds no business logic and performs no fetching or data
 * derivation.
 */
export function ForecastRow({ view }: { view: ForecastView }) {
  return (
    <section
      className="forecast"
      aria-label={`Three-day forecast for ${view.place}`}
    >
      <h2 className="forecast-place">{view.place}</h2>
      <div className="forecast-row">
        {view.days.map((day) => (
          <DayCard key={day.relativeDay} day={day} />
        ))}
      </div>
    </section>
  );
}

/** A single day card. The today card is emphasized and shows `current`. */
function DayCard({ day }: { day: DayView }) {
  return (
    <article
      className={day.isToday ? 'day-card day-card--today' : 'day-card'}
      aria-label={`${day.label}, ${day.date}`}
      aria-current={day.isToday ? 'date' : undefined}
    >
      <p className="day-label">{day.label}</p>
      <p className="day-date">{day.date}</p>
      {day.current !== undefined && (
        <p className="day-current">{day.current}</p>
      )}
      <p className="day-desc">{day.description}</p>
      <p className="day-temps">
        <span className="day-high">{day.high}</span>
        <span className="day-sep"> / </span>
        <span className="day-low">{day.low}</span>
      </p>
    </article>
  );
}
