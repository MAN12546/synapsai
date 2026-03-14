import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Palette, Settings } from "lucide-react";
import DashboardLayout from "@/components/synapse/DashboardLayout";
import ChatInput from "@/components/synapse/ChatInput";
import QuickActions from "@/components/synapse/QuickActions";
import WeatherWidget from "@/components/synapse/WeatherWidget";
import RecentChats from "@/components/synapse/RecentChats";
import AppearancePanel from "@/components/synapse/AppearancePanel";
import { useMemory } from "@/contexts/MemoryContext";

const Index = () => {
  const [inputValue, setInputValue] = useState("");
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const navigate = useNavigate();
  const { userSettings } = useMemory();

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  const handleSubmit = (message: string) => {
    const chatId = `chat-${Date.now()}`;
    sessionStorage.setItem("synapse-pending-message", JSON.stringify({ chatId, message }));
    navigate(`/chat/${chatId}`);
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col h-full">
        {/* Top bar */}
        <div className="flex justify-end items-center gap-2 p-4 pl-14 md:pl-4">
          <button
            onClick={() => setAppearanceOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass-card text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <Palette size={14} />
            <span className="hidden sm:inline">Appearance</span>
          </button>
        </div>

        {/* Main content */}
        <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 pb-8 max-w-2xl mx-auto w-full mt-0 md:-mt-12">
          {/* Greeting */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-6 sm:mb-8"
          >
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-2">{getGreeting()}, {userSettings.displayName.split(" ")[0]}</h1>
            <p className="text-muted-foreground text-sm">How can I help you?</p>
          </motion.div>

          {/* Chat Input */}
          <div className="w-full mb-4">
            <ChatInput defaultValue={inputValue} onSubmit={handleSubmit} />
          </div>

          {/* Quick Actions */}
          <div className="w-full mb-6">
            <QuickActions onSelect={(prompt) => setInputValue(prompt)} />
          </div>

          {/* Weather Widget */}
          <div className="w-full mb-6">
            <WeatherWidget />
          </div>

          {/* Recent Chats */}
          <div className="w-full">
            <RecentChats />
          </div>
        </div>
      </div>

      <AppearancePanel open={appearanceOpen} onClose={() => setAppearanceOpen(false)} />
    </DashboardLayout>
  );
};

export default Index;
