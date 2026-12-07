import React, { useCallback, useEffect, useRef, useState } from "react";
import { useStorageChange } from "@/components/utils/useStorageChange";
import {
  WEATHER_STORAGE_KEY,
  WEATHER_UNIT_KEY,
  WEATHER_FAVORITES_KEY,
  isFavorite,
  parseStoredFavorites,
  samePlace,
  toggleFavorite,
  dayLabel,
  describeWeather,
  forecastUrl,
  formatTemp,
  geocodeUrl,
  parseForecast,
  parsePlaces,
  parseStoredPlace,
  parseStoredUnit,
  type Forecast,
  type Place,
  type TempUnit,
} from "@/lib/weather";

type Status =
  | { kind: "idle" }
  | { kind: "loading"; text: string }
  | { kind: "error"; text: string };

const inputClasses =
  "min-w-0 flex-1 rounded-md border border-light-200 bg-white px-3 py-2 text-sm touch:text-base text-light-900 focus:border-futureOrange-500 focus:outline-none dark:border-night-100 dark:bg-night-300 dark:text-snow-50";
const buttonClasses =
  "min-h-[40px] shrink-0 rounded-md px-3 text-sm font-semibold transition-colors disabled:opacity-50";

async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const round = (n: number) => Math.round(n);
const hourOf = (time: string) => time.slice(11, 13);

export default function WeatherApp() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [unit, setUnit] = useState<TempUnit>("C");
  const [favorites, setFavorites] = useState<Place[]>([]);
  const temp = (celsius: number) => formatTemp(celsius, unit);
  const request = useRef<AbortController | null>(null);

  // Only one request at a time; a new search cancels the old one.
  const startRequest = () => {
    request.current?.abort();
    request.current = new AbortController();
    return request.current.signal;
  };
  useEffect(() => () => request.current?.abort(), []);

  const loadForecast = useCallback(async (next: Place) => {
    setPlace(next);
    setResults(null);
    setStatus({ kind: "loading", text: "Lade Wetter …" });
    const signal = startRequest();
    try {
      const parsed = parseForecast(await getJson(forecastUrl(next), signal));
      if (!parsed) throw new Error("Unerwartete Antwort");
      setForecast(parsed);
      setStatus({ kind: "idle" });
      try {
        localStorage.setItem(WEATHER_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // storage blocked, the place is just not remembered
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setForecast(null);
      setStatus({ kind: "error", text: "Wetter konnte nicht geladen werden. Offline?" });
    }
  }, []);

  // Restore the last place and unit after mount (no network request before that).
  useEffect(() => {
    let stored: Place | null = null;
    try {
      stored = parseStoredPlace(localStorage.getItem(WEATHER_STORAGE_KEY));
      setUnit(parseStoredUnit(localStorage.getItem(WEATHER_UNIT_KEY)));
      setFavorites(parseStoredFavorites(localStorage.getItem(WEATHER_FAVORITES_KEY)));
    } catch {
      stored = null;
    }
    if (stored) loadForecast(stored);
  }, [loadForecast]);

  // Restored from a backup, reset, or changed in another tab. Only a
  // different place triggers a new request.
  useStorageChange([WEATHER_STORAGE_KEY, WEATHER_UNIT_KEY, WEATHER_FAVORITES_KEY], () => {
    let stored: Place | null = null;
    try {
      stored = parseStoredPlace(localStorage.getItem(WEATHER_STORAGE_KEY));
      setUnit(parseStoredUnit(localStorage.getItem(WEATHER_UNIT_KEY)));
      setFavorites(parseStoredFavorites(localStorage.getItem(WEATHER_FAVORITES_KEY)));
    } catch {
      return;
    }
    if (stored && !(place && samePlace(place, stored) && place.name === stored.name)) loadForecast(stored);
    else if (!stored && place) {
      request.current?.abort();
      setPlace(null);
      setForecast(null);
      setStatus({ kind: "idle" });
    }
  });

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setStatus({ kind: "loading", text: "Suche Ort …" });
    const signal = startRequest();
    try {
      const places = parsePlaces(await getJson(geocodeUrl(query), signal));
      if (places.length === 1) return loadForecast(places[0]);
      setResults(places);
      setStatus(places.length ? { kind: "idle" } : { kind: "error", text: `Keinen Ort „${query.trim()}“ gefunden.` });
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setStatus({ kind: "error", text: "Ortssuche fehlgeschlagen. Offline?" });
    }
  };

  // Converted locally: switching does not refetch, the API data stays in °C.
  const toggleUnit = () => {
    const next: TempUnit = unit === "C" ? "F" : "C";
    setUnit(next);
    try {
      localStorage.setItem(WEATHER_UNIT_KEY, next);
    } catch {
      // storage blocked
    }
  };

  const toggleSaved = (current: Place) => {
    const next = toggleFavorite(favorites, current);
    setFavorites(next);
    try {
      localStorage.setItem(WEATHER_FAVORITES_KEY, JSON.stringify(next));
    } catch {
      // storage blocked, the list only lives until reload
    }
  };

  const locate = () => {
    if (!("geolocation" in navigator)) {
      setStatus({ kind: "error", text: "Standort wird von diesem Browser nicht unterstützt." });
      return;
    }
    setStatus({ kind: "loading", text: "Bestimme Standort …" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        loadForecast({ name: "Mein Standort", detail: "", latitude: coords.latitude, longitude: coords.longitude }),
      () => setStatus({ kind: "error", text: "Standort nicht verfügbar (Freigabe verweigert?)." }),
      { timeout: 10_000, maximumAge: 10 * 60_000 }
    );
  };

  const saved = place !== null && isFavorite(favorites, place);
  const now = forecast ? describeWeather(forecast.current.code, forecast.current.isDay) : null;
  const today = forecast?.days[0]?.date ?? "";

  return (
    <div className="flex h-full w-full flex-col gap-3 overflow-auto">
      <form onSubmit={search} className="flex flex-row gap-2" role="search">
        <label className="sr-only" htmlFor="weather-query">Ort suchen</label>
        <input
          id="weather-query"
          className={inputClasses}
          type="search"
          enterKeyHint="search"
          placeholder="Ort, z. B. München"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" className={`${buttonClasses} bg-futureOrange-500 text-white hover:bg-futureOrange-600`}>
          Suchen
        </button>
        <button
          type="button"
          onClick={locate}
          title="Mein Standort"
          aria-label="Mein Standort"
          className={`${buttonClasses} border border-light-200 text-light-700 hover:border-futureOrange-500 dark:border-night-100 dark:text-snow-100`}
        >
          📍
        </button>
      </form>

      {favorites.length > 0 && (
        // data-no-swipe: the chips scroll sideways on narrow screens without flipping the tool.
        <ul data-no-swipe aria-label="Gemerkte Orte" className="-mx-1 flex shrink-0 flex-row gap-2 overflow-x-auto px-1 pb-1">
          {favorites.map((f) => {
            const active = place !== null && samePlace(f, place);
            return (
              <li key={`${f.latitude},${f.longitude}`} className="shrink-0">
                <button
                  type="button"
                  onClick={() => loadForecast(f)}
                  aria-current={active ? "true" : undefined}
                  title={f.detail ? `${f.name} · ${f.detail}` : f.name}
                  className={`min-h-[36px] rounded-full border px-3 text-sm transition-colors ${
                    active
                      ? "border-futureOrange-500 bg-futureOrange-500 text-white"
                      : "border-light-200 text-light-700 hover:border-futureOrange-500 dark:border-night-100 dark:text-snow-100"
                  }`}
                >
                  {f.name}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {status.kind !== "idle" && (
        <p
          role={status.kind === "error" ? "alert" : "status"}
          className={`my-0 text-sm ${status.kind === "error" ? "text-aurora-50 dark:text-aurora-100" : "text-light-500 dark:text-snow-300"}`}
        >
          {status.text}
        </p>
      )}

      {results && results.length > 0 && (
        <ul className="flex flex-col gap-1" aria-label="Suchergebnisse">
          {results.map((r) => (
            <li key={`${r.latitude},${r.longitude}`}>
              <button
                type="button"
                onClick={() => loadForecast(r)}
                className="min-h-[40px] w-full rounded-md border border-light-200 px-3 py-2 text-left text-sm hover:border-futureOrange-500 dark:border-night-100"
              >
                <span className="font-semibold text-light-900 dark:text-snow-50">{r.name}</span>
                {r.detail && <span className="text-light-500 dark:text-snow-300"> · {r.detail}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {!place && !results && status.kind === "idle" && (
        <p className="my-0 text-sm text-light-500 dark:text-snow-300">
          Ort suchen oder 📍 für den eigenen Standort. Daten von Open-Meteo, der zuletzt gewählte Ort wird gemerkt, mit ☆ kommt er in die Schnellauswahl.
        </p>
      )}

      {place && forecast && now && (
        <section aria-label={`Wetter für ${place.name}`} className="flex flex-col gap-3">
          <div className="flex items-center gap-4 rounded-xl border border-light-200 bg-white p-4 dark:border-night-100 dark:bg-night-300">
            <span className="text-5xl leading-none" aria-hidden="true">{now.icon}</span>
            {/* globals.css gives every <p> 1em margins, hence my-0 throughout. */}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="my-0 truncate text-sm text-light-500 dark:text-snow-300">
                {place.name}
                {place.detail && ` · ${place.detail}`}
              </p>
              <p className="my-0 text-3xl font-bold text-light-900 dark:text-snow-50">{temp(forecast.current.temperature)} °{unit}</p>
              <p className="my-0 text-sm text-light-600 dark:text-snow-100">
                {now.label} · gefühlt {temp(forecast.current.feelsLike)} ° · Wind {round(forecast.current.wind)} km/h
              </p>
            </div>
            {/* Stacked so the place name and the details keep their width on phones. */}
            <div className="flex shrink-0 flex-col gap-2 self-start">
              <button
                type="button"
                onClick={() => toggleSaved(place)}
                title={saved ? "Nicht mehr merken" : "Ort merken"}
                aria-label={saved ? `${place.name} nicht mehr merken` : `${place.name} merken`}
                aria-pressed={saved}
                className={`${buttonClasses} border border-light-200 text-futureOrange-500 hover:border-futureOrange-500 dark:border-night-100`}
              >
                {saved ? "★" : "☆"}
              </button>
              <button
                type="button"
                onClick={toggleUnit}
                title="Einheit umschalten"
                aria-label={unit === "C" ? "In Fahrenheit anzeigen" : "In Celsius anzeigen"}
                className={`${buttonClasses} border border-light-200 font-mono text-light-700 hover:border-futureOrange-500 dark:border-night-100 dark:text-snow-100`}
              >
                {unit === "C" ? "°F" : "°C"}
              </button>
            </div>
          </div>

          {forecast.hours.length > 0 && (
            // data-no-swipe: sideways swipes scroll the hours, they never flip the tool.
            <ol
              data-no-swipe
              aria-label="Nächste 24 Stunden"
              className="-mx-1 flex snap-x flex-row gap-1 overflow-x-auto px-1 pb-1"
            >
              {forecast.hours.map((hour, i) => {
                const w = describeWeather(hour.code, hour.isDay);
                return (
                  <li
                    key={hour.time}
                    title={w.label}
                    className="flex w-14 shrink-0 snap-start flex-col items-center gap-0.5 rounded-lg bg-light-100 py-2 text-xs dark:bg-night-200"
                  >
                    <span className="font-semibold text-light-700 dark:text-snow-100">{i === 0 ? "Jetzt" : `${hourOf(hour.time)} Uhr`}</span>
                    <span className="text-lg" aria-label={w.label}>{w.icon}</span>
                    <span className="font-mono text-sm text-light-900 dark:text-snow-50">{temp(hour.temperature)}°</span>
                    <span className="h-4 text-blue-500 dark:text-blue-100">{hour.rain ? `${hour.rain} %` : ""}</span>
                  </li>
                );
              })}
            </ol>
          )}

          <ol className="grid grid-cols-1 gap-1 sm:grid-cols-7 sm:gap-2" aria-label="7-Tage-Vorhersage">
            {forecast.days.map((day) => {
              const w = describeWeather(day.code);
              return (
                <li
                  key={day.date}
                  title={w.label}
                  className="flex flex-row items-center gap-3 rounded-lg px-2 py-1 text-sm odd:bg-light-100 sm:flex-col sm:gap-1 sm:py-2 sm:text-center dark:odd:bg-night-200"
                >
                  <span className="w-20 font-semibold text-light-700 sm:w-auto dark:text-snow-100">{dayLabel(day.date, today)}</span>
                  <span className="text-xl" aria-label={w.label}>{w.icon}</span>
                  <span className="flex-1 text-right font-mono text-light-900 sm:flex-none sm:text-center dark:text-snow-50">
                    {temp(day.max)}° <span className="text-light-400 dark:text-snow-300">/ {temp(day.min)}°</span>
                  </span>
                  <span className="w-12 text-right text-xs text-blue-500 sm:w-auto sm:text-center dark:text-blue-100">
                    {day.rain !== null ? `${day.rain} %` : ""}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="my-0 text-xs text-light-500 dark:text-snow-300">Wetterdaten: Open-Meteo.com (CC BY 4.0)</p>
        </section>
      )}
    </div>
  );
}
