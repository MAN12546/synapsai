import requests
import json
OLLAMA_API_URL = "http://127.0.0.1:11434/api/chat"
SEARCH_QUERY_GENERATION_PROMPT = """
You are a search query generation expert. Based on the user's query, generate a JSON array of 3-4 diverse, keyword-focused search queries that will be sent to a search engine.
- Be concise and use keywords.
- Cover different facets of the query.
- Return ONLY the JSON array of strings. Do not include any other text or formatting.
"""
payload = {
    "model": "llama3.2:3b",
    "messages": [
        {"role": "system", "content": SEARCH_QUERY_GENERATION_PROMPT},
        {"role": "user", "content": "who is the ceo of nvidia"}
    ],
    "format": "json",
    "stream": False
}
try:
    print("Testing Ollama JSON chat...")
    response = requests.post(OLLAMA_API_URL, json=payload, timeout=30)
    print(f"Status: {response.status_code}")
    print(f"Response: {response.text}")
except Exception as e:
    print(f"Error: {e}")
