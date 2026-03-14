import React, { createContext, useContext, useState, useCallback, useEffect } from "react";

const MEMORY_KEY = "synapse-memory";
const SETTINGS_KEY = "synapse-settings";

export interface MemoryItem {
  id: string;
  content: string;
  createdAt: string;
}

export interface UserSettings {
  displayName: string;
  memoryEnabled: boolean;
  streamResponses: boolean;
  showCodeBlocks: boolean;
  emojiMode: boolean;
  defaultModel: string;
  ollamaBaseUrl: string;
  language: string;
  memories: MemoryItem[];
}

const defaultSettings: UserSettings = {
  displayName: "Manav Patel",
  memoryEnabled: true,
  streamResponses: true,
  showCodeBlocks: true,
  emojiMode: false,
  defaultModel: "llama3.2",
  ollamaBaseUrl: "",
  language: "English",
  memories: [],
};

function loadUserSettings(): UserSettings {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved) return { ...defaultSettings, ...JSON.parse(saved) };
  } catch {}
  return defaultSettings;
}

function saveUserSettings(settings: UserSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
}

interface MemoryContextType {
  userSettings: UserSettings;
  updateUserSettings: (partial: Partial<UserSettings>) => void;
  addMemory: (content: string) => void;
  deleteMemory: (id: string) => void;
  clearAllMemories: () => void;
  getMemoryPrompt: () => string;
}

const MemoryContext = createContext<MemoryContextType>({
  userSettings: defaultSettings,
  updateUserSettings: () => {},
  addMemory: () => {},
  deleteMemory: () => {},
  clearAllMemories: () => {},
  getMemoryPrompt: () => "",
});

export function MemoryProvider({ children }: { children: React.ReactNode }) {
  const [userSettings, setUserSettings] = useState<UserSettings>(loadUserSettings);

  useEffect(() => {
    saveUserSettings(userSettings);
  }, [userSettings]);

  const updateUserSettings = useCallback((partial: Partial<UserSettings>) => {
    setUserSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const addMemory = useCallback((content: string) => {
    setUserSettings((prev) => ({
      ...prev,
      memories: [
        { id: `mem-${Date.now()}`, content, createdAt: new Date().toISOString() },
        ...prev.memories,
      ],
    }));
  }, []);

  const deleteMemory = useCallback((id: string) => {
    setUserSettings((prev) => ({
      ...prev,
      memories: prev.memories.filter((m) => m.id !== id),
    }));
  }, []);

  const clearAllMemories = useCallback(() => {
    setUserSettings((prev) => ({ ...prev, memories: [] }));
  }, []);

  const getMemoryPrompt = useCallback(() => {
    let prompt = "";
    if (userSettings.memoryEnabled && userSettings.memories.length > 0) {
      const memoryText = userSettings.memories.map((m) => `- ${m.content}`).join("\n");
      prompt += `\n\nUser memories/context (always remember these):\n${memoryText}`;
    }
    
    prompt += `\n\nUser's name: ${userSettings.displayName}`;

    if (userSettings.emojiMode) {
      prompt += "\n\nEMOJI MODE: Enabled. Use relevant and expressive emojis throughout your response to make it more engaging and friendly. When requested for a specific emoji, provide it prominently.";
    }

    return prompt;
  }, [userSettings]);

  return (
    <MemoryContext.Provider value={{ userSettings, updateUserSettings, addMemory, deleteMemory, clearAllMemories, getMemoryPrompt }}>
      {children}
    </MemoryContext.Provider>
  );
}

export function useMemory() {
  return useContext(MemoryContext);
}
