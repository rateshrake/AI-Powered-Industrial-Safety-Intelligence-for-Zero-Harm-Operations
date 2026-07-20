"""Shared utility helpers — LLM call wrapper, JSON cleaner."""
import asyncio
import json
from config import llm


def clean_json_response(text: str) -> str:
    """Strip markdown fences from an LLM response."""
    text = text.strip()
    if text.startswith("```json"):
        text = text[7:]
    elif text.startswith("```"):
        text = text[3:]
    if text.endswith("```"):
        text = text[:-3]
    return text.strip()


async def ask_llm(prompt: str) -> dict | None:
    """Send a prompt to local Ollama and return parsed JSON, or None on failure."""
    import requests
    url = "http://localhost:11434/api/generate"
    payload = {
        "model": "qwen2.5:3b",
        "prompt": prompt,
        "stream": False
    }

    try:
        def fetch_ollama():
            return requests.post(url, json=payload, timeout=30)
        
        response = await asyncio.to_thread(fetch_ollama)
        response.raise_for_status()
        
        text = response.json().get('response', '')
        clean = clean_json_response(text)
        return json.loads(clean)
    except Exception as e:
        error_msg = str(e)
        print(f"[LLM ERROR] {error_msg}")
        return None
