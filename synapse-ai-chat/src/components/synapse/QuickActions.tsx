import { motion } from "framer-motion";
import { Image, ListChecks, FileText, PenLine, Lightbulb } from "lucide-react";

const actions = [
  { label: "Create image", icon: Image, prompt: "Create an image of " },
  { label: "Make a plan", icon: ListChecks, prompt: "Help me make a detailed plan for " },
  { label: "Summarize text", icon: FileText, prompt: "Summarize the following text:\n\n" },
  { label: "Help me write", icon: PenLine, prompt: "Help me write " },
  { label: "Brainstorm", icon: Lightbulb, prompt: "Brainstorm ideas for " },
];

interface QuickActionsProps {
  onSelect?: (prompt: string) => void;
}

export default function QuickActions({ onSelect }: QuickActionsProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4, duration: 0.4 }}
      className="flex flex-wrap gap-2"
    >
      {actions.map((action, i) => (
        <motion.button
          key={action.label}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4 + i * 0.06, duration: 0.3 }}
          whileHover={{ scale: 1.05, y: -1 }}
          onClick={() => onSelect?.(action.prompt)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-card text-xs text-muted-foreground hover:text-foreground hover:border-primary/30 transition-colors"
        >
          <action.icon size={13} />
          <span>{action.label}</span>
        </motion.button>
      ))}
    </motion.div>
  );
}
