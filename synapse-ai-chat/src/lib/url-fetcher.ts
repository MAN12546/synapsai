// Detect URLs in text
const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;

export function extractUrls(text: string): string[] {
  return text.match(URL_REGEX) || [];
}

export function hasUrls(text: string): boolean {
  return URL_REGEX.test(text);
}

// Multiple CORS proxies for fallback
const PROXIES = [
  (url: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  (url: string) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
  (url: string) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}`,
  // Google cache fallback
  (url: string) => `https://webcache.googleusercontent.com/search?q=cache:${encodeURIComponent(url)}`,
];

export async function fetchUrlContent(url: string): Promise<string> {
  // Try direct fetch first (works for some sites)
  for (const proxy of PROXIES) {
    try {
      const proxyUrl = proxy(url);
      const resp = await fetch(proxyUrl, {
        signal: AbortSignal.timeout(15000),
        headers: {
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.5",
        },
      });
      if (!resp.ok) continue;
      const html = await resp.text();
      if (html.length < 100) continue;
      const text = htmlToText(html, url);
      if (text.length > 80) return text;
    } catch { continue; }
  }

  // Try a reader-mode API as last resort
  try {
    const readerUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(`https://r.jina.ai/${url}`)}`;
    const resp = await fetch(readerUrl, { signal: AbortSignal.timeout(15000) });
    if (resp.ok) {
      const text = await resp.text();
      if (text.length > 100) {
        const maxLen = 4000;
        const trimmed = text.length > maxLen ? text.slice(0, maxLen) + `\n\n[... truncated, ${text.length} total chars]` : text;
        return `[Content from ${url}]:\n${trimmed}`;
      }
    }
  } catch {}

  return `[Content from ${url}]:\nUnable to fetch this page's content. The site may require JavaScript, authentication, or block automated access. You can still try to answer based on the URL itself.`;
}

function htmlToText(html: string, url: string): string {
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[\s\S]*?<\/nav>/gi, "")
    .replace(/<footer[\s\S]*?<\/footer>/gi, "")
    .replace(/<header[\s\S]*?<\/header>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

  const maxLen = 4000;
  if (text.length > maxLen) {
    text = text.slice(0, maxLen) + `\n\n[... truncated, ${text.length} total characters from ${url}]`;
  }

  return `[Content from ${url}]:\n${text}`;
}