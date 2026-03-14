import { motion } from "framer-motion";
import { Image, Code, FileText, Music, Video, Globe } from "lucide-react";
import DashboardLayout from "@/components/synapse/DashboardLayout";

const capabilities = [
  { title: "Image Generation", desc: "Create stunning visuals from text prompts", icon: Image },
  { title: "Code Assistant", desc: "Write, debug, and explain code", icon: Code },
  { title: "Document Analysis", desc: "Summarize and analyze documents", icon: FileText },
  { title: "Music Composition", desc: "Generate melodies and compositions", icon: Music },
  { title: "Video Understanding", desc: "Analyze and describe video content", icon: Video },
  { title: "Web Research", desc: "Search and synthesize web information", icon: Globe },
];

const Explore = () => {
  return (
    <DashboardLayout>
      <div className="px-8 py-10 max-w-4xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-2xl font-bold text-foreground mb-2">Explore Synapse AI</h1>
          <p className="text-sm text-muted-foreground mb-8">Discover what Synapse can do for you.</p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {capabilities.map((cap, i) => (
            <motion.div
              key={cap.title}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.07 }}
              whileHover={{ y: -3, scale: 1.02 }}
              className="glass-card rounded-2xl p-5 cursor-pointer transition-all hover:border-primary/20 group"
            >
              <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center mb-3 group-hover:bg-primary/25 transition-colors">
                <cap.icon size={20} className="text-primary" />
              </div>
              <p className="text-sm font-medium text-foreground mb-1">{cap.title}</p>
              <p className="text-[11px] text-muted-foreground">{cap.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Explore;
