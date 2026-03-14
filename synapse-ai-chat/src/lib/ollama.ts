const OLLAMA_PORT = "11434";
const SETTINGS_KEY = "synapse-settings";

function isPrivateIPv4(hostname: string): boolean {
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(hostname);
}

function normalizeBaseUrl(value: string): string {
  const raw = value.trim();
  if (!raw) return "";
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `http://${raw}`;

  try {
    const parsed = new URL(withProtocol);
    return parsed.origin;
  } catch {
    return "";
  }
}

function readConfiguredOllamaBaseUrl(): string {
  try {
    const settingsRaw = localStorage.getItem(SETTINGS_KEY);
    if (!settingsRaw) return "";
    const settings = JSON.parse(settingsRaw) as { ollamaBaseUrl?: string };
    return normalizeBaseUrl(settings.ollamaBaseUrl || "");
  } catch {
    return "";
  }
}

function resolveAutoOllamaBaseUrl(): string {
  const hostname = window.location.hostname;

  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return `http://localhost:${OLLAMA_PORT}`;
  }

  // LAN/mobile access: app opened as http://<local-ip>:8080
  if (isPrivateIPv4(hostname)) {
    return `http://${hostname}:${OLLAMA_PORT}`;
  }

  // Hosted preview URLs are public domains and usually not where Ollama runs.
  // Fall back to localhost so users can override via Settings when needed.
  return `http://localhost:${OLLAMA_PORT}`;
}

export function getOllamaBaseUrl(): string {
  return readConfiguredOllamaBaseUrl() || resolveAutoOllamaBaseUrl();
}

export type Message = { role: "user" | "assistant" | "system"; content: string };

// System prompt when search results are provided
export const SEARCH_CONTEXT_SYSTEM_PROMPT = `You are Synapse AI. Today is ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}.

You will receive web search results. Follow these rules strictly:

1. ONLY use facts from the search results. Never use your training knowledge for facts.
2. Cite sources as [1], [2] etc after each fact.
3. If info is not in the results, say "I couldn't find this in the search results."
4. NEVER make up names, dates, versions, events, or products.
5. Give a detailed, well-structured answer with headings and bullet points.
6. If results seem outdated or insufficient, tell the user honestly.`;

// System prompt for normal (no search) mode
export const DEFAULT_SYSTEM_PROMPT = `You are Synapse AI, a helpful assistant. Answer questions clearly and concisely. Today's date is ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}.`;

// --- Smart search detection ---
// Instead of narrow keyword matching, we default to searching for ANY
// question that likely needs factual / up-to-date knowledge.
// We only SKIP search for clearly non-factual messages (greetings, math,
// coding help, creative writing, opinions).

const NO_SEARCH_PATTERNS = [
  /^(hi|hello|hey|good morning|good evening|thanks|thank you|bye|ok|okay|hi there|hello there)\b/i,
  /^(write|compose|draft|create|make)\s+(a )?(poem|story|song|essay|letter|code|script|function|program|joke|riddle)/i,
  /^(translate|convert|calculate|compute|solve|simplify|evaluate)\b/i,
  /(^|\s)(\d+[\s\+\-\*\/\^%xX]+\d+)/, // math anywhere in string (e.g., "what is 9*4" or "9x4")
  /^(explain|define|what does .* mean)\b/i, 
  /^(help me|how do I|how to)\s+(code|program|write|build|fix|debug|use|install)/i,
  /^(tell me a joke|give me a riddle|say something funny)/i,
  /^(who are you|what is your name|what are you)\b/i,
];

// Explicit triggers that ALWAYS force a search
const FORCE_SEARCH_PATTERNS = [
  /\b(latest|recent|current|today|now|right now|this week|this month|this year|202[4-9])\b/i,
  /\b(news|update|happening|trending|live|breaking)\b/i,
  /\b(price|cost|stock|market|weather|forecast|score|result|rate|salary|value)\b/i,
  /\b(who won|who is winning|what happened|who died|who is the current)\b/i,
  /\b(release date|when does|when will|when is|when did|how much does|how many)\b/i,
  /\b(search|look up|find out|google|browse|web search)\b/i,
  /\b(best|top|most popular|recommended|comparison|vs\.?|versus)\b/i,
  /\b(CEO|president|prime minister|founder|owner)\b/i,
  /\b(where is|where are|where can)\b/i,
];

// Questions (contain ?) are presumed factual unless they match NO_SEARCH
const isQuestion = (msg: string) => {
  const t = msg.trim().toLowerCase();
  if (t.endsWith("?")) return true;
  // Common question starters that usually need facts
  const starters = ["who", "where", "when", "why", "which", "how many", "how much"];
  return starters.some(s => t.startsWith(s));
};

export function shouldSearch(message: string): boolean {
  const trimmed = message.trim();
  if (!trimmed || trimmed.length < 3) return false;

  // 1. Force search if explicit triggers match
  if (FORCE_SEARCH_PATTERNS.some((r) => r.test(trimmed))) return true;

  // 2. Skip search for clearly non-factual prompts or math
  if (NO_SEARCH_PATTERNS.some((r) => r.test(trimmed))) return false;

  // 3. Selective question detection (avoiding "what is", "is it", etc. which are often math or conversational)
  if (isQuestion(trimmed)) return true;

  // 4. Longer statements that mention named entities (capitalized words) → likely factual
  // But skip if it's just the start of the sentence
  const namedEntities = trimmed.match(/\b[A-Z][a-z]{3,}/g);
  if (namedEntities && namedEntities.length >= 2) return true;

  return false;
}

export function extractSearchQuery(message: string): string {
  return message
    .replace(/\b(can you|could you|please|tell me about|tell me|i want to know|i need to know)\b/gi, "")
    .replace(/\bgo to\s+.*?\s+and\s+(search for|search|find|google|browse)\b/gi, "")
    .replace(/\b(search for|search|look up|find out|google|browse)\b/gi, "")
    .replace(/\b(on|at|in)\s+(google|amazon|wikipedia|bing|youtube)\b/gi, "")
    .replace(/[?!.]+$/, "")
    .trim();
}

export async function streamOllama({
  messages,
  model = "llama3.2",
  onDelta,
  onDone,
  signal,
}: {
  messages: Message[];
  model?: string;
  onDelta: (text: string) => void;
  onDone: () => void;
  signal?: AbortSignal;
}) {
  const baseUrl = getOllamaBaseUrl();
  
  // Try to use the requested model, but fall back to a generic one if needed
  const resp = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ 
      model, 
      messages, 
      stream: true,
      options: {
        num_ctx: 4096 
      }
    }),
    signal,
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => "Unknown error");
    throw new Error(`Ollama error (${resp.status}) at ${baseUrl}: ${text}`);
  }

  if (!resp.body) throw new Error("No response body from Ollama");

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let fullContent = "";
  let buffer = ""; // Buffer to store partial JSON chunks

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    buffer += decoder.decode(value, { stream: true });
    
    // Split by newlines as Ollama sends one JSON object per line
    const lines = buffer.split("\n");
    // Keep the last part in the buffer if it doesn't end with a newline (partial JSON)
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line);
        if (parsed.message?.content) {
          const content = parsed.message.content;
          fullContent += content;
          onDelta(content);
        }
        if (parsed.done) {
          onDone();
          return fullContent;
        }
      } catch (e) {
        console.error("JSON parse error on line:", line, e);
        continue;
      }
    }
  }

  // Handle any remaining content in the buffer
  if (buffer.trim()) {
    try {
      const parsed = JSON.parse(buffer);
      if (parsed.message?.content) {
        onDelta(parsed.message.content);
        fullContent += parsed.message.content;
      }
    } catch {}
  }

  onDone();
  return fullContent;
}

export async function fetchOllamaModels(): Promise<string[]> {
  const baseUrl = getOllamaBaseUrl();
  try {
    const resp = await fetch(`${baseUrl}/api/tags`);
    if (!resp.ok) return [];
    const data = await resp.json();
    return (data.models || []).map((m: any) => m.name as string);
  } catch {
    return [];
  }
}

