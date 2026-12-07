// Weather via Open-Meteo (https://open-meteo.com): free, no API key, CORS ok.
// Pure helpers only, the component in src/tools/WeatherApp.tsx does the fetching.

export const WEATHER_STORAGE_KEY = "weather.place";
export const WEATHER_UNIT_KEY = "weather.unit";

export type TempUnit = "C" | "F";

export interface Place {
  name: string;
  /** Region/country for display, e.g. "Bayern, Deutschland". May be empty. */
  detail: string;
  latitude: number;
  longitude: number;
}

export interface DayForecast {
  /** ISO date "2026-12-05" in the place's time zone. */
  date: string;
  code: number;
  min: number;
  max: number;
  /** Max. precipitation probability in percent, null if the API has none. */
  rain: number | null;
}

export interface HourForecast {
  /** Local time "2026-12-05T14:00" in the place's time zone. */
  time: string;
  code: number;
  temperature: number;
  /** Precipitation probability in percent, null if the API has none. */
  rain: number | null;
  isDay: boolean;
}

export interface Forecast {
  current: { temperature: number; feelsLike: number; code: number; wind: number; isDay: boolean };
  days: DayForecast[];
  /** The next hours starting with the current one (at most HOURS_AHEAD). */
  hours: HourForecast[];
}

export const HOURS_AHEAD = 24;

export function forecastUrl(place: Pick<Place, "latitude" | "longitude">): string {
  const params = new URLSearchParams({
    latitude: place.latitude.toFixed(4),
    longitude: place.longitude.toFixed(4),
    current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day",
    hourly: "temperature_2m,weather_code,precipitation_probability,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "auto",
    forecast_days: "7",
  });
  return `https://api.open-meteo.com/v1/forecast?${params}`;
}

export function geocodeUrl(query: string): string {
  const params = new URLSearchParams({ name: query.trim(), count: "5", language: "de", format: "json" });
  return `https://geocoding-api.open-meteo.com/v1/search?${params}`;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Geocoding response → places. Entries without coordinates are dropped. */
export function parsePlaces(data: unknown): Place[] {
  const results = (data as { results?: unknown })?.results;
  if (!Array.isArray(results)) return [];
  return results.flatMap((r) => {
    if (typeof r?.name !== "string" || !isNum(r.latitude) || !isNum(r.longitude)) return [];
    const detail = [r.admin1, r.country].filter((x) => typeof x === "string" && x && x !== r.name).join(", ");
    return [{ name: r.name, detail, latitude: r.latitude, longitude: r.longitude }];
  });
}

/** Forecast response → Forecast, or null if the shape is not what we asked for. */
export function parseForecast(data: unknown): Forecast | null {
  const d = data as Record<string, Record<string, unknown> | undefined> | null;
  const c = d?.current;
  const daily = d?.daily as Record<string, unknown[]> | undefined;
  if (!c || !daily) return null;
  if (!isNum(c.temperature_2m) || !isNum(c.weather_code)) return null;

  const dates = Array.isArray(daily.time) ? daily.time : [];
  const days: DayForecast[] = [];
  dates.forEach((date, i) => {
    const code = daily.weather_code?.[i];
    const min = daily.temperature_2m_min?.[i];
    const max = daily.temperature_2m_max?.[i];
    const rain = daily.precipitation_probability_max?.[i];
    if (typeof date !== "string" || !isNum(code) || !isNum(min) || !isNum(max)) return;
    days.push({ date, code, min, max, rain: isNum(rain) ? rain : null });
  });

  return {
    hours: parseHours(d?.hourly, typeof c.time === "string" ? c.time : null),
    current: {
      temperature: c.temperature_2m,
      feelsLike: isNum(c.apparent_temperature) ? c.apparent_temperature : c.temperature_2m,
      code: c.weather_code,
      wind: isNum(c.wind_speed_10m) ? c.wind_speed_10m : 0,
      isDay: c.is_day !== 0,
    },
    days,
  };
}

/**
 * Hourly block → the next HOURS_AHEAD hours, starting with the hour that
 * contains `now` (local "2026-12-05T09:15"). Without `now` it starts at the
 * first entry. Broken entries are skipped.
 */
export function parseHours(hourly: unknown, now: string | null): HourForecast[] {
  const h = hourly as Record<string, unknown[]> | undefined;
  if (!h || !Array.isArray(h.time)) return [];
  const startHour = now && now.length >= 13 ? `${now.slice(0, 13)}:00` : "";
  const hours: HourForecast[] = [];
  for (let i = 0; i < h.time.length && hours.length < HOURS_AHEAD; i++) {
    const time = h.time[i];
    const code = h.weather_code?.[i];
    const temperature = h.temperature_2m?.[i];
    const rain = h.precipitation_probability?.[i];
    if (typeof time !== "string" || time < startHour || !isNum(code) || !isNum(temperature)) continue;
    hours.push({ time, code, temperature, rain: isNum(rain) ? rain : null, isDay: h.is_day?.[i] !== 0 });
  }
  return hours;
}

/** Celsius → shown temperature in `unit`, rounded to whole degrees ("-0" becomes "0"). */
export function formatTemp(celsius: number, unit: TempUnit): string {
  const value = Math.round(unit === "F" ? (celsius * 9) / 5 + 32 : celsius);
  return String(value === 0 ? 0 : value);
}

export function parseStoredUnit(raw: string | null): TempUnit {
  return raw === "F" ? "F" : "C";
}

// WMO weather interpretation codes, as documented by Open-Meteo.
const WMO: Array<[codes: number[], label: string, icon: string]> = [
  [[0], "Klar", "☀️"],
  [[1], "Überwiegend klar", "🌤️"],
  [[2], "Teilweise bewölkt", "⛅"],
  [[3], "Bedeckt", "☁️"],
  [[45, 48], "Nebel", "🌫️"],
  [[51, 53, 55], "Nieselregen", "🌦️"],
  [[56, 57], "Gefrierender Nieselregen", "🌧️"],
  [[61, 63, 65], "Regen", "🌧️"],
  [[66, 67], "Gefrierender Regen", "🌧️"],
  [[71, 73, 75, 77], "Schnee", "🌨️"],
  [[80, 81, 82], "Regenschauer", "🌦️"],
  [[85, 86], "Schneeschauer", "🌨️"],
  [[95], "Gewitter", "⛈️"],
  [[96, 99], "Gewitter mit Hagel", "⛈️"],
];

export function describeWeather(code: number, isDay = true): { label: string; icon: string } {
  const hit = WMO.find(([codes]) => codes.includes(code));
  if (!hit) return { label: "Unbekannt", icon: "❔" };
  const [, label, icon] = hit;
  // At night show a moon instead of the sun for the clear-ish codes.
  if (!isDay && code === 0) return { label, icon: "🌙" };
  if (!isDay && (code === 1 || code === 2)) return { label, icon: "☁️" };
  return { label, icon };
}

/** "2026-12-05" → "Heute" / "Morgen" / "Mo 07.12." relative to `today` (same format). */
export function dayLabel(date: string, today: string): string {
  if (date === today) return "Heute";
  const toUtc = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const diff = Math.round((toUtc(date) - toUtc(today)) / 86_400_000);
  if (diff === 1) return "Morgen";
  const weekday = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(toUtc(date)).getUTCDay()];
  return `${weekday} ${date.slice(8, 10)}.${date.slice(5, 7)}.`;
}

/** Stored place, or null if missing/broken. */
export function parseStoredPlace(raw: string | null): Place | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    if (typeof p?.name !== "string" || !isNum(p.latitude) || !isNum(p.longitude)) return null;
    return { name: p.name, detail: typeof p.detail === "string" ? p.detail : "", latitude: p.latitude, longitude: p.longitude };
  } catch {
    return null;
  }
}

// Saved places ("Gemerkte Orte"): a short list of chips for quick switching.
export const WEATHER_FAVORITES_KEY = "weather.favorites";
export const MAX_FAVORITES = 8;

/** Same place if the coordinates match to about 1 km (geocoding vs. GPS jitter). */
export function samePlace(a: Pick<Place, "latitude" | "longitude">, b: Pick<Place, "latitude" | "longitude">): boolean {
  return a.latitude.toFixed(2) === b.latitude.toFixed(2) && a.longitude.toFixed(2) === b.longitude.toFixed(2);
}

export function isFavorite(favorites: Place[], place: Place): boolean {
  return favorites.some((f) => samePlace(f, place));
}

/**
 * Adds `place` at the end or removes it if it is already saved. Adding to a
 * full list (MAX_FAVORITES) drops the oldest entry.
 */
export function toggleFavorite(favorites: Place[], place: Place): Place[] {
  if (isFavorite(favorites, place)) return favorites.filter((f) => !samePlace(f, place));
  return [...favorites, place].slice(-MAX_FAVORITES);
}

/** Stored favorites; broken entries and duplicates are dropped. */
export function parseStoredFavorites(raw: string | null): Place[] {
  if (!raw) return [];
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const places: Place[] = [];
  for (const entry of list) {
    const p = parseStoredPlace(JSON.stringify(entry ?? null));
    if (p && !isFavorite(places, p)) places.push(p);
  }
  return places.slice(-MAX_FAVORITES);
}

/**
 * Saved places of this device first, then the other device's ones that are
 * new here, up to MAX_FAVORITES. `skipped` counts new places that did not fit.
 */
export function mergeFavorites(current: Place[], incoming: Place[]): { places: Place[]; added: number; skipped: number } {
  const places = [...current];
  let added = 0;
  let skipped = 0;
  for (const place of incoming) {
    if (isFavorite(places, place)) continue;
    if (places.length >= MAX_FAVORITES) skipped++;
    else {
      places.push(place);
      added++;
    }
  }
  return { places, added, skipped };
}
