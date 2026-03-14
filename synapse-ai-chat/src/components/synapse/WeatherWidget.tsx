import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Cloud, Sun, CloudRain, Snowflake, Wind, Droplets, MapPin, Search, Clock, Thermometer, CloudLightning, Loader2, AlertCircle, Moon } from "lucide-react";

const WEATHER_KEY = "synapse-weather-location-v4";

interface WeatherData {
  city: string;
  country: string;
  temp: number;
  feelsLike: number;
  condition: string;
  humidity: number;
  wind: number;
  icon: string;
  isDay: boolean;
  timezone: string;
  high: number;
  low: number;
}

const WeatherIcon = ({ type, isDay, size = 32 }: { type: string; isDay: boolean; size?: number }) => {
  if (!isDay && type === "sun") {
    return <Moon size={size} className="text-indigo-300" />;
  }
  
  switch (type) {
    case "sun": return <Sun size={size} className="text-amber-400" />;
    case "rain": return <CloudRain size={size} className="text-blue-400" />;
    case "snow": return <Snowflake size={size} className="text-sky-300" />;
    case "wind": return <Wind size={size} className="text-muted-foreground" />;
    case "storm": return <CloudLightning size={size} className="text-yellow-400" />;
    case "cloud": return <Cloud size={size} className="text-foreground/70" />;
    default: return <Cloud size={size} className="text-foreground/70" />;
  }
};

function mapWmoToIcon(code: number): string {
  if (code === 0) return "sun";
  if (code <= 3) return "cloud";
  if (code <= 48) return "cloud";
  if (code <= 67) return "rain";
  if (code <= 77) return "snow";
  if (code <= 82) return "rain";
  if (code <= 86) return "snow";
  if (code <= 99) return "storm";
  return "cloud";
}

function mapWmoToCondition(code: number): string {
  const mapping: Record<number, string> = {
    0: "Clear Sky",
    1: "Mainly Clear", 2: "Partly Cloudy", 3: "Overcast",
    45: "Foggy", 48: "Fog",
    51: "Light Drizzle", 53: "Moderate Drizzle", 55: "Dense Drizzle",
    61: "Slight Rain", 63: "Moderate Rain", 65: "Heavy Rain",
    71: "Slight Snow", 73: "Moderate Snow", 75: "Heavy Snow",
    80: "Slight Rain Showers", 81: "Moderate Rain Showers", 82: "Violent Rain Showers",
    95: "Thunderstorm", 96: "Thunderstorm with Hail", 99: "Thunderstorm with Heavy Hail"
  };
  return mapping[code] || "Unknown";
}

export default function WeatherWidget() {
  const [locationName, setLocationName] = useState(() => {
    try { return localStorage.getItem(WEATHER_KEY) || "Mumbai"; } catch { return "Mumbai"; }
  });
  
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [currentTime, setCurrentTime] = useState("");
  const [currentDate, setCurrentDate] = useState("");

  const fetchWeather = async (query: string) => {
    setLoading(true);
    setError(null);
    try {
      // 1. Geocoding
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
      const geoResp = await fetch(geoUrl);
      const geoData = await geoResp.json();
      
      if (!geoData.results || geoData.results.length === 0) {
        throw new Error("City not found");
      }
      
      const { latitude, longitude, name, country, timezone } = geoData.results[0];

      // 2. Forecast
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min&timezone=auto`;
      const weatherResp = await fetch(weatherUrl);
      if (!weatherResp.ok) throw new Error("Weather service error");
      const data = await weatherResp.json();

      setWeather({
        city: name,
        country: country || "",
        temp: Math.round(data.current.temperature_2m),
        feelsLike: Math.round(data.current.apparent_temperature),
        condition: mapWmoToCondition(data.current.weather_code),
        humidity: data.current.relative_humidity_2m,
        wind: Math.round(data.current.wind_speed_10m),
        icon: mapWmoToIcon(data.current.weather_code),
        isDay: data.current.is_day === 1,
        timezone: data.timezone,
        high: Math.round(data.daily.temperature_2m_max[0]),
        low: Math.round(data.daily.temperature_2m_min[0]),
      });
      
      setLocationName(query);
      localStorage.setItem(WEATHER_KEY, query);
    } catch (err: any) {
      setError(err.message || "Failed to load weather");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWeather(locationName);
  }, []);

  useEffect(() => {
    if (!weather) return;
    const update = () => {
      try {
        const options = { timeZone: weather.timezone };
        setCurrentTime(new Date().toLocaleTimeString("en-US", { ...options, hour: "2-digit", minute: "2-digit", hour12: true }));
        setCurrentDate(new Date().toLocaleDateString("en-US", { ...options, weekday: "long", month: "short", day: "numeric" }));
      } catch (e) {
        setCurrentTime(new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }));
        setCurrentDate(new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }));
      }
    };
    update();
    const interval = setInterval(update, 10000);
    return () => clearInterval(interval);
  }, [weather?.timezone]);

  const handleSearch = () => {
    const query = searchValue.trim();
    if (!query) return;
    fetchWeather(query);
    setSearchOpen(false);
    setSearchValue("");
  };

  const quickCities = ["Mumbai", "London", "New York", "Tokyo", "Dubai", "Paris"];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5, duration: 0.4 }}
      className="glass-card rounded-2xl p-4 relative overflow-hidden min-h-[140px]"
    >
      <button
        onClick={() => setSearchOpen(!searchOpen)}
        className="absolute top-3 right-3 z-10 p-1.5 rounded-lg hover:bg-secondary/50 transition-colors text-muted-foreground hover:text-foreground"
      >
        <Search size={13} />
      </button>

      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-3"
          >
            <div className="flex gap-1.5">
              <input
                autoFocus
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder="Search city (e.g. Mumbai, Berlin)..."
                className="flex-1 bg-secondary/40 rounded-lg px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground outline-none border border-border/30"
              />
              <button onClick={handleSearch} className="px-2.5 py-1.5 rounded-lg bg-primary/20 text-primary text-xs font-medium hover:bg-primary/30 transition-colors">
                Go
              </button>
            </div>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {quickCities.map((c) => (
                <button
                  key={c}
                  onClick={() => fetchWeather(c)}
                  className={`px-2 py-0.5 rounded-full text-[10px] transition-colors ${
                    locationName === c
                      ? "bg-primary/20 text-primary"
                      : "bg-secondary/30 text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {loading && !weather ? (
        <div className="flex flex-col items-center justify-center h-20 gap-2">
          <Loader2 size={20} className="text-primary animate-spin" />
          <span className="text-[10px] text-muted-foreground">Updating weather...</span>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center h-20 gap-2 text-destructive px-4 text-center">
          <AlertCircle size={20} />
          <span className="text-[10px]">{error}</span>
          <button onClick={() => fetchWeather(locationName)} className="text-[10px] underline mt-1">Retry</button>
        </div>
      ) : weather && (
        <div className="flex items-start gap-4">
          <div className="flex flex-col items-center gap-1">
            <div className="w-16 h-16 rounded-xl bg-secondary/30 flex items-center justify-center">
              <WeatherIcon type={weather.icon} isDay={weather.isDay} />
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              <MapPin size={11} className="text-muted-foreground flex-shrink-0" />
              <span className="text-[11px] text-muted-foreground truncate">{weather.city}, {weather.country}</span>
            </div>
            <div className="flex items-baseline gap-2 mb-1">
              <span className="text-3xl font-bold text-foreground">{weather.temp}°C</span>
              <span className="text-xs text-muted-foreground whitespace-nowrap">{weather.condition}</span>
            </div>
            <div className="text-[11px] text-muted-foreground mb-1.5">
              H: {weather.high}° L: {weather.low}°
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap">
              <span className="flex items-center gap-1"><Thermometer size={10} /> Feels {weather.feelsLike}°</span>
              <span className="flex items-center gap-1"><Droplets size={10} /> {weather.humidity}%</span>
              <span className="flex items-center gap-1"><Wind size={10} /> {weather.wind} km/h</span>
            </div>
          </div>

          <div className="text-right flex-shrink-0">
            <div className="flex items-center gap-1 justify-end mb-0.5">
              <Clock size={11} className="text-muted-foreground" />
              <span className="text-sm font-semibold text-foreground">{currentTime}</span>
            </div>
            <span className="text-[10px] text-muted-foreground leading-tight block">{currentDate}</span>
          </div>
        </div>
      )}
    </motion.div>
  );
}
