import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, Monitor, Sun, Moon, Sparkles, ChevronRight,
  Minus, Plus, Check, Upload, Palette
} from "lucide-react";
import { useAppearance } from "@/contexts/AppearanceContext";
import { Slider } from "@/components/ui/slider";

interface AppearancePanelProps {
  open: boolean;
  onClose: () => void;
}

const overlayColors = [
  { color: "rgba(12, 16, 22, 0.8)", preview: "#0C1016" },
  { color: "rgba(255, 255, 255, 0.7)", preview: "#FFFFFF" },
  { color: "rgba(60, 30, 60, 0.7)", preview: "#6B3A6B" },
  { color: "rgba(30, 30, 80, 0.7)", preview: "#3A3A8C" },
  { color: "rgba(20, 60, 60, 0.7)", preview: "#2A6B6B" },
  { color: "rgba(80, 40, 20, 0.7)", preview: "#8C4A2A" },
  { color: "rgba(60, 20, 40, 0.7)", preview: "#6B2A4A" },
  { color: "rgba(40, 60, 30, 0.7)", preview: "#4A6B3A" },
];

const solidColors = [
  { id: "midnight", color: "#0a0a0f", label: "Midnight" },
  { id: "charcoal", color: "#1a1a2e", label: "Charcoal" },
  { id: "slate", color: "#2d3748", label: "Slate" },
  { id: "navy", color: "#1e3a5f", label: "Navy" },
  { id: "forest", color: "#1a3c2a", label: "Forest" },
  { id: "wine", color: "#4a1942", label: "Wine" },
  { id: "chocolate", color: "#3e2723", label: "Mocha" },
  { id: "white", color: "#f8f9fa", label: "White" },
  { id: "cream", color: "#fdf6e3", label: "Cream" },
  { id: "lavender", color: "#e8e0f0", label: "Lavender" },
  { id: "sky", color: "#e0f2fe", label: "Sky" },
  { id: "mint", color: "#d1fae5", label: "Mint" },
  { id: "rose", color: "#ffe4e6", label: "Rose" },
  { id: "sand", color: "#f5f0e8", label: "Sand" },
  { id: "graphite", color: "#374151", label: "Graphite" },
  { id: "ocean", color: "#0c4a6e", label: "Ocean" },
];

const landscapes = [
  { id: "default", src: "/bg-landscape.jpg" },
  { id: "l1", src: "/wallpapers/landscape-1.jpg" },
  { id: "l2", src: "/wallpapers/landscape-2.jpg" },
  { id: "l3", src: "/wallpapers/landscape-3.jpg" },
  { id: "l4", src: "/wallpapers/landscape-4.jpg" },
];

const abstracts = [
  { id: "a1", src: "/wallpapers/abstract-1.jpg" },
  { id: "a2", src: "/wallpapers/abstract-2.jpg" },
  { id: "a3", src: "/wallpapers/abstract-3.jpg" },
  { id: "a4", src: "/wallpapers/abstract-4.jpg" },
];

const fontSizes = ["Small", "Medium", "Large"];

const themes = [
  { id: "system" as const, label: "System", icon: Monitor },
  { id: "light" as const, label: "Light", icon: Sun },
  { id: "dark" as const, label: "Dark", icon: Moon },
];

export default function AppearancePanel({ open, onClose }: AppearancePanelProps) {
  const { settings, updateSettings } = useAppearance();
  const [localSettings, setLocalSettings] = useState(settings);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const update = (partial: Partial<typeof localSettings>) => {
    const next = { ...localSettings, ...partial };
    setLocalSettings(next);
    updateSettings(partial);
  };

  const handleSave = () => {
    updateSettings(localSettings);
    onClose();
  };

  const handleCancel = () => {
    onClose();
  };

  const handleBackgroundUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      update({ backgroundImage: dataUrl });
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const isSolidColor = localSettings.backgroundImage.startsWith("solid:");

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleCancel}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="w-full max-w-[480px] max-h-[85vh] glass rounded-2xl overflow-hidden flex flex-col">
              {/* Header */}
              <div className="flex items-center justify-between p-5 pb-0">
                <div className="flex items-center gap-2">
                  <Sparkles size={18} className="text-primary" />
                  <h2 className="text-base font-semibold text-foreground">Appearance</h2>
                </div>
                <button onClick={handleCancel} className="p-1.5 rounded-lg hover:bg-secondary/50 transition-colors text-muted-foreground">
                  <X size={16} />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-5 space-y-6">
                {/* Theme tabs */}
                <div className="flex rounded-xl bg-secondary/30 p-1">
                  {themes.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => update({ theme: t.id })}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-all ${
                        localSettings.theme === t.id
                          ? "bg-secondary/60 text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <t.icon size={13} />
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>

                {/* Background Section */}
                <section>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-sm font-medium text-foreground">Background</h3>
                      <p className="text-[11px] text-muted-foreground">Customize your background</p>
                    </div>
                    <ToggleSwitch
                      checked={localSettings.backgroundEnabled}
                      onChange={(v) => update({ backgroundEnabled: v })}
                    />
                  </div>

                  {localSettings.backgroundEnabled && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-4"
                    >
                      <div className="flex gap-3">
                        <div className="w-28 h-20 rounded-xl overflow-hidden border border-border/30 flex-shrink-0">
                          {isSolidColor ? (
                            <div className="w-full h-full" style={{ backgroundColor: localSettings.backgroundImage.replace("solid:", "") }} />
                          ) : (
                            <img src={localSettings.backgroundImage} alt="Current background" className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="space-y-2.5 flex-1">
                          {/* Upload */}
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">Custom background</span>
                            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleBackgroundUpload} />
                            <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-secondary/40 hover:bg-secondary/60 text-xs text-muted-foreground transition-colors">
                              <Upload size={11} />
                              Upload
                            </button>
                          </div>

                          {/* Overlay */}
                          {!isSolidColor && (
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-muted-foreground">Overlay</span>
                              <div className="flex items-center gap-1">
                                {overlayColors.map((oc) => (
                                  <button
                                    key={oc.color}
                                    onClick={() => update({ overlayColor: oc.color })}
                                    className="w-5 h-5 rounded-full transition-transform hover:scale-110 flex items-center justify-center"
                                    style={{ backgroundColor: oc.preview }}
                                  >
                                    {localSettings.overlayColor === oc.color && (
                                      <Check size={10} className={oc.preview === "#FFFFFF" ? "text-black" : "text-white"} />
                                    )}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Blur Slider */}
                          {!isSolidColor && (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-muted-foreground">Blur</span>
                                <span className="text-[10px] text-muted-foreground">{localSettings.blurAmount}px</span>
                              </div>
                              <Slider
                                value={[localSettings.blurAmount]}
                                onValueChange={([v]) => update({ blurEnabled: v > 0, blurAmount: v })}
                                min={0}
                                max={20}
                                step={1}
                                className="w-full"
                              />
                            </div>
                          )}

                          {/* Apply to all */}
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">Apply to all</span>
                            <ToggleSwitch checked={localSettings.applyToAll} onChange={(v) => update({ applyToAll: v })} small />
                          </div>
                        </div>
                      </div>

                      {/* Solid Colors */}
                      <div>
                        <div className="flex items-center gap-1.5 mb-2">
                          <Palette size={12} className="text-muted-foreground" />
                          <span className="text-xs font-medium text-foreground">Solid Colors</span>
                        </div>
                        <div className="grid grid-cols-8 gap-1.5">
                          {solidColors.map((sc) => {
                            const isSelected = localSettings.backgroundImage === `solid:${sc.color}`;
                            const isLight = ["#f8f9fa", "#fdf6e3", "#e8e0f0", "#e0f2fe", "#d1fae5", "#ffe4e6", "#f5f0e8"].includes(sc.color);
                            return (
                              <button
                                key={sc.id}
                                onClick={() => update({ backgroundImage: `solid:${sc.color}` })}
                                title={sc.label}
                                className={`w-full aspect-square rounded-lg transition-all duration-200 flex items-center justify-center ${
                                  isSelected
                                    ? "ring-2 ring-primary ring-offset-1 ring-offset-background scale-110"
                                    : "hover:scale-105 hover:ring-1 hover:ring-muted-foreground/40"
                                }`}
                                style={{ backgroundColor: sc.color }}
                              >
                                {isSelected && <Check size={10} className={isLight ? "text-black" : "text-white"} />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Landscape wallpapers */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-medium text-foreground">Landscape</span>
                          <button className="flex items-center gap-0.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors">
                            View All <ChevronRight size={12} />
                          </button>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {landscapes.slice(0, 4).map((wp) => (
                            <button
                              key={wp.id}
                              onClick={() => update({ backgroundImage: wp.src })}
                              className={`h-16 rounded-xl overflow-hidden transition-all duration-200 ${
                                localSettings.backgroundImage === wp.src
                                  ? "ring-2 ring-primary ring-offset-1 ring-offset-background"
                                  : "hover:ring-1 hover:ring-muted-foreground/40"
                              }`}
                            >
                              <img src={wp.src} alt="" className="w-full h-full object-cover" />
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Abstract wallpapers */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-medium text-foreground">Abstract</span>
                          <button className="flex items-center gap-0.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors">
                            View All <ChevronRight size={12} />
                          </button>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {abstracts.map((wp) => (
                            <button
                              key={wp.id}
                              onClick={() => update({ backgroundImage: wp.src })}
                              className={`h-16 rounded-xl overflow-hidden transition-all duration-200 ${
                                localSettings.backgroundImage === wp.src
                                  ? "ring-2 ring-primary ring-offset-1 ring-offset-background"
                                  : "hover:ring-1 hover:ring-muted-foreground/40"
                              }`}
                            >
                              <img src={wp.src} alt="" className="w-full h-full object-cover" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </section>

                {/* Chat Color */}
                <section>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-medium text-foreground">Chat Color</h3>
                      <p className="text-[11px] text-muted-foreground">Customize your chat</p>
                    </div>
                    <ToggleSwitch checked={localSettings.chatColorEnabled} onChange={(v) => update({ chatColorEnabled: v })} />
                  </div>
                </section>

                {/* Font Size */}
                <section>
                  <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Font Size</h3>
                  <div className="flex items-center gap-3 glass-card rounded-xl p-3">
                    <button
                      onClick={() => update({ fontSize: Math.max(0, localSettings.fontSize - 1) })}
                      className="p-1.5 rounded-lg hover:bg-secondary/50 transition-colors text-muted-foreground disabled:opacity-30"
                      disabled={localSettings.fontSize === 0}
                    >
                      <Minus size={14} />
                    </button>
                    <div className="flex-1 flex items-center justify-between px-1">
                      {fontSizes.map((size, i) => (
                        <button
                          key={size}
                          onClick={() => update({ fontSize: i })}
                          className={`text-xs transition-colors ${
                            localSettings.fontSize === i ? "text-foreground font-medium" : "text-muted-foreground"
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => update({ fontSize: Math.min(2, localSettings.fontSize + 1) })}
                      className="p-1.5 rounded-lg hover:bg-secondary/50 transition-colors text-muted-foreground disabled:opacity-30"
                      disabled={localSettings.fontSize === 2}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <div className="mt-2 h-1 rounded-full bg-secondary/40 overflow-hidden">
                    <motion.div
                      className="h-full bg-primary/60 rounded-full"
                      animate={{ width: `${((localSettings.fontSize + 1) / 3) * 100}%` }}
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    />
                  </div>
                </section>

                {/* Chat Style */}
                <section>
                  <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Chat Style</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => update({ chatStyle: "rounded" })}
                      className={`p-3 rounded-xl transition-all duration-200 flex flex-col items-center gap-2 ${
                        localSettings.chatStyle === "rounded"
                          ? "glass-card border-primary/40 text-foreground"
                          : "hover:bg-secondary/30 text-muted-foreground"
                      }`}
                    >
                      <div className="w-full space-y-1.5">
                        <div className="w-3/4 h-2.5 rounded-full bg-primary/30" />
                        <div className="w-1/2 h-2.5 rounded-full bg-secondary/50 ml-auto" />
                      </div>
                      <span className="text-[11px] font-medium">Rounded</span>
                    </button>
                    <button
                      onClick={() => update({ chatStyle: "sharp" })}
                      className={`p-3 rounded-xl transition-all duration-200 flex flex-col items-center gap-2 ${
                        localSettings.chatStyle === "sharp"
                          ? "glass-card border-primary/40 text-foreground"
                          : "hover:bg-secondary/30 text-muted-foreground"
                      }`}
                    >
                      <div className="w-full space-y-1.5">
                        <div className="w-3/4 h-2.5 rounded-sm bg-primary/30" />
                        <div className="w-1/2 h-2.5 rounded-sm bg-secondary/50 ml-auto" />
                      </div>
                      <span className="text-[11px] font-medium">Sharp</span>
                    </button>
                  </div>
                </section>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 p-5 pt-3 border-t border-border/20">
                <button onClick={handleCancel} className="px-4 py-2 rounded-xl text-xs text-muted-foreground hover:text-foreground transition-colors">
                  Cancel
                </button>
                <button onClick={handleSave} className="px-5 py-2 rounded-xl bg-secondary/60 hover:bg-secondary/80 text-xs font-medium text-foreground transition-colors">
                  Save changes
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function ToggleSwitch({
  checked,
  onChange,
  small = false,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  small?: boolean;
}) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`relative rounded-full transition-colors duration-200 ${
        checked ? "bg-primary/60" : "bg-secondary/60"
      } ${small ? "w-8 h-[18px]" : "w-10 h-[22px]"}`}
    >
      <motion.div
        className={`absolute top-0.5 bg-foreground rounded-full ${small ? "w-3.5 h-3.5" : "w-[18px] h-[18px]"}`}
        animate={{ left: checked ? (small ? 16 : 20) : 2 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
      />
    </button>
  );
}