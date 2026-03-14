# Synapse AI Search System

The previous SearXNG installation has been replaced with a lightweight Python-based Search Proxy that uses DuckDuckGo.

## How it works
1. **Search API**: A Flask application (`search_api.py`) runs on port `8888`.
2. **DuckDuckGo Integration**: It uses the `duckduckgo_search` library to fetch real-time results without requiring any API keys.
3. **Frontend Integration**: The React app (on port `8080`) communicates with this API via the `/searx` proxy defined in `vite.config.ts`.
4. **Ollama Integration**: When a search is triggered, the results are formatted and sent to your Ollama model as context.

## How to run
Simply run the startup script from the project root:
```bash
./start-synapse.sh
```

This will:
- Stop any existing processes on ports 8080 and 8888.
- Start the Search API.
- Start the Vite development server on http://localhost:8080.

## Troubleshooting
- If search results are not appearing, check `search_api.log` in the root folder.
- Ensure Ollama is running at `http://localhost:11434`.
- You can change the model in the Web UI (defaults to `llama3.2`).
