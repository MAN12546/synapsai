import Sidebar from "@/components/synapse/Sidebar";
import { useState, useRef, useEffect } from "react";
import { Globe, ArrowRight, RefreshCw, Shield, Bot, MessageSquare, AlertCircle, Search, Terminal, RotateCcw } from "lucide-react";
import { streamOllama, Message } from "@/lib/ollama";
import { useMemory } from "@/contexts/MemoryContext";
import { toast } from "sonner";

const SEARCH_API_URL = "http://localhost:8888";

const Web = () => {
  const [collapsed, setCollapsed] = useState(false);
  const { userSettings } = useMemory();
  const [url, setUrl] = useState("https://wikipedia.org");
  const [inputUrl, setInputUrl] = useState("https://wikipedia.org");
  const [isFetching, setIsFetching] = useState(false);
  const [pageContent, setPageContent] = useState<string>("");
  const [agentMessages, setAgentMessages] = useState<Message[]>([]);
  const [agentInput, setAgentInput] = useState("");
  const [isAiResponding, setIsAiResponding] = useState(false);
  const [status, setStatus] = useState<"idle" | "fetching" | "analyzing" | "ready">("idle");
  
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [agentMessages]);

  const handleNavigate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    let finalUrl = inputUrl.trim();
    if (!finalUrl.startsWith("http")) {
      finalUrl = `https://${finalUrl}`;
    }
    
    setUrl(finalUrl);
    setInputUrl(finalUrl);
    setPageContent(""); // Clear previous content
    setAgentMessages([]); // Clear previous messages
    fetchPageContent(finalUrl);
  };

  const fetchPageContent = async (targetUrl: string) => {
    setStatus("fetching");
    setIsFetching(true);
    try {
      const resp = await fetch(`${SEARCH_API_URL}/fetch?url=${encodeURIComponent(targetUrl)}`);
      const data = await resp.json();
      
      if (data.status === "success") {
        setPageContent(data.content);
        setStatus("ready");
        
        // Auto-intro from the agent
        const introMsg: Message = {
          role: "assistant",
          content: `I've successfully analyzed the content of **${new URL(targetUrl).hostname}** locally and privately. You can now ask me any questions about this page!`
        };
        setAgentMessages([introMsg]);
      } else {
        throw new Error(data.error || "Failed to fetch content");
      }
    } catch (err) {
      console.error("Fetch error:", err);
      toast.error("Failed to read page content locally. This site might block automated access.");
      setStatus("idle");
    } finally {
      setIsFetching(false);
    }
  };

  const handleAgentChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentInput.trim() || isAiResponding) return;

    const userMsg: Message = { role: "user", content: agentInput };
    const newMessages = [...agentMessages, userMsg];
    setAgentMessages(newMessages);
    setAgentInput("");
    setIsAiResponding(true);

    try {
      const systemPrompt = `You are a Private Web Agent. You are currently analyzing the following webpage: ${url}. 
      
      Page Content:
      ---
      ${pageContent}
      ---
      
      Instructions:
      1. Use ONLY the page content provided above to answer questions.
      2. If the information is not in the content, say so.
      3. Be concise and professional.
      4. Remember: You are running LOCALLY on the user's machine. Privacy is guaranteed.`;

      const messages: Message[] = [
        { role: "system", content: systemPrompt },
        ...newMessages
      ];

      let fullResponse = "";
      await streamOllama({
        messages,
        model: userSettings.defaultModel,
        onDelta: (delta) => {
          fullResponse += delta;
          setAgentMessages([...newMessages, { role: "assistant", content: fullResponse }]);
        },
        onDone: () => setIsAiResponding(false)
      });
    } catch (err: any) {
      console.error("AI error:", err);
      const errorMessage = err.message || "Unknown error";
      toast.error(`Local LLM Error: ${errorMessage}`);
      setAgentMessages(prev => [...prev, { 
        role: "assistant", 
        content: `⚠️ **Connection Error**: ${errorMessage}\n\nPlease ensure Ollama is running (\`ollama serve\`) and you have pulled the model (\`ollama pull ${userSettings.defaultModel}\`).` 
      }]);
      setIsAiResponding(false);
    }
  };

  const handleReset = () => {
    setPageContent("");
    setAgentMessages([]);
    setStatus("idle");
    setIsFetching(false);
    toast.info("Web Agent workspace reset.");
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
      
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Browser Header */}
        <header className="h-16 border-b border-border/50 flex items-center px-4 gap-4 bg-background/80 backdrop-blur-md z-10">
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5 mr-2">
              <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/40" />
              <div className="w-3 h-3 rounded-full bg-amber-500/20 border border-amber-500/40" />
              <div className="w-3 h-3 rounded-full bg-emerald-500/20 border border-emerald-500/40" />
            </div>
          </div>

          <form onSubmit={handleNavigate} className="flex-1 max-w-2xl relative">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60">
              <Shield size={14} className={status === "ready" ? "text-emerald-500" : ""} />
            </div>
            <input
              type="text"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              className="w-full bg-secondary/40 border border-border/40 rounded-full py-1.5 pl-9 pr-12 text-sm focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all font-mono"
              placeholder="Enter URL to browse and analyze..."
            />
            <button 
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full hover:bg-primary/20 text-primary transition-all"
            >
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/30 border border-border/20 text-[11px] font-medium text-muted-foreground">
              <div className={`w-1.5 h-1.5 rounded-full ${status === 'ready' ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
              {status === 'idle' && "Ready"}
              {status === 'fetching' && "Private Fetching..."}
              {status === 'analyzing' && "Analyzing Content..."}
              {status === 'ready' && "Local Agent Active"}
            </div>
            <button onClick={handleReset} className="p-2 rounded-lg hover:bg-secondary/50 text-muted-foreground" title="Reset Workspace">
              <RotateCcw size={18} />
            </button>
            <button onClick={() => handleNavigate()} className="p-2 rounded-lg hover:bg-secondary/50 text-muted-foreground" title="Reload Page">
              <RefreshCw size={18} className={isFetching ? "animate-spin" : ""} />
            </button>
          </div>
        </header>

        {/* Workspace Area */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left: Web View */}
          <div className="flex-1 border-r border-border/30 bg-white relative">
            <iframe 
              src={url} 
              className="w-full h-full border-none"
              title="Web View"
            />
            {isFetching && (
              <div className="absolute inset-0 bg-background/50 backdrop-blur-sm flex flex-col items-center justify-center z-20">
                <Globe size={48} className="text-primary animate-pulse mb-4" />
                <h3 className="text-lg font-medium">Fetching Content Privately</h3>
                <p className="text-sm text-muted-foreground">Downloading and cleaning page for the local AI...</p>
              </div>
            )}
          </div>

          {/* Right: Agent Console */}
          <div className="w-[450px] flex flex-col bg-secondary/5 overflow-hidden">
            <div className="p-4 border-b border-border/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot size={18} className="text-primary" />
                <span className="text-sm font-semibold">WEB AGENT</span>
              </div>
              <div className="text-[10px] text-muted-foreground flex items-center gap-1">
                <Terminal size={10} />
                PRIVATE CONSOLE
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
              {agentMessages.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-center opacity-40 py-12">
                  <Search size={40} className="mb-4" />
                  <p className="text-sm font-medium">Enter a URL to start</p>
                  <p className="text-xs max-w-[200px] mt-1">The agent will read the page content locally and help you analyze it.</p>
                </div>
              )}
              
              {agentMessages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl p-3 text-sm ${
                    msg.role === 'user' 
                      ? 'bg-primary text-primary-foreground ml-4' 
                      : 'bg-background border border-border/40 mr-4 shadow-sm'
                  }`}>
                    {msg.content}
                  </div>
                </div>
              ))}

              {isAiResponding && agentMessages[agentMessages.length - 1]?.role === 'user' && (
                <div className="flex justify-start">
                  <div className="bg-background border border-border/40 rounded-2xl p-3 mr-4 shadow-sm flex items-center gap-3">
                    <div className="flex gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />
                      <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />
                      <div className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" />
                    </div>
                    <span className="text-xs text-muted-foreground font-medium">Qwen is reading page...</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input */}
            <div className="p-4 border-t border-border/30 bg-background/50 backdrop-blur-sm">
              {pageContent && (
                <div className="flex items-center justify-between mb-2 px-1">
                  <div className="flex items-center gap-1.5">
                    <Terminal size={10} className="text-emerald-500" />
                    <span className="text-[10px] text-muted-foreground font-mono uppercase tracking-tighter">
                      Context: {pageContent.length} chars
                    </span>
                  </div>
                  <span className="text-[10px] text-muted-foreground italic">
                    {isAiResponding ? "Processing on CPU..." : "Ready for questions"}
                  </span>
                </div>
              )}
              <form onSubmit={handleAgentChat} className="relative">
                <input
                  disabled={!pageContent || isAiResponding}
                  value={agentInput}
                  onChange={(e) => setAgentInput(e.target.value)}
                  placeholder={pageContent ? "Ask about this page..." : "Waiting for page analysis..."}
                  className="w-full bg-background border border-border/50 rounded-xl py-3 pl-4 pr-12 text-sm focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all disabled:opacity-50"
                />
                <button
                  disabled={!pageContent || isAiResponding || !agentInput.trim()}
                  type="submit"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 disabled:opacity-0 transition-all"
                >
                  <ArrowRight size={18} />
                </button>
              </form>
              <p className="text-[10px] text-muted-foreground text-center mt-3 flex items-center justify-center gap-1">
                <Shield size={10} />
                Everything processed locally. Your browsing is private.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Web;
