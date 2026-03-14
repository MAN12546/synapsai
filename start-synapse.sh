#!/bin/bash

# Get the local IP address
LOCAL_IP=$(hostname -I | awk '{print $1}')

echo "Your local IP address is: $LOCAL_IP"
echo "Cleaning up existing processes..."
fuser -k 8080/tcp 2>/dev/null
fuser -k 8888/tcp 2>/dev/null
fuser -k 11434/tcp 2>/dev/null

# 1. Configure and start Ollama for LAN access
export OLLAMA_HOST=0.0.0.0
export OLLAMA_ORIGINS="*"
export OLLAMA_MODEL="qwen2.5:3b" # Default model for search query expansion

echo "Starting Ollama server for LAN access..."
ollama serve > ollama.log 2>&1 &
OLLAMA_PID=$!
sleep 3

# 2. Start Search API in the background
echo "Starting Search API (Port 8888)..."
cd synapse-ai-chat
./search-venv/bin/python3 search_api.py > ../search_api.log 2>&1 &
SEARCH_PID=$!
cd ..

# 3. Start React Frontend with --host flag
echo "Starting Synapse AI Web UI on http://$LOCAL_IP:8080..."
cd synapse-ai-chat
npm run dev -- --port 8080 --host &
VITE_PID=$!
cd ..

echo ""
echo "===================================================="
echo "SYNAPSE AI IS READY!"
echo "Computer: http://localhost:8080"
echo "Phone:    http://$LOCAL_IP:8080"
echo "===================================================="
echo ""
echo "Press Ctrl+C to stop all services."

# Handle exit
trap "kill $OLLAMA_PID $SEARCH_PID $VITE_PID; exit" INT
wait
