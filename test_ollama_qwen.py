from langchain_ollama import ChatOllama
import asyncio

async def test():
    llm = ChatOllama(model="qwen2.5:3b", num_ctx=4096, temperature=0.0)
    try:
        response = await llm.ainvoke("Hi, what is the price of samsung s26 ultra? Just give a placeholder guess.")
        print(f"Response: {response.content}")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(test())
