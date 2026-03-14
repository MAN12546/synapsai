import { useState } from "react";
import Sidebar from "./Sidebar";
import { PanelLeftOpen } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useAppearance } from "@/contexts/AppearanceContext";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isMobile = useIsMobile();
  const { settings } = useAppearance();

  const blurPx = settings.blurEnabled ? settings.blurAmount : 0;

  return (
    <div className="h-screen w-full flex overflow-hidden relative">
      {/* Background */}
      {settings.backgroundEnabled && (
        settings.backgroundImage.startsWith("solid:") ? (
          <div
            className="absolute inset-0 transition-all duration-700"
            style={{ backgroundColor: settings.backgroundImage.replace("solid:", "") }}
          />
        ) : (
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-all duration-700"
            style={{
              backgroundImage: `url('${settings.backgroundImage}')`,
              filter: blurPx > 0 ? `blur(${blurPx}px)` : "none",
              transform: "scale(1.05)",
            }}
          />
        )
      )}
      {/* Overlay */}
      <div
        className="absolute inset-0 transition-colors duration-500"
        style={{
          backgroundColor: settings.backgroundEnabled
            ? settings.overlayColor
            : "hsl(var(--background))",
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex w-full h-full">
        {!isMobile && (
          <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(true)} />
        )}

        {isMobile && (
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent side="left" className="p-0 w-[280px] border-r-0 bg-transparent">
              <Sidebar collapsed={false} onToggle={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>
        )}

        {!isMobile && (
          <AnimatePresence>
            {sidebarCollapsed && (
              <motion.button
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                onClick={() => setSidebarCollapsed(false)}
                className="absolute top-4 left-4 z-30 p-2 rounded-lg glass hover:bg-secondary/50 transition-colors text-muted-foreground"
              >
                <PanelLeftOpen size={18} />
              </motion.button>
            )}
          </AnimatePresence>
        )}

        {isMobile && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onClick={() => setMobileOpen(true)}
            className="absolute top-4 left-4 z-30 p-2 rounded-lg glass hover:bg-secondary/50 transition-colors text-muted-foreground"
          >
            <PanelLeftOpen size={18} />
          </motion.button>
        )}

        <main
          className="flex-1 overflow-y-auto transition-all duration-300"
          style={{
            fontSize: settings.fontSize === 0 ? "14px" : settings.fontSize === 1 ? "16px" : "18px",
          }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}