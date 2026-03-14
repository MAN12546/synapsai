import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppearanceProvider } from "@/contexts/AppearanceContext";
import { MemoryProvider } from "@/contexts/MemoryContext";
import Index from "./pages/Index";
import Chat from "./pages/Chat";
import Explore from "./pages/Explore";
import Web from "./pages/Web";
import WebAgent from "./pages/WebAgent";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <MemoryProvider>
      <AppearanceProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/chat/:id" element={<Chat />} />
              <Route path="/explore" element={<Explore />} />
              <Route path="/web" element={<Web />} />
              <Route path="/web-agent" element={<WebAgent />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AppearanceProvider>
    </MemoryProvider>
  </QueryClientProvider>
);

export default App;
