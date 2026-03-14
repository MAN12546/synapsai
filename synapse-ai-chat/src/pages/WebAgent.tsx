import { useState, useRef, useEffect } from "react";
import DashboardLayout from "@/components/synapse/DashboardLayout";
import { 
  Play, Square, Shield, Bot, Terminal, Loader2, Globe, Activity, 
  Cpu, Zap, Search, ChevronRight, Info, AlertCircle, RefreshCw,
  Clock, CheckCircle2, XCircle, Pause, Download, Image as ImageIcon,
  History, FileText
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { io, Socket } from "socket.io-client";
import { toast } from "sonner";
import { jsPDF } from "jspdf";

interface AgentStep {
  id: string;
  timestamp: string;
  message: string;
  type: 'info' | 'action' | 'success' | 'error' | 'thinking';
  status: 'pending' | 'executing' | 'completed' | 'failed';
}

interface GalleryItem {
  image: string;
  label: string;
  timestamp: string;
}

const WebAgent = () => {
  const [goal, setGoal] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [steps, setSteps] = useState<AgentStep[]>([]);
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [activeTab, setActiveTab] = useState<'log' | 'gallery'>('log');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const newSocket = io("http://localhost:8888");
    
    newSocket.on("connect", () => {
      setConnected(true);
      toast.success("Agent brain connected");
    });

    newSocket.on("disconnect", () => {
      setConnected(false);
      toast.error("Agent brain disconnected");
    });

    newSocket.on("agent_screenshot", (data: any) => {
      setScreenshot(data.image);
      if (data.label) {
        setGallery(prev => [...prev, {
          image: data.image,
          label: data.label,
          timestamp: new Date().toLocaleTimeString()
        }].slice(-20)); // Keep last 20 significant moments
      }
    });

    newSocket.on("agent_step", (data: any) => {
      const type = data.status === 'error' ? 'error' : 
                   data.status === 'success' ? 'success' :
                   data.status === 'thinking' ? 'thinking' : 'action';
                   
      const newStep: AgentStep = {
        id: Math.random().toString(36).substr(2, 9),
        timestamp: new Date().toLocaleTimeString(),
        message: data.step,
        type: type,
        status: 'completed'
      };

      setSteps(prev => {
        const filtered = prev.filter(s => s.type !== 'thinking');
        return [...filtered, newStep];
      });

      if (data.step.includes("Mission Paused")) setIsPaused(true);
      if (data.step.includes("Mission Resumed")) setIsPaused(false);
    });

    newSocket.on("agent_finished", (data: any) => {
      setIsRunning(false);
      setIsPaused(false);
      const finalStep: AgentStep = {
        id: 'final',
        timestamp: new Date().toLocaleTimeString(),
        message: `Task Complete: ${data.result}`,
        type: 'success',
        status: 'completed'
      };
      setSteps(prev => [...prev, finalStep]);
      toast.success("Autonomous pilot finished task");
    });

    newSocket.on("agent_error", (data: any) => {
      setIsRunning(false);
      setIsPaused(false);
      const errorStep: AgentStep = {
        id: 'error-' + Date.now(),
        timestamp: new Date().toLocaleTimeString(),
        message: `Error: ${data.error}`,
        type: 'error',
        status: 'failed'
      };
      setSteps(prev => [...prev, errorStep]);
      toast.error("Agent encountered an error");
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [steps]);

  const handleStart = () => {
    if (!goal.trim()) {
      toast.error("Please provide a goal for the agent");
      return;
    }
    if (!connected) {
      toast.error("Agent brain is not connected. Ensure backend is running.");
      return;
    }

    setIsRunning(true);
    setIsPaused(false);
    setSteps([]);
    setGallery([]);
    socket?.emit("run_agent", { goal, model: 'qwen2.5:3b' });
    
    const initialStep: AgentStep = {
      id: 'init',
      timestamp: new Date().toLocaleTimeString(),
      message: `Goal set: ${goal}`,
      type: 'info',
      status: 'completed'
    };
    setSteps([initialStep]);
  };

  const handlePauseResume = () => {
    if (isPaused) {
      socket?.emit("resume_agent");
    } else {
      socket?.emit("pause_agent");
    }
  };

  const handleStop = () => {
    setIsRunning(false);
    setIsPaused(false);
    toast.info("Stopping agent... (closing browser)");
    // Backend will handle cleanup on disconnect or we can add stop event
  };

  const exportToPDF = () => {
    if (gallery.length === 0) {
      toast.error("No mission moments captured yet.");
      return;
    }

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    doc.setFontSize(22);
    doc.setTextColor(0, 150, 255);
    doc.text("Synapse AI: Mission Report", 20, 20);
    
    doc.setFontSize(12);
    doc.setTextColor(100, 100, 100);
    doc.text(`Goal: ${goal}`, 20, 30);
    doc.text(`Date: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 20, 37);

    let yOffset = 50;
    gallery.forEach((item, index) => {
      if (yOffset > 240) {
        doc.addPage();
        yOffset = 20;
      }

      doc.setFontSize(10);
      doc.setTextColor(0, 0, 0);
      doc.text(`${index + 1}. ${item.label} (${item.timestamp})`, 20, yOffset);
      
      try {
        doc.addImage(item.image, 'JPEG', 20, yOffset + 5, pageWidth - 40, 90);
      } catch (e) {
        console.error("PDF Image add failed", e);
      }
      
      yOffset += 110;
    });

    doc.save(`mission_report_${Date.now()}.pdf`);
    toast.success("Mission report exported as PDF");
  };

  const getStepIcon = (type: AgentStep['type']) => {
    switch(type) {
      case 'info': return <Info size={14} className="text-blue-400" />;
      case 'action': return <Bot size={14} className="text-primary" />;
      case 'thinking': return <Loader2 size={14} className="text-primary animate-spin" />;
      case 'success': return <CheckCircle2 size={14} className="text-green-400" />;
      case 'error': return <XCircle size={14} className="text-destructive" />;
      default: return <ChevronRight size={14} />;
    }
  };

  return (
    <DashboardLayout>
      <main className="h-full flex flex-col p-4 md:p-6 overflow-hidden">
        <div className="max-w-6xl mx-auto w-full flex flex-col h-full gap-6">
          
          {/* Header Section */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="p-1.5 rounded-lg bg-primary/20 text-primary">
                  <Zap size={20} />
                </div>
                <h1 className="text-2xl font-black uppercase tracking-tighter">Autonomous Pilot</h1>
              </div>
              <p className="text-muted-foreground text-sm max-w-xl">
                Advanced agentic browsing with interactive takeover and mission reporting.
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-bold tracking-widest uppercase transition-all ${
                connected ? 'bg-green-500/10 border-green-500/20 text-green-500' : 'bg-destructive/10 border-destructive/20 text-destructive'
              }`}>
                <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500 animate-pulse' : 'bg-destructive'}`} />
                {connected ? 'Brain Online' : 'Brain Offline'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 min-h-0">
            {/* Left Panel: Control */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              <div className="glass-card rounded-2xl p-5 border border-white/5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary">
                  <Bot size={14} />
                  <span>Agent Configuration</span>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-muted-foreground mb-1.5 block">Your Goal</label>
                    <textarea 
                      value={goal}
                      onChange={(e) => setGoal(e.target.value)}
                      placeholder="e.g. Find flights from Dammam to Delhi on March 25th."
                      className="w-full h-32 bg-black/40 border border-white/10 rounded-xl p-3 text-sm focus:border-primary/50 outline-none transition-all resize-none font-medium"
                      disabled={isRunning}
                    />
                  </div>

                  <div className="flex flex-col gap-2">
                    {!isRunning ? (
                      <button 
                        onClick={handleStart}
                        className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:opacity-90 transition-all shadow-[0_0_20px_-5px_rgba(var(--primary),0.5)]"
                      >
                        <Play size={16} fill="currentColor" />
                        Initiate Mission
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button 
                          onClick={handlePauseResume}
                          className={`py-3 rounded-xl font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 transition-all ${
                            isPaused ? 'bg-green-500 text-white shadow-[0_0_15px_rgba(34,197,94,0.3)]' : 'bg-amber-500 text-white'
                          }`}
                        >
                          {isPaused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
                          {isPaused ? 'Resume' : 'Takeover'}
                        </button>
                        <button 
                          onClick={handleStop}
                          className="py-3 bg-destructive text-destructive-foreground rounded-xl font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 hover:opacity-90 transition-all"
                        >
                          <Square size={14} fill="currentColor" />
                          Abort
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-2 p-3 rounded-xl bg-primary/5 border border-primary/10">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <Shield size={12} className="text-primary" />
                      <span className="text-[10px] font-bold uppercase text-primary">Interactive Mode</span>
                    </div>
                    {isRunning && (
                      <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full ${
                        isPaused ? 'bg-green-500/20 text-green-500 animate-pulse' : 'bg-primary/20 text-primary'
                      }`}>
                        {isPaused ? 'Awaiting Human' : 'AI Driving'}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    {isPaused 
                      ? "AI is paused. You can interact with the browser window on your desktop now. Click Resume when done."
                      : "A headed browser is active. Use 'Takeover' if you need to solve a captcha or login manually."}
                  </p>
                </div>
              </div>

              {/* Mission Summary / Export */}
              <div className="glass-card rounded-2xl p-5 border border-white/5 flex flex-col gap-4">
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <History size={14} />
                    <span>Mission Summary</span>
                  </div>
                  <span>{gallery.length} Moments</span>
                </div>
                
                <button 
                  onClick={exportToPDF}
                  disabled={gallery.length === 0}
                  className="w-full py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl font-bold uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 transition-all disabled:opacity-30"
                >
                  <Download size={14} />
                  Export Journey PDF
                </button>
              </div>
            </div>

            {/* Right Panel: Display */}
            <div className="lg:col-span-8 flex flex-col min-h-0">
              <div className="glass-card rounded-2xl flex-1 border border-white/5 overflow-hidden flex flex-col">
                <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between bg-black/20">
                  <div className="flex items-center gap-4">
                    <button 
                      onClick={() => setActiveTab('log')}
                      className={`flex items-center gap-2 transition-all ${activeTab === 'log' ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                      <Terminal size={16} />
                      <span className="text-xs font-black uppercase tracking-widest">Mission Log</span>
                    </button>
                    <button 
                      onClick={() => setActiveTab('gallery')}
                      className={`flex items-center gap-2 transition-all ${activeTab === 'gallery' ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                      <ImageIcon size={16} />
                      <span className="text-xs font-black uppercase tracking-widest">Gallery</span>
                    </button>
                  </div>
                  {isRunning && !isPaused && (
                    <div className="flex items-center gap-2 text-primary">
                      <Loader2 size={14} className="animate-spin" />
                      <span className="text-[10px] font-bold uppercase animate-pulse">AI Active...</span>
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-hidden relative">
                  {/* LOG TAB */}
                  <div className={`h-full overflow-y-auto p-5 font-mono text-xs space-y-3 bg-black/40 scrollbar-thin transition-opacity duration-300 ${activeTab === 'log' ? 'opacity-100' : 'opacity-0 pointer-events-none absolute inset-0'}`}>
                    {/* Live Vision Display */}
                    <AnimatePresence>
                      {screenshot && isRunning && (
                        <motion.div 
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0 }}
                          className="mb-6 rounded-xl overflow-hidden border border-primary/30 shadow-[0_0_30px_rgba(var(--primary),0.15)] bg-black/60 group relative"
                        >
                          <div className="px-3 py-1.5 bg-primary/20 border-b border-primary/20 flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-2">
                              <Globe size={12} /> Live Vision Stream
                            </span>
                            <span className="text-[9px] text-primary/60 font-bold uppercase animate-pulse">Syncing @ 1.2fps</span>
                          </div>
                          <img src={screenshot} alt="Agent View" className="w-full h-auto aspect-video object-cover" />
                          {isPaused && (
                            <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center">
                              <div className="px-4 py-2 bg-amber-500 text-white rounded-full font-black text-[10px] uppercase tracking-widest shadow-xl flex items-center gap-2">
                                <Pause size={12} fill="currentColor" /> Takeover Active
                              </div>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {steps.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-muted-foreground/30 text-center py-12">
                        <Bot size={48} className="mb-4 opacity-20" />
                        <p className="text-sm font-medium">Mission log is empty.</p>
                      </div>
                    ) : (
                      steps.map((step) => (
                        <motion.div 
                          initial={{ opacity: 0, x: -5 }}
                          animate={{ opacity: 1, x: 0 }}
                          key={step.id}
                          className={`flex gap-3 p-3 rounded-lg border transition-all ${
                            step.type === 'error' ? 'bg-destructive/5 border-destructive/10' : 
                            step.type === 'success' ? 'bg-green-500/5 border-green-500/10' :
                            step.type === 'thinking' ? 'bg-primary/5 border-primary/10' :
                            'bg-white/5 border-white/5'
                          }`}
                        >
                          <div className="flex-shrink-0 mt-0.5">{getStepIcon(step.type)}</div>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className={`text-[10px] font-black uppercase tracking-tighter ${
                                step.type === 'error' ? 'text-destructive' : 
                                step.type === 'success' ? 'text-green-400' :
                                step.type === 'thinking' ? 'text-primary animate-pulse' : 'text-primary'
                              }`}>{step.type.toUpperCase()}</span>
                              <span className="text-[9px] text-muted-foreground opacity-50">{step.timestamp}</span>
                            </div>
                            <p className="text-[12px] leading-relaxed text-foreground/90">{step.message}</p>
                          </div>
                        </motion.div>
                      ))
                    )}
                    <div ref={scrollRef} />
                  </div>

                  {/* GALLERY TAB */}
                  <div className={`h-full overflow-y-auto p-5 bg-black/40 scrollbar-thin transition-opacity duration-300 ${activeTab === 'gallery' ? 'opacity-100' : 'opacity-0 pointer-events-none absolute inset-0'}`}>
                    {gallery.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-muted-foreground/30 text-center py-12">
                        <ImageIcon size={48} className="mb-4 opacity-20" />
                        <p className="text-sm font-medium">No mission moments yet.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {gallery.map((item, idx) => (
                          <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            key={idx}
                            className="glass-card rounded-xl overflow-hidden border border-white/5 group"
                          >
                            <div className="aspect-video relative overflow-hidden">
                              <img src={item.image} alt={item.label} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                                <span className="text-[9px] font-bold text-white uppercase tracking-widest">{item.timestamp}</span>
                              </div>
                            </div>
                            <div className="p-3 bg-black/40 border-t border-white/5">
                              <p className="text-[10px] font-bold text-foreground truncate">{item.label}</p>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-white/5 bg-black/20 flex items-center justify-between text-[10px] text-muted-foreground">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1.5"><Clock size={12} /> Stealth Mode: Active</span>
                    <span className="flex items-center gap-1.5 text-primary/80"><Activity size={12} /> Session ID: {socket?.id?.slice(0, 6)}</span>
                  </div>
                  <span className="font-mono">{gallery.length} MOMENTS RECORDED</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </DashboardLayout>
  );
};

export default WebAgent;
