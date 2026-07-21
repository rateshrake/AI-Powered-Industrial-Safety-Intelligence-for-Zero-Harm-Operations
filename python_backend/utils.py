"""Shared utility helpers — LLM call wrapper, JSON cleaner."""
import asyncio
import json
from config import llm


import os
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()
api_key = os.environ.get("GEMINI_API_KEY")
if api_key:
    genai.configure(api_key=api_key)
# Using flash model for fast agent responses
model = genai.GenerativeModel('gemini-1.5-flash')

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
    """Send a prompt to the Gemini API and return parsed JSON, or None on failure."""
    try:
        def fetch_gemini():
            return model.generate_content(prompt)
        
        response = await asyncio.to_thread(fetch_gemini)
        text = response.text
        clean = clean_json_response(text)
        return json.loads(clean)
    except Exception as e:
        error_msg = str(e)
        print(f"[LLM ERROR] {error_msg}")
        return None
