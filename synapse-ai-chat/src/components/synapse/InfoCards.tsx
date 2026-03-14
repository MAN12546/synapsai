import { motion } from "framer-motion";
import { Cloud, X, Sparkles } from "lucide-react";

export default function InfoCards() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5, duration: 0.4 }}
      className="grid grid-cols-1 md:grid-cols-2 gap-3"
    >
      {/* Weather Card */}
      <div className="glass-card rounded-2xl p-4 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-teal/40 flex items-center justify-center">
          <Cloud size={24} className="text-foreground" />
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Pekanbaru</p>
          <p className="text-2xl font-bold text-foreground">32°C</p>
          <p className="text-xs text-muted-foreground">Sunny</p>
        </div>
      </div>

      {/* Feature Card */}
      <div className="glass-card rounded-2xl p-4 relative">
        <button className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors">
          <X size={14} />
        </button>
        <div className="flex items-center gap-1.5 mb-1">
          <Sparkles size={13} className="text-primary" />
          <span className="text-xs font-semibold text-primary">New</span>
        </div>
        <p className="text-sm font-medium text-foreground mb-1">Context-Aware Chat</p>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          Synapse now remembers your preferences and adapts responses based on your conversation history.
        </p>
      </div>
    </motion.div>
  );
}
