"""Shared configuration — Gemini model, constants."""
import os
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv()

# ---------- Gemini LLM ----------
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
genai.configure(api_key=GEMINI_API_KEY)

try:
    llm = genai.GenerativeModel("gemini-2.0-flash")
except Exception:
    llm = None

# ---------- Timing ----------
SENSOR_PUBLISH_INTERVAL = 1        # seconds between sensor ticks
AGENT_EVAL_INTERVAL     = 30       # seconds between each agent cycle
WS_FPS                  = 30       # WebSocket frames per second
