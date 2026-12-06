import { describe, expect, it } from "vitest";
import {
  dayLabel,
  describeWeather,
  forecastUrl,
  formatTemp,
  geocodeUrl,
  HOURS_AHEAD,
  parseForecast,
  parseHours,
  parseStoredUnit,
  parsePlaces,
  parseStoredPlace,
  isFavorite,
  MAX_FAVORITES,
  parseStoredFavorites,
  samePlace,
  toggleFavorite,
} from "../weather";

const forecastJson = {
  current: { temperature_2m: 3.4, apparent_temperature: -0.2, weather_code: 61, wind_speed_10m: 14.8, is_day: 1 },
  daily: {
    time: ["2026-12-05", "2026-12-06", "2026-12-07"],
    weather_code: [61, 3, 0],
    temperature_2m_max: [5.1, 4.0, 2.2],
    temperature_2m_min: [1.0, -1.5, -3.0],
    precipitation_probability_max: [80, null, 5],
  },
};

describe("urls", () => {
  it("forecast asks for current + 7 days in local time", () => {
    const url = new URL(forecastUrl({ latitude: 48.137154, longitude: 11.576124 }));
    expect(url.host).toBe("api.open-meteo.com");
    expect(url.searchParams.get("latitude")).toBe("48.1372");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.get("forecast_days")).toBe("7");
    expect(url.searchParams.get("daily")).toContain("precipitation_probability_max");
  });
  it("geocoding trims and encodes the query", () => {
    const url = new URL(geocodeUrl("  Garmisch-Partenkirchen & Co "));
    expect(url.searchParams.get("name")).toBe("Garmisch-Partenkirchen & Co");
    expect(url.searchParams.get("language")).toBe("de");
  });
});

describe("parsePlaces", () => {
  it("keeps valid results and builds the detail line", () => {
    const places = parsePlaces({
      results: [
        { name: "München", admin1: "Bayern", country: "Deutschland", latitude: 48.1, longitude: 11.6 },
        { name: "Berlin", admin1: "Berlin", country: "Deutschland", latitude: 52.5, longitude: 13.4 },
        { name: "Kaputt" },
      ],
    });
    expect(places).toEqual([
      { name: "München", detail: "Bayern, Deutschland", latitude: 48.1, longitude: 11.6 },
      { name: "Berlin", detail: "Deutschland", latitude: 52.5, longitude: 13.4 },
    ]);
  });
  it("returns [] when nothing was found", () => {
    expect(parsePlaces({ generationtime_ms: 0.3 })).toEqual([]);
    expect(parsePlaces(null)).toEqual([]);
  });
});

describe("parseForecast", () => {
  it("reads current weather and days", () => {
    const f = parseForecast(forecastJson)!;
    expect(f.current).toEqual({ temperature: 3.4, feelsLike: -0.2, code: 61, wind: 14.8, isDay: true });
    expect(f.days).toHaveLength(3);
    expect(f.days[1]).toEqual({ date: "2026-12-06", code: 3, min: -1.5, max: 4.0, rain: null });
  });
  it("drops incomplete days instead of failing", () => {
    const f = parseForecast({ ...forecastJson, daily: { ...forecastJson.daily, temperature_2m_max: [5.1, null, 2.2] } })!;
    expect(f.days.map((d) => d.date)).toEqual(["2026-12-05", "2026-12-07"]);
  });
  it("returns null for error responses", () => {
    expect(parseForecast({ error: true, reason: "Latitude must be in range" })).toBeNull();
    expect(parseForecast(null)).toBeNull();
  });
});

describe("describeWeather", () => {
  it("maps WMO codes", () => {
    expect(describeWeather(0)).toEqual({ label: "Klar", icon: "☀️" });
    expect(describeWeather(63).label).toBe("Regen");
    expect(describeWeather(99).label).toBe("Gewitter mit Hagel");
  });
  it("shows a moon at night", () => {
    expect(describeWeather(0, false).icon).toBe("🌙");
  });
  it("handles unknown codes", () => {
    expect(describeWeather(42).label).toBe("Unbekannt");
  });
});

describe("dayLabel", () => {
  it("names today, tomorrow and weekdays", () => {
    expect(dayLabel("2026-12-05", "2026-12-05")).toBe("Heute");
    expect(dayLabel("2026-12-06", "2026-12-05")).toBe("Morgen");
    expect(dayLabel("2026-12-07", "2026-12-05")).toBe("Mo 07.12.");
  });
  it("works across month and year ends", () => {
    expect(dayLabel("2027-01-01", "2026-12-31")).toBe("Morgen");
    expect(dayLabel("2027-01-02", "2026-12-31")).toBe("Sa 02.01.");
  });
});

describe("parseStoredPlace", () => {
  it("round-trips a place", () => {
    const place = { name: "Hamburg", detail: "Deutschland", latitude: 53.55, longitude: 10 };
    expect(parseStoredPlace(JSON.stringify(place))).toEqual(place);
  });
  it("ignores broken data", () => {
    expect(parseStoredPlace(null)).toBeNull();
    expect(parseStoredPlace("{")).toBeNull();
    expect(parseStoredPlace('{"name":"x"}')).toBeNull();
  });
});

describe("parseHours", () => {
  const hourly = (n: number, startDay = 5) => {
    const time = Array.from({ length: n }, (_, i) => `2026-12-${String(startDay + Math.floor(i / 24)).padStart(2, "0")}T${String(i % 24).padStart(2, "0")}:00`);
    return {
      time,
      temperature_2m: time.map((_, i) => i / 10),
      weather_code: time.map(() => 3),
      precipitation_probability: time.map((_, i) => (i === 10 ? null : i)),
      is_day: time.map((_, i) => (i % 24 >= 8 && i % 24 < 17 ? 1 : 0)),
    };
  };

  it("starts with the hour containing now and returns HOURS_AHEAD entries", () => {
    const hours = parseHours(hourly(72), "2026-12-05T09:45");
    expect(hours).toHaveLength(HOURS_AHEAD);
    expect(hours[0]).toEqual({ time: "2026-12-05T09:00", code: 3, temperature: 0.9, rain: 9, isDay: true });
    expect(hours.at(-1)!.time).toBe("2026-12-06T08:00");
    expect(hours[1].rain).toBeNull();
    expect(hours.find((h) => h.time === "2026-12-05T20:00")!.isDay).toBe(false);
  });
  it("starts at the beginning without a current time, and stops at the end of the data", () => {
    expect(parseHours(hourly(30), null)[0].time).toBe("2026-12-05T00:00");
    expect(parseHours(hourly(30), "2026-12-06T02:00")).toHaveLength(4);
  });
  it("skips broken entries and tolerates a missing block", () => {
    const h = hourly(3);
    h.temperature_2m[1] = Number.NaN;
    expect(parseHours(h, null).map((x) => x.time)).toEqual(["2026-12-05T00:00", "2026-12-05T02:00"]);
    expect(parseHours(undefined, null)).toEqual([]);
    expect(parseHours({ time: "nope" }, null)).toEqual([]);
  });
  it("parseForecast fills hours from the hourly block", () => {
    const f = parseForecast({ ...forecastJson, current: { ...forecastJson.current, time: "2026-12-05T01:30" }, hourly: hourly(48) });
    expect(f!.hours[0].time).toBe("2026-12-05T01:00");
    expect(parseForecast(forecastJson)!.hours).toEqual([]);
  });
  it("forecast url asks for hourly data", () => {
    expect(new URL(forecastUrl({ latitude: 1, longitude: 2 })).searchParams.get("hourly")).toContain("precipitation_probability");
  });
});

describe("temperature units", () => {
  it("formats Celsius and Fahrenheit, never as -0", () => {
    expect(formatTemp(4.6, "C")).toBe("5");
    expect(formatTemp(-0.4, "C")).toBe("0");
    expect(formatTemp(0, "F")).toBe("32");
    expect(formatTemp(-40, "F")).toBe("-40");
    expect(formatTemp(-17.9, "F")).toBe("0");
  });
  it("stored unit falls back to Celsius", () => {
    expect(parseStoredUnit("F")).toBe("F");
    expect(parseStoredUnit("C")).toBe("C");
    expect(parseStoredUnit(null)).toBe("C");
    expect(parseStoredUnit("kelvin")).toBe("C");
  });
});

describe("favorites", () => {
  const munich = { name: "München", detail: "Bayern", latitude: 48.137, longitude: 11.575 };
  const berlin = { name: "Berlin", detail: "", latitude: 52.52, longitude: 13.405 };

  it("samePlace tolerates small coordinate differences", () => {
    expect(samePlace(munich, { latitude: 48.1371, longitude: 11.5749 })).toBe(true);
    expect(samePlace(munich, berlin)).toBe(false);
  });
  it("toggleFavorite adds at the end and removes again", () => {
    const one = toggleFavorite([], munich);
    expect(one).toEqual([munich]);
    const two = toggleFavorite(one, berlin);
    expect(two.map((p) => p.name)).toEqual(["München", "Berlin"]);
    expect(isFavorite(two, { ...munich, name: "Mein Standort", latitude: 48.1372 })).toBe(true);
    expect(toggleFavorite(two, { ...munich, latitude: 48.1368 })).toEqual([berlin]);
  });
  it("a full list drops the oldest entry", () => {
    const full = Array.from({ length: MAX_FAVORITES }, (_, i) => ({ name: `P${i}`, detail: "", latitude: i, longitude: i }));
    const next = toggleFavorite(full, berlin);
    expect(next).toHaveLength(MAX_FAVORITES);
    expect(next[0].name).toBe("P1");
    expect(next.at(-1)).toEqual(berlin);
  });
  it("parseStoredFavorites skips broken entries and duplicates", () => {
    expect(parseStoredFavorites(null)).toEqual([]);
    expect(parseStoredFavorites("kaputt")).toEqual([]);
    expect(parseStoredFavorites('{"name":"x"}')).toEqual([]);
    const raw = JSON.stringify([munich, null, { name: "ohne Koordinaten" }, { ...munich, name: "Doppelt" }, { name: "Berlin", latitude: 52.52, longitude: 13.405 }]);
    expect(parseStoredFavorites(raw)).toEqual([munich, berlin]);
  });
});
