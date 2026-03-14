import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Brain, Trash2, Plus, Settings2, Languages, Monitor, Zap } from "lucide-react";
import { useMemory } from "@/contexts/MemoryContext";

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

export default function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  const { userSettings, updateUserSettings, addMemory, deleteMemory, clearAllMemories } = useMemory();
  const [newMemory, setNewMemory] = useState("");
  const [activeTab, setActiveTab] = useState<"general" | "memory">("general");
  const [ollamaUrlDraft, setOllamaUrlDraft] = useState(userSettings.ollamaBaseUrl || "");

  useEffect(() => {
    if (open) setOllamaUrlDraft(userSettings.ollamaBaseUrl || "");
  }, [open, userSettings.ollamaBaseUrl]);

  const handleSaveOllamaUrl = () => {
    updateUserSettings({ ollamaBaseUrl: ollamaUrlDraft.trim() });
  };

  const handleAddMemory = () => {
    if (newMemory.trim()) {
      addMemory(newMemory.trim());
      setNewMemory("");
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[520px] max-h-[85vh] glass rounded-2xl overflow-hidden flex flex-col">
              {/* Header */}
              <div className="flex items-center justify-between p-5 pb-0">
                <div className="flex items-center gap-2">
                  <Settings2 size={18} className="text-primary" />
                  <h2 className="text-base font-semibold text-foreground">Settings</h2>
                </div>
                <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary/50 transition-colors text-muted-foreground">
                  <X size={16} />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex gap-1 px-5 pt-4">
                <button
                  onClick={() => setActiveTab("general")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    activeTab === "general" ? "bg-secondary/60 text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  General
                </button>
                <button
                  onClick={() => setActiveTab("memory")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                    activeTab === "memory" ? "bg-secondary/60 text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Brain size={13} />
                  Memory & Context
                </button>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {activeTab === "general" && (
                  <>
                    {/* Display Name */}
                    <section>
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Display Name</label>
                      <input
                        value={userSettings.displayName}
                        onChange={(e) => updateUserSettings({ displayName: e.target.value })}
                        className="w-full bg-secondary/30 rounded-xl px-3 py-2.5 text-sm text-foreground outline-none border border-border/30 focus:border-primary/40 transition-colors"
                      />
                    </section>

                    {/* Language */}
                    <section>
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Language</label>
                      <select
                        value={userSettings.language}
                        onChange={(e) => updateUserSettings({ language: e.target.value })}
                        className="w-full bg-secondary/30 rounded-xl px-3 py-2.5 text-sm text-foreground outline-none border border-border/30"
                      >
                        <option value="English">English</option>
                        <option value="Hindi">Hindi</option>
                        <option value="Spanish">Spanish</option>
                        <option value="French">French</option>
                        <option value="German">German</option>
                        <option value="Arabic">Arabic</option>
                        <option value="Chinese">Chinese</option>
                        <option value="Japanese">Japanese</option>
                      </select>
                    </section>

                    {/* Stream Responses */}
                    <section className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-medium text-foreground">Stream Responses</h3>
                        <p className="text-[11px] text-muted-foreground">See responses as they generate</p>
                      </div>
                      <ToggleSwitch
                        checked={userSettings.streamResponses}
                        onChange={(v) => updateUserSettings({ streamResponses: v })}
                      />
                    </section>

                    {/* Emoji Mode */}
                    <section className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-medium text-foreground">Emoji Mode</h3>
                        <p className="text-[11px] text-muted-foreground">AI uses emojis and follows emoji requests</p>
                      </div>
                      <ToggleSwitch
                        checked={userSettings.emojiMode}
                        onChange={(v) => updateUserSettings({ emojiMode: v })}
                      />
                    </section>

                    {/* Show Code Blocks */}
                    <section className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-medium text-foreground">Show Code Blocks</h3>
                        <p className="text-[11px] text-muted-foreground">Render code with syntax highlighting</p>
                      </div>
                      <ToggleSwitch
                        checked={userSettings.showCodeBlocks}
                        onChange={(v) => updateUserSettings({ showCodeBlocks: v })}
                      />
                    </section>

                    {/* Default Model */}
                    <section>
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Default Model</label>
                      <input
                        value={userSettings.defaultModel}
                        onChange={(e) => updateUserSettings({ defaultModel: e.target.value })}
                        placeholder="e.g. llama3.2"
                        className="w-full bg-secondary/30 rounded-xl px-3 py-2.5 text-sm text-foreground outline-none border border-border/30 focus:border-primary/40 transition-colors"
                      />
                    </section>

                    {/* Ollama URL */}
                    <section>
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Ollama Server URL (Optional)</label>
                      <input
                        type="text"
                        inputMode="url"
                        autoComplete="off"
                        spellCheck={false}
                        value={ollamaUrlDraft}
                        onChange={(e) => setOllamaUrlDraft(e.target.value)}
                        onBlur={handleSaveOllamaUrl}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            handleSaveOllamaUrl();
                            (e.target as HTMLInputElement).blur();
                          }
                        }}
                        placeholder="http://192.168.1.10:11434"
                        className="w-full bg-secondary/30 rounded-xl px-3 py-2.5 text-sm text-foreground outline-none border border-border/30 focus:border-primary/40 transition-colors"
                      />
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSaveOllamaUrl}
                          className="px-2.5 py-1 rounded-lg bg-primary/20 hover:bg-primary/30 text-primary text-[11px] font-medium transition-colors"
                        >
                          Save URL
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOllamaUrlDraft("");
                            updateUserSettings({ ollamaBaseUrl: "" });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-secondary/50 hover:bg-secondary/70 text-muted-foreground text-[11px] font-medium transition-colors"
                        >
                          Clear
                        </button>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1.5">
                        For mobile/LAN, set your computer IP + port 11434 and restart chat if needed.
                      </p>
                    </section>
                  </>
                )}

                {activeTab === "memory" && (
                  <>
                    {/* Memory Toggle */}
                    <section className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-medium text-foreground">Memory</h3>
                        <p className="text-[11px] text-muted-foreground">Synapse remembers context across all chats and sessions</p>
                      </div>
                      <ToggleSwitch
                        checked={userSettings.memoryEnabled}
                        onChange={(v) => updateUserSettings({ memoryEnabled: v })}
                      />
                    </section>

                    {/* Info */}
                    <div className="glass-card rounded-xl p-3 flex items-start gap-2.5">
                      <Brain size={16} className="text-primary mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs text-foreground font-medium mb-0.5">How Memory Works</p>
                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                          Add facts, preferences, or instructions below. Synapse will include them in every conversation, even after you close the browser or restart.
                        </p>
                      </div>
                    </div>

                    {/* Add Memory */}
                    <section>
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Add Memory</label>
                      <div className="flex gap-2">
                        <input
                          value={newMemory}
                          onChange={(e) => setNewMemory(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleAddMemory()}
                          placeholder="e.g. I'm a software engineer who uses React..."
                          className="flex-1 bg-secondary/30 rounded-xl px-3 py-2.5 text-sm text-foreground outline-none border border-border/30 focus:border-primary/40 transition-colors"
                        />
                        <button
                          onClick={handleAddMemory}
                          disabled={!newMemory.trim()}
                          className="px-3 py-2 rounded-xl bg-primary/20 hover:bg-primary/30 text-primary text-xs font-medium transition-colors disabled:opacity-40"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </section>

                    {/* Memory List */}
                    <section>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                          Saved Memories ({userSettings.memories.length})
                        </span>
                        {userSettings.memories.length > 0 && (
                          <button
                            onClick={clearAllMemories}
                            className="text-[11px] text-destructive hover:text-destructive/80 transition-colors"
                          >
                            Clear All
                          </button>
                        )}
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {userSettings.memories.length === 0 ? (
                          <p className="text-xs text-muted-foreground text-center py-4">No memories saved yet</p>
                        ) : (
                          userSettings.memories.map((mem) => (
                            <motion.div
                              key={mem.id}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -10 }}
                              className="flex items-start gap-2 px-3 py-2 rounded-xl bg-secondary/20 group"
                            >
                              <Brain size={12} className="text-primary mt-0.5 flex-shrink-0" />
                              <span className="text-xs text-foreground flex-1">{mem.content}</span>
                              <button
                                onClick={() => deleteMemory(mem.id)}
                                className="p-0.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-all"
                              >
                                <Trash2 size={11} />
                              </button>
                            </motion.div>
                          ))
                        )}
                      </div>
                    </section>
                  </>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 p-5 pt-3 border-t border-border/20">
                <button onClick={onClose} className="px-5 py-2 rounded-xl bg-secondary/60 hover:bg-secondary/80 text-xs font-medium text-foreground transition-colors">
                  Done
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-[22px] rounded-full transition-colors duration-200 ${
        checked ? "bg-primary/60" : "bg-secondary/60"
      }`}
    >
      <motion.div
        className="absolute top-0.5 w-[18px] h-[18px] bg-foreground rounded-full"
        animate={{ left: checked ? 20 : 2 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
      />
    </button>
  );
}
