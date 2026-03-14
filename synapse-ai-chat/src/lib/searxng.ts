import { fetchUrlContent } from "./url-fetcher";
import { Message, streamOllama } from "./ollama";

const SEARXNG_BASE_URL = `http://${window.location.hostname}:8888`;

export interface SearchResult {
  title: string;
  url: string;
  content: string;
}

export async function searchSearXNG(
  query: string,
  limit = 8,
  timeRange: "day" | "week" | "month" | "year" | "" = ""
): Promise<SearchResult[]> {
  try {
    const params = new URLSearchParams({
      q: query,
      format: "json",
      categories: "general",
    });
    if (timeRange) {
      params.set("time_range", timeRange);
    }

    const resp = await fetch(`${SEARXNG_BASE_URL}/search?${params}`);
    if (!resp.ok) {
      console.error(`SearXNG request failed with status ${resp.status}`);
      return [];
    }

    const data = await resp.json();
    // Filter out results with empty content and deduplicate by URL
    const seen = new Set<string>();
    return (data.results || [])
      .filter((r: any) => {
        if (!r.content || seen.has(r.url)) return false;
        seen.add(r.url);
        return true;
      })
      .slice(0, limit)
      .map((r: any) => ({
        title: r.title || "",
        url: r.url || "",
        content: r.content || "",
      }));
  } catch (error) {
    console.error("SearXNG search failed:", error);
    return [];
  }
}

// Search with fallback: tries recent first, then broadens if too few results
export async function searchWithFallback(
  query: string,
  wantsRecent: boolean,
  limit = 8
): Promise<SearchResult[]> {
  if (!wantsRecent) {
    return searchSearXNG(query, limit);
  }

  // Start "day" and "week" searches in parallel
  const daySearch = searchSearXNG(query, limit, "day");
  const weekSearch = searchSearXNG(query, limit, "week");

  const dayResults = await daySearch;
  if (dayResults.length >= 3) return dayResults;

  const weekResults = await weekSearch;
  if (weekResults.length >= 3) return weekResults;

  return searchSearXNG(query, limit);
}

export async function checkSearXNGStatus(): Promise<boolean> {
  try {
    const resp = await fetch(`${SEARXNG_BASE_URL}/health`);
    return resp.ok;
  } catch (error) {
    console.error("SearXNG status check failed:", error);
    return false;
  }
}

export function formatSearchResultsForLLM(results: SearchResult[]): string {
  if (results.length === 0) return "No search results found. Tell the user no results were found and suggest they try a different query.";
  return results
    .map((r, i) => `[${i + 1}] Title: ${r.title}\nURL: ${r.url}\nContent: ${r.content}`)
    .join("\n\n");
}

export async function answerUrlQuestion(
  url: string,
  question: string,
  onDelta: (text: string) => void,
  onDone: () => void,
  signal?: AbortSignal
): Promise<void> {
  const content = await fetchUrlContent(url);

  const messages: Message[] = [
    {
      role: 'system',
      content: `You are an AI assistant. You will be provided with the content of a webpage and a question about it. Answer the question based *only* on the provided content. If the content does not contain the answer, say so. Be concise and helpful. Today's date is ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}.`
    },
    {
      role: 'user',
      content: `Here is the content of the page at ${url}:\n\n${content}\n\nHere is the question: ${question}`
    }
  ];

  await streamOllama({
    messages,
    onDelta,
    onDone,
    signal
  });
}
