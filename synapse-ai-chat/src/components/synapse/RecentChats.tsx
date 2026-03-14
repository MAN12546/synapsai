import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

const CHATS_KEY = "synapse-chat-history";

export interface ChatHistoryItem {
  id: string;
  title: string;
  time: string;
  icon: string;
}

export function getChatHistory(): ChatHistoryItem[] {
  try {
    const saved = localStorage.getItem(CHATS_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

export function saveChatToHistory(item: ChatHistoryItem) {
  const history = getChatHistory();
  const existing = history.findIndex((h) => h.id === item.id);
  if (existing >= 0) {
    history[existing] = item;
  } else {
    history.unshift(item);
  }
  // Keep max 50
  localStorage.setItem(CHATS_KEY, JSON.stringify(history.slice(0, 50)));
}

export function deleteChatFromHistory(chatId: string) {
  const history = getChatHistory();
  const updated = history.filter(h => h.id !== chatId);
  localStorage.setItem(CHATS_KEY, JSON.stringify(updated));
}

export default function RecentChats() {
  const navigate = useNavigate();
  const [chats, setChats] = useState<ChatHistoryItem[]>([]);

  useEffect(() => {
    setChats(getChatHistory());
  }, []);

  if (chats.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.4 }}
      >
        <p className="text-sm text-muted-foreground text-center py-4">
          No recent chats yet. Start a new conversation!
        </p>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.6, duration: 0.4 }}
    >
      <div className="flex items-center gap-1 mb-3">
        <span className="text-sm font-medium text-foreground">Your recent chats</span>
        <ChevronRight size={14} className="text-muted-foreground" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {chats.slice(0, 3).map((chat, i) => (
          <motion.button
            key={chat.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65 + i * 0.08, duration: 0.3 }}
            whileHover={{ y: -3, scale: 1.02 }}
            onClick={() => navigate(`/chat/${chat.id}`)}
            className="glass-card rounded-2xl p-4 text-left transition-all duration-200 hover:border-primary/20 group"
          >
            <div className="text-xl mb-2">{chat.icon}</div>
            <p className="text-sm font-medium text-foreground mb-1 group-hover:text-primary transition-colors">{chat.title}</p>
            <p className="text-[11px] text-muted-foreground">{chat.time}</p>
          </motion.button>
        ))}
      </div>
    </motion.div>
  );
}
