import { describe, expect, it } from "vitest";
import {
  dayLabel,
  describeWeather,
  forecastUrl,
  geocodeUrl,
  parseForecast,
  parsePlaces,
  parseStoredPlace,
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
