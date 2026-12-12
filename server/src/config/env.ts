import "dotenv/config";

const read = (key: string, fallback = ""): string => {
  const value = process.env[key];
  return value === undefined || value === "" ? fallback : value;
};

const boundedInteger = (key: string, fallback: number, min: number, max: number): number => {
  const value = Number(read(key, String(fallback)));
  return Number.isSafeInteger(value) ? Math.min(max, Math.max(min, value)) : fallback;
};

export const config = {
  name: "ConnectED",
  port: Number(read("PORT", "8000")),
  databaseUrl: read("DATABASE_URL", "mongodb://127.0.0.1:27017/connected"),
  jwtSecret: read("JWT_SECRET", "connect-ed-local-dev-secret"),
  jwtExpiresIn: read("JWT_EXPIRES_IN", "7d"),
  publicUrl: read("PUBLIC_URL", ""),
  clientOrigins: read("CLIENT_ORIGINS", "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  groqApiKey: read("GROQ_API_KEY"),
  groqModel: read("GROQ_MODEL", "openai/gpt-oss-120b"),
  aiRequestsPerMinute: boundedInteger("AI_REQUESTS_PER_MINUTE", 10, 1, 1000),
  aiMaxInputChars: boundedInteger("AI_MAX_INPUT_CHARS", 4000, 500, 8000),
  aiMaxOutputTokens: boundedInteger("AI_MAX_OUTPUT_TOKENS", 1200, 256, 8192),

  /**
   * Freshness thresholds (seconds) for a bus' `lastLocationAt`, mirrored to
   * the client so markers never claim LIVE for data the server has not
   * actually received recently. Override with FRESH_/DELAYED_/STALE_/OFFLINE_
   * LOCATION_SECONDS.
   */
  locationFreshSeconds: Number(read("FRESH_LOCATION_SECONDS", "15")),
  locationDelayedSeconds: Number(read("DELAYED_LOCATION_SECONDS", "60")),
  locationStaleSeconds: Number(read("STALE_LOCATION_SECONDS", "300")),

  /** Demo GPS requires explicit opt-in; real phone fixes are the default. */
  fleetSimulationEnabled: read("FLEET_SIMULATION_ENABLED", "false") === "true",
  fleetSimulationTickSeconds: Number(read("FLEET_SIMULATION_TICK_SECONDS", "4")),

  /**
   * OpenStreetMap-compatible raster tiles. No API key is required for OSM;
   * if a keyed provider (MapTiler, Mapbox, ...) is used, put the key in the
   * environment rather than in source.
   */
  mapTileUrl: read(
    "MAP_TILE_URL",
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
  ),
  mapTileAttribution: read(
    "MAP_TILE_ATTRIBUTION",
    "&copy; OpenStreetMap contributors"
  ),
  /** Fallback map centre (Almaty) used only when no bus has a location yet. */
  mapCenterLatitude: Number(read("MAP_CENTER_LATITUDE", "43.2410")),
  mapCenterLongitude: Number(read("MAP_CENTER_LONGITUDE", "76.8930")),
  mapDefaultZoom: Number(read("MAP_DEFAULT_ZOOM", "13")),
};

if (process.env.NODE_ENV === "production") {
  if (config.jwtSecret.length < 32 || /change_this|placeholder|local-dev-secret|replace_with/i.test(config.jwtSecret)) throw new Error("A strong JWT_SECRET is required");
  if (!config.clientOrigins.length) throw new Error("CLIENT_ORIGINS is required");
  if (config.fleetSimulationEnabled) throw new Error("Fleet simulation must be disabled in production");
}
export default config;
