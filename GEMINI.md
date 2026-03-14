# Synapse AI Project Context

This project is a full-stack AI-powered chat application called **Synapse AI**. It integrates a local Large Language Model (LLM) via Ollama with real-time web search capabilities.

## Project Overview

- **Frontend:** Built with **React**, **Vite**, **TypeScript**, **Tailwind CSS**, and **shadcn/ui**. Located in the `synapse-ai-chat/` directory.
- **Backend (Search API):** A **Flask** (Python) application that provides a search interface using the `duckduckgo_search` library. Located in `synapse-ai-chat/search_api.py`.
- **AI Engine:** Uses **Ollama** for local LLM execution (typically `llama3.2` or similar).
- **Platform:** Designed to run on Linux (Zorion OS).

## Architecture

1.  **React Frontend:** Handles the user interface, chat history, and orchestrates calls to the Search API and Ollama.
2.  **Search API (Port 8888):** A middleware that performs web searches and returns results to the frontend.
3.  **Ollama (Port 11434):** Provides the LLM capabilities.
4.  **Orchestration:** The `start-synapse.sh` script manages starting all three services simultaneously.

## Building and Running

### Prerequisites
- **Node.js & npm/bun:** For the frontend.
- **Python 3.12+:** For the search backend.
- **Ollama:** Must be installed and reachable.

### Initial Setup
1.  **Frontend:**
    ```sh
    cd synapse-ai-chat
    npm install
    ```
2.  **Backend:**
    ```sh
    cd synapse-ai-chat
    python3 -m venv search-venv
    source search-venv/bin/activate
    pip install -r requirements_search.txt
    ```

### Running the Project
The easiest way to start everything is using the provided shell script:
```sh
./start-synapse.sh
```
This script:
- Cleans up existing processes on ports 8080, 8888, and 11434.
- Starts the Ollama server.
- Starts the Flask Search API.
- Starts the Vite development server on port 8080 with LAN access enabled.

## Development Conventions

### Frontend
- **UI Components:** Uses **shadcn/ui** (located in `src/components/ui`). Custom components are in `src/components/synapse`.
- **State Management:** Uses React Context (`AppearanceContext`, `MemoryContext`) and local storage for settings.
- **Styling:** Follows a modern, dark-themed aesthetic using Tailwind CSS and Framer Motion for animations.
- **Lib Directory (`src/lib`):** Contains the core logic for service integrations:
    - `ollama.ts`: Handles streaming completions and smart search detection.
    - `searxng.ts`: Handles communication with the search backend (despite the name, it connects to the Flask `search_api.py`).
    - `url-fetcher.ts`: Logic for scraping webpage content.

### Backend
- **Search Logic:** `search_api.py` uses heuristics to refine search queries and handle recency filters (e.g., "latest", "2025").
- **CORS:** Configured to allow all origins to facilitate local and LAN access.

### Testing
- **Frontend Tests:** Uses **Vitest** and **React Testing Library**. Run with `npm run test`.

## Key Files
- `start-synapse.sh`: Main entry point for the entire system.
- `synapse-ai-chat/search_api.py`: The Flask backend for web search.
- `synapse-ai-chat/src/lib/ollama.ts`: Contains the `shouldSearch` logic and LLM streaming implementation.
- `synapse-ai-chat/src/pages/Chat.tsx`: The main chat interface.
