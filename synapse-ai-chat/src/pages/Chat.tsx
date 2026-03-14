import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Bot, User, AlertCircle, Loader2, Globe, Search, Paperclip, X, FileIcon, ImageIcon, Link2, Copy, Check, Download, Zap } from "lucide-react";
import ReactMarkdown from "react-markdown";
import DashboardLayout from "@/components/synapse/DashboardLayout";
import ChatInput from "@/components/synapse/ChatInput";
import { useAppearance } from "@/contexts/AppearanceContext";
import { useMemory } from "@/contexts/MemoryContext";
import {
  streamOllama,
  fetchOllamaModels,
  shouldSearch,
  extractSearchQuery,
  SEARCH_CONTEXT_SYSTEM_PROMPT,
  DEFAULT_SYSTEM_PROMPT,
  getOllamaBaseUrl,
  type Message,
} from "@/lib/ollama";
import { searchSearXNG, formatSearchResultsForLLM, checkSearXNGStatus, type SearchResult } from "@/lib/searxng";
import { extractUrls, fetchUrlContent } from "@/lib/url-fetcher";
import { shouldGenerateImage, extractImagePrompt, generateImageLocal, saveToGallery, checkSDStatus, type GeneratedImage } from "@/lib/image-gen";
import { saveChatToHistory } from "@/components/synapse/RecentChats";
import { toast } from "sonner";

type SearchSource = { title: string; url: string; content: string };
type ExportFormat = "text" | "pdf";
type GeneratedFile = {
  format: ExportFormat;
  content: string;
  fileBaseName: string;
};
type ChatMessage = Message & {
  searchQuery?: string;
  attachments?: AttachedFile[];
  imageUrl?: string;
  isFetchingUrl?: boolean;
  sources?: SearchSource[];
  sourcesSearched?: number;
  generatedFile?: GeneratedFile;
};

export interface AttachedFile {
  name: string;
  type: string;
  size: number;
  dataUrl?: string;
  textContent?: string;
}

const MESSAGES_KEY = "synapse-messages";

function loadMessages(chatId: string): ChatMessage[] {
  try {
    const all = JSON.parse(localStorage.getItem(MESSAGES_KEY) || "{}");
    return all[chatId] || [];
  } catch { return []; }
}

function persistMessages(chatId: string, msgs: ChatMessage[]) {
  try {
    const all = JSON.parse(localStorage.getItem(MESSAGES_KEY) || "{}");
    all[chatId] = msgs.map(({ role, content, searchQuery, attachments, imageUrl, sources, sourcesSearched, generatedFile }) => ({
      role,
      content,
      searchQuery,
      attachments,
      imageUrl,
      sources,
      sourcesSearched,
      generatedFile,
    }));
    localStorage.setItem(MESSAGES_KEY, JSON.stringify(all));
  } catch {}
}

const activeStreams = new Map<string, { abort: AbortController; resolve: () => void }>();


async function downloadContentAsFile(content: string, format: ExportFormat, fileBaseName: string) {
  if (!content.trim()) return;

  if (format === "text") {
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileBaseName}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  if (format === "pdf") {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    const lines = doc.splitTextToSize(content, 180);
    let y = 15;
    for (const line of lines) {
      if (y > 280) {
        doc.addPage();
        y = 15;
      }
      doc.setFontSize(10);
      doc.text(line, 15, y);
      y += 5;
    }
    doc.save(`${fileBaseName}.pdf`);
    return;
  }
}

function detectRequestedFileFormat(message: string): ExportFormat | null {
  const lowered = message.toLowerCase();
  const hasAction = /\b(create|make|generate|export|save|download|write|prepare)\b/.test(lowered);
  const asksPdf = /\bpdfs?\b|\bportable document\b/.test(lowered);
  const asksTxt = /\btxt\b|\btext\s*file\b|\bplain\s*text\b/.test(lowered);
  const genericDocRequest = /\b(file|document|report|notes?)\b/.test(lowered);

  if (hasAction && asksPdf) return "pdf";
  if (hasAction && asksTxt) return "text";
  if (hasAction && genericDocRequest) return "pdf";
  return null;
}

const Chat = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const chatId = id || "new";
  const { settings } = useAppearance();
  const { getMemoryPrompt, userSettings } = useMemory();
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadMessages(chatId));
  const [isLoading, setIsLoading] = useState(false);
  const [thinkingStep, setThinkingStep] = useState<string | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState(userSettings.defaultModel || "llama3.2");
  const [ollamaConnected, setOllamaConnected] = useState<boolean | null>(null);
  const [searxngConnected, setSearxngConnected] = useState<boolean | null>(null);
  const [sdConnected, setSdConnected] = useState<boolean | null>(null);
  const [webSearchEnabled, setWebSearchEnabled] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);
  const ollamaBaseUrl = getOllamaBaseUrl();

  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);

  useEffect(() => {
    fetchOllamaModels().then((m) => {
      setModels(m);
      setOllamaConnected(m.length > 0);
      if (m.length > 0 && !m.includes(selectedModel)) {
        setSelectedModel(m[0]);
      }
    });
    checkSearXNGStatus().then(setSearxngConnected);
    checkSDStatus().then(setSdConnected);
  }, [userSettings.ollamaBaseUrl]);

  useEffect(() => {
    const loaded = loadMessages(chatId);
    setMessages(loaded);
    const activeStream = activeStreams.get(chatId);
    if (activeStream) {
      setIsLoading(true);
      abortRef.current = activeStream.abort;
    } else {
      setIsLoading(false);
      setThinkingStep(null);
    }
    try {
      const pending = sessionStorage.getItem("synapse-pending-message");
      if (pending) {
        const { chatId: pendingChatId, message } = JSON.parse(pending);
        if (pendingChatId === chatId && loaded.length === 0) {
          sessionStorage.removeItem("synapse-pending-message");
          setTimeout(() => handleSend(message), 100);
        }
      }
    } catch {}
  }, [chatId]);

  useEffect(() => {
    if (!isLoading) {
      setThinkingStep(null);
      return;
    };
    const interval = setInterval(() => {
      const loaded = loadMessages(chatId);
      if (loaded.length > 0) setMessages(loaded);
      if (!activeStreams.has(chatId)) {
        setIsLoading(false);
        setThinkingStep(null);
        clearInterval(interval);
      }
    }, 200);
    return () => clearInterval(interval);
  }, [isLoading, chatId]);

  useEffect(() => {
    if (messages.length > 0) {
      persistMessages(chatId, messages);
      const firstUserMsg = messages.find((m) => m.role === "user");
      if (firstUserMsg) {
        saveChatToHistory({
          id: chatId,
          title: firstUserMsg.content.slice(0, 50),
          time: new Date().toLocaleString(),
          icon: "💬",
        });
      }
    }
  }, [messages, chatId]);

  useEffect(() => {
    const container = document.querySelector("main");
    if (container) {
      const { scrollTop, scrollHeight, clientHeight } = container;
      // Scroll if near bottom or it's the very first message
      const isAtBottom = scrollHeight - scrollTop <= clientHeight + 300;
      
      if (isAtBottom || messages.length <= 1) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: isLoading ? "auto" : "smooth"
        });
      }
    }
  }, [messages, isLoading]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    activeStreams.delete(chatId);
    setIsLoading(false);
    setThinkingStep(null);
  }, [chatId]);

  const handleSend = useCallback(async (message: string, attachments?: AttachedFile[]) => {
    if (isLoading) return;

    setThinkingStep("Analyzing context...");
    const requestedFileFormat = detectRequestedFileFormat(message);

    let fullContent = message;
    if (attachments && attachments.length > 0) {
      const fileContents = attachments
        .filter(f => f.textContent)
        .map(f => {
          const content = f.textContent || "";
          const maxLen = 2000;
          const truncated = content.length > maxLen
            ? content.slice(0, maxLen) + `\n\n[... truncated, ${content.length} total characters in ${f.name}]`
            : content;
          return `\n\n--- File: ${f.name} (${(f.size / 1024).toFixed(1)}KB) ---\n${truncated}`;
        })
        .join("");
      if (fileContents) fullContent += fileContents;
    }

    // Check for URLs and fetch their content
    const urls = extractUrls(message);
    if (urls.length > 0) {
      setThinkingStep(`Fetching content from ${urls.length} URL(s)...`);
      const urlContents = await Promise.all(urls.map(url => fetchUrlContent(url)));
      fullContent += "\n\n" + urlContents.join("\n\n");
    }

    const userMsg: ChatMessage = { role: "user", content: fullContent, attachments };
    const updated = [...messages, userMsg];
    setMessages(updated);
    persistMessages(chatId, updated);
    setIsLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;
    const streamEntry = { abort: controller, resolve: () => {} };
    activeStreams.set(chatId, streamEntry);

    const currentChatId = chatId;
    const memoryPrompt = getMemoryPrompt();

    const updateMessages = (updater: (prev: ChatMessage[]) => ChatMessage[]) => {
      // CRITICAL FIX: Only update if the user is still looking at the same chat
      if (currentChatId !== chatId) return;
      
      const current = loadMessages(currentChatId);
      const next = updater(current);
      persistMessages(currentChatId, next);
      if (isMountedRef.current) setMessages(next);
    };

    const attachGeneratedFileToLastAssistant = (format: ExportFormat, content: string) => {
      const fileBaseName = `chat-${currentChatId}-assistant-${Date.now()}`;
      updateMessages((prev) => {
        const next = [...prev];
        for (let i = next.length - 1; i >= 0; i -= 1) {
          if (next[i].role === "assistant") {
            next[i] = {
              ...next[i],
              generatedFile: { format, content, fileBaseName },
            };
            break;
          }
        }
        return next;
      });
    };

    try {
      // Check if user wants image generation
      if (shouldGenerateImage(message)) {
        const imgPrompt = extractImagePrompt(message);
        setThinkingStep(`🎨 Generating image: "${imgPrompt}"...`);
        updateMessages((prev) => [...prev, { role: "assistant", content: `🎨 Generating image: "${imgPrompt}"...` }]);

        try {
          const imageData = await generateImageLocal(imgPrompt);
          const genImage: GeneratedImage = {
            id: `img-${Date.now()}`,
            prompt: imgPrompt,
            imageData,
            timestamp: new Date().toISOString(),
            model: selectedModel,
          };
          saveToGallery(genImage);

          updateMessages((prev) => {
            const newMsgs = [...prev];
            newMsgs[newMsgs.length - 1] = {
              role: "assistant",
              content: `Here's the generated image for "${imgPrompt}":`,
              imageUrl: imageData,
            };
            return newMsgs;
          });
          activeStreams.delete(currentChatId);
          if (isMountedRef.current) {
            setIsLoading(false);
            setThinkingStep(null);
          }
          return;
        } catch (e: any) {
          // SD not available, fall back to text response about it
          updateMessages((prev) => {
            const newMsgs = [...prev];
            newMsgs[newMsgs.length - 1] = {
              role: "assistant",
              content: `⚠️ Image generation is not available. Make sure Stable Diffusion WebUI (Automatic1111) is running on localhost:7860.\n\n**Setup for your hardware (8GB RAM, Intel 620 HD):**\n1. Install [Automatic1111 WebUI](https://github.com/AUTOMATIC1111/stable-diffusion-webui)\n2. Run with CPU mode: \`python launch.py --skip-torch-cuda-test --use-cpu all --no-half --api\`\n3. Recommended models:\n   - **Stable Diffusion v1.5** (best balance)\n   - **DreamShaper** (great quality on CPU)\n   - **Anything v3** (anime style, lightweight)\n   - **OpenJourney** (Midjourney-like)\n\nOnce running, try again!`,
            };
            return newMsgs;
          });
          activeStreams.delete(currentChatId);
          if (isMountedRef.current) {
            setIsLoading(false);
            setThinkingStep(null);
          }
          return;
        }
      }

      const needsSearch = webSearchEnabled && searxngConnected && shouldSearch(message);
      const baseSystemPrompt = needsSearch ? SEARCH_CONTEXT_SYSTEM_PROMPT : DEFAULT_SYSTEM_PROMPT;
      let systemPrompt = baseSystemPrompt + memoryPrompt;

      // Add URL context instruction
      if (urls.length > 0) {
        systemPrompt += "\n\nThe user has shared URLs. The content from those URLs has been fetched and included in their message. Use that content to answer their questions about the URLs accurately.";
      }

      if (requestedFileFormat) {
        systemPrompt += `\n\nThe user requested a ${requestedFileFormat.toUpperCase()} output. Provide the final content directly (no disclaimers like "I cannot create files"). The app will generate the actual file from your response.`;
      }

      if (needsSearch) {
        const searchQuery = extractSearchQuery(message);
        setThinkingStep(`Searching for "${searchQuery}"...`);

        const results = (await searchSearXNG(searchQuery)).slice(0, 3); // Reduced from 8 to 3
        const searchContext = formatSearchResultsForLLM(results);
        const sources: SearchSource[] = results.map(r => ({ title: r.title, url: r.url, content: r.content }));

        setThinkingStep("Generating response...");

        const searchAugmented: Message[] = [
          { role: "system", content: systemPrompt },
          { role: "system", content: `Web search results for "${searchQuery}":\n\n${searchContext}\n\nUse these results to answer. Cite sources with [1], [2], etc.` },
          ...updated.map(({ role, content }) => ({ role, content })),
        ];

        let assistantContent = "";
        const finalContent = await streamOllama({
          messages: searchAugmented,
          model: selectedModel,
          signal: controller.signal,
          onDelta: (chunk) => {
            assistantContent += chunk;
            const content = assistantContent;
            updateMessages((prev) => {
              const newMsgs = [...prev];
              const last = newMsgs[newMsgs.length - 1];
              if (last?.role === "assistant") {
                newMsgs[newMsgs.length - 1] = { ...last, content, searchQuery, sources, sourcesSearched: sources.length };
              } else {
                newMsgs.push({ role: "assistant", content, searchQuery, sources, sourcesSearched: sources.length });
              }
              return newMsgs;
            });
          },
          onDone: () => {
            activeStreams.delete(currentChatId);
            if (isMountedRef.current) {
              setIsLoading(false);
              setThinkingStep(null);
            }
          },
        });

        if (requestedFileFormat && finalContent?.trim()) {
          attachGeneratedFileToLastAssistant(requestedFileFormat, finalContent);
          toast.success(`${requestedFileFormat.toUpperCase()} is ready — click Download in the assistant message.`);
        }
        return;
      }

      setThinkingStep("Generating response...");
      let assistantContent = "";
      const directMessages: Message[] = [
        { role: "system", content: systemPrompt },
        ...updated.map(({ role, content }) => ({ role, content })),
      ];

      const finalContent = await streamOllama({
        messages: directMessages,
        model: selectedModel,
        signal: controller.signal,
        onDelta: (chunk) => {
          assistantContent += chunk;
          const content = assistantContent;
          updateMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last?.role === "assistant") {
              return prev.map((m, i) => i === prev.length - 1 ? { ...m, content } : m);
            }
            return [...prev, { role: "assistant", content }];
          });
        },
        onDone: () => {
          activeStreams.delete(currentChatId);
          if (isMountedRef.current) {
            setIsLoading(false);
            setThinkingStep(null);
          }
        },
      });

      if (requestedFileFormat && finalContent?.trim()) {
        attachGeneratedFileToLastAssistant(requestedFileFormat, finalContent);
        toast.success(`${requestedFileFormat.toUpperCase()} is ready — click Download in the assistant message.`);
      }
    } catch (e: any) {
      activeStreams.delete(currentChatId);
      if (isMountedRef.current) {
        setIsLoading(false);
        setThinkingStep(null);
      }
      if (e.name === "AbortError") return;
      toast.error(`Failed to connect to Ollama at ${ollamaBaseUrl}`);
      console.error(e);
    }
  }, [messages, isLoading, chatId, selectedModel, webSearchEnabled, searxngConnected, getMemoryPrompt, ollamaBaseUrl]);

  const bubbleRadius = settings.chatStyle === "rounded" ? "rounded-2xl" : "rounded-lg";
  const initials = userSettings.displayName.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
  const mixedContentBlocked = window.location.protocol === "https:" && ollamaBaseUrl.startsWith("http://");

  const renderUserContent = (content: string) => {
    // Strip file/url context from display
    let display = content;
    if (display.includes("--- File:")) display = display.split("\n\n--- File:")[0] || "Sent files";
    if (display.includes("[Content from http")) display = display.split("\n\n[Content from")[0] || "Shared link";

    // Make URLs clickable
    const URL_RE = /https?:\/\/[^\s<>"{}|\\^`[\]]+/g;
    const parts: (string | JSX.Element)[] = [];
    let last = 0;
    let match;
    while ((match = URL_RE.exec(display)) !== null) {
      if (match.index > last) parts.push(display.slice(last, match.index));
      const url = match[0];
      parts.push(
        <a key={match.index} href={url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2 hover:text-primary/80 inline-flex items-center gap-0.5">
          {url.length > 50 ? url.slice(0, 50) + "…" : url}
          <Link2 size={10} className="inline flex-shrink-0" />
        </a>
      );
      last = match.index + url.length;
    }
    if (last < display.length) parts.push(display.slice(last));
    return parts.length > 0 ? parts : display;
  };

  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleCopy = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  const handleDownloadGeneratedFile = async (generatedFile: GeneratedFile) => {
    await downloadContentAsFile(generatedFile.content, generatedFile.format, generatedFile.fileBaseName);
    toast.success(`${generatedFile.format.toUpperCase()} downloaded`);
  };

  const handleExport = async (format: ExportFormat) => {
    if (messages.length === 0) return;

    const textContent = messages
      .map((m) => `${m.role === "user" ? "You" : "Assistant"}: ${m.content}`)
      .join("\n\n---\n\n");

    await downloadContentAsFile(textContent, format, `chat-${chatId}`);
    toast.success(`Chat exported as ${format.toUpperCase()}`);
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col min-h-full">
        {/* Top bar - Simple and clean */}
        <div className="flex items-center gap-2 px-6 py-6 pl-14 md:pl-6 flex-wrap z-20">
          {ollamaConnected === false && (
            <div className="flex items-center gap-2 text-xs text-destructive flex-wrap">
              <AlertCircle size={14} />
              <span>Ollama not detected at <code className="bg-secondary/50 px-1.5 py-0.5 rounded">{ollamaBaseUrl}</code>.</span>
              {mixedContentBlocked && (
                <span className="text-[11px] text-muted-foreground">Open the app over HTTP LAN URL (not HTTPS preview) or use an HTTPS tunnel for Ollama.</span>
              )}
            </div>
          )}
          {models.length > 0 && (
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="text-xs bg-secondary/50 text-foreground border border-border/50 rounded-lg px-2.5 py-1.5 outline-none"
            >
              {models.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          )}
          <button
            onClick={() => setWebSearchEnabled(!webSearchEnabled)}
            className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border transition-colors ${
              webSearchEnabled && searxngConnected
                ? "bg-primary/15 border-primary/30 text-primary"
                : "bg-secondary/50 border-border/50 text-muted-foreground"
            }`}
          >
            <Globe size={13} />
            <span>Web Search</span>
            {searxngConnected === false && (
              <span className="text-[10px] text-destructive ml-1">(offline)</span>
            )}
          </button>
          {sdConnected && (
            <div className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-primary/10 border border-primary/20 text-primary">
              <ImageIcon size={13} />
              <span>Image Gen</span>
            </div>
          )}
          {messages.length > 0 && (
            <div className="flex items-center gap-1 ml-auto">
              <button
                onClick={() => handleExport("text")}
                className="flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg bg-secondary/50 border border-border/50 text-muted-foreground hover:text-foreground transition-colors"
              >
                <Download size={12} />
                <span>.txt</span>
              </button>
              <button
                onClick={() => handleExport("pdf")}
                className="flex items-center gap-1 text-xs px-2 py-1.5 rounded-lg bg-secondary/50 border border-border/50 text-muted-foreground hover:text-foreground transition-colors"
              >
                <Download size={12} />
                <span>.pdf</span>
              </button>
            </div>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 px-4 sm:px-6 lg:px-10 py-8 w-full">
          {messages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center h-full text-center"
            >
              <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center mb-4">
                <Bot size={28} className="text-primary" />
              </div>
              <h2 className="text-xl font-semibold text-foreground mb-2">Start a new conversation</h2>
              <p className="text-sm text-muted-foreground">
                {ollamaConnected
                  ? `Using ${selectedModel}${webSearchEnabled && searxngConnected ? " + Web Search" : ""}${sdConnected ? " + Image Gen" : ""}`
                  : "Ask Synapse AI anything to get started."}
              </p>
              <p className="text-xs text-muted-foreground/60 mt-2">💡 Paste any URL to ask questions about it</p>
            </motion.div>
          ) : (
            <div className="space-y-6">
              {messages.map((msg, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.02 }}
                  className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
                >
                  {msg.role === "assistant" ? (
                    <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Bot size={16} className="text-primary" />
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5 text-primary text-xs font-bold">
                      {initials}
                    </div>
                  )}
                  <div className={`relative group max-w-[85%] lg:max-w-[75%] ${msg.role === "user" ? "flex flex-col items-end" : "flex flex-col items-start"}`}>
                    <div
                      className={`${bubbleRadius} px-4 py-3 text-sm leading-relaxed ${
                        msg.role === "user" ? "bg-primary/20 text-foreground" : "glass-card text-foreground"
                      }`}
                    >
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-2">
                          {msg.attachments.map((file, fi) => (
                            <div key={fi} className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-secondary/40 text-xs text-muted-foreground">
                              {file.type.startsWith("image/") && file.dataUrl ? (
                                <img src={file.dataUrl} alt={file.name} className="w-16 h-16 rounded-lg object-cover" />
                              ) : (
                                <>
                                  <FileIcon size={12} />
                                  <span className="truncate max-w-[120px]">{file.name}</span>
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {msg.searchQuery && msg.content && (
                        <div className="mb-3 pb-2 border-b border-border/30">
                          <div className="flex items-center gap-1.5 text-[11px] text-primary/70 mb-2">
                            <Globe size={12} />
                            <span>Web search: {msg.searchQuery}</span>
                            {msg.sourcesSearched && <span className="ml-auto text-muted-foreground">· {msg.sourcesSearched} sources</span>}
                          </div>
                          {msg.sources && msg.sources.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {msg.sources.map((src, si) => (
                                <a
                                  key={si}
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 px-2 py-1 rounded-md bg-secondary/50 hover:bg-secondary/80 text-[10px] text-foreground/80 hover:text-primary transition-colors max-w-[200px] group/src"
                                >
                                  <img src={`https://www.google.com/s2/favicons?domain=${new URL(src.url).hostname}&sz=16`} alt="" className="w-3 h-3 rounded-sm flex-shrink-0" />
                                  <span className="truncate">{src.title || new URL(src.url).hostname}</span>
                                  <Link2 size={8} className="flex-shrink-0 opacity-0 group-hover/src:opacity-100 transition-opacity" />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      {msg.imageUrl && (
                        <div className="mb-2">
                          <img src={msg.imageUrl} alt="Generated" className="rounded-xl max-w-full max-h-[400px] object-contain" />
                        </div>
                      )}
                      {msg.role === "assistant" && msg.content ? (
                        <div className="space-y-2">
                          <div className="prose prose-sm prose-invert max-w-none prose-p:my-1 prose-headings:my-2 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5 prose-pre:my-2 prose-code:text-primary/90 prose-a:text-primary">
                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                          </div>
                          {msg.generatedFile && (
                            <button
                              type="button"
                              onClick={() => msg.generatedFile && handleDownloadGeneratedFile(msg.generatedFile)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary/15 border border-primary/30 text-primary text-xs hover:bg-primary/20 transition-colors"
                            >
                              <Download size={12} />
                              <span>Download {msg.generatedFile.format.toUpperCase()}</span>
                            </button>
                          )}
                        </div>
                      ) : msg.role === "user" ? (
                        <span className="whitespace-pre-wrap">{renderUserContent(msg.content)}</span>
                      ) : null}
                    </div>
                    {/* Copy button */}
                    {msg.content && (
                      <button
                        onClick={() => handleCopy(msg.content, i)}
                        className={`absolute -bottom-6 ${msg.role === "user" ? "right-0" : "left-0"} opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md bg-secondary/80 hover:bg-secondary text-muted-foreground hover:text-foreground flex items-center gap-1 text-[10px]`}
                        title="Copy message"
                      >
                        {copiedIdx === i ? <Check size={10} className="text-green-400" /> : <Copy size={10} />}
                        <span>{copiedIdx === i ? "Copied" : "Copy"}</span>
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
              {isLoading && messages[messages.length - 1]?.role === "user" && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex gap-3"
                >
                  <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center flex-shrink-0">
                    <Bot size={16} className="text-primary" />
                  </div>
                  <div className={`glass-card ${bubbleRadius} px-4 py-3 text-sm text-muted-foreground`}>
                    <div className="flex items-center gap-2">
                      <div className="flex gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
                        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }} />
                        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }} />
                      </div>
                      <span>{thinkingStep || "Thinking..."}</span>
                    </div>
                  </div>
                </motion.div>
              )}
              <div ref={scrollRef} />
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 lg:px-10 pb-6 w-full">
          <ChatInput
            onSubmit={handleSend}
            onStop={handleStop}
            isLoading={isLoading}
            selectedModel={selectedModel}
          />
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Chat;