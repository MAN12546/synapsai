import React, { createContext, useContext, useState, useCallback, useEffect } from "react";

export interface AppearanceSettings {
  theme: "system" | "light" | "dark";
  backgroundEnabled: boolean;
  backgroundImage: string;
  overlayColor: string;
  blurEnabled: boolean;
  blurAmount: number; // 0-20
  applyToAll: boolean;
  chatColorEnabled: boolean;
  fontSize: number;
  chatStyle: "rounded" | "sharp";
}

const defaultSettings: AppearanceSettings = {
  theme: "dark",
  backgroundEnabled: true,
  backgroundImage: "/bg-landscape.jpg",
  overlayColor: "rgba(12, 16, 22, 0.8)",
  blurEnabled: true,
  blurAmount: 4,
  applyToAll: false,
  chatColorEnabled: false,
  fontSize: 1,
  chatStyle: "rounded",
};

const STORAGE_KEY = "synapse-appearance";

function loadSettings(): AppearanceSettings {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return { ...defaultSettings, ...JSON.parse(saved) };
  } catch {}
  return defaultSettings;
}

function saveSettings(settings: AppearanceSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {}
}

interface AppearanceContextType {
  settings: AppearanceSettings;
  updateSettings: (partial: Partial<AppearanceSettings>) => void;
  resetSettings: () => void;
}

const AppearanceContext = createContext<AppearanceContextType>({
  settings: defaultSettings,
  updateSettings: () => {},
  resetSettings: () => {},
});

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppearanceSettings>(loadSettings);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Apply theme class to document
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "light") {
      root.classList.add("light");
    } else if (settings.theme === "dark") {
      root.classList.remove("light");
    } else {
      // system
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      if (prefersDark) {
        root.classList.remove("light");
      } else {
        root.classList.add("light");
      }
    }
  }, [settings.theme]);

  const updateSettings = useCallback((partial: Partial<AppearanceSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(defaultSettings);
  }, []);

  return (
    <AppearanceContext.Provider value={{ settings, updateSettings, resetSettings }}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  return useContext(AppearanceContext);
}