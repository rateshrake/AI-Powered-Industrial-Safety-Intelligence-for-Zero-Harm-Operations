"""
Base Agent — reusable skeleton for every AI agent.

Subclasses only need to implement `build_prompt()` and `handle_result()`.
The run-loop, timing, snapshot capture, and LLM call are handled here.
"""
import asyncio
import json
from datetime import datetime, timezone

import state
from config import AGENT_EVAL_INTERVAL
from utils import ask_llm


class BaseAgent:
    """Abstract base for all autonomous AI agents."""

    name: str = "BaseAgent"
    interval: int = AGENT_EVAL_INTERVAL   # seconds between evaluations

    # ── Override in subclass ──

    def build_prompt(self, telemetry: dict, permits: dict, context: dict) -> str:
        """Return the full LLM prompt. *Must* be overridden."""
        raise NotImplementedError

    def handle_result(self, result: dict) -> None:
        """Process the parsed JSON from the LLM. *Must* be overridden."""
        raise NotImplementedError

    def fallback_result(self, telemetry: dict, permits: dict, context: dict) -> dict | None:
        """Provide a deterministic fallback if the LLM fails (e.g. rate limit)."""
        return None

    # ── Shared machinery ──

    def _snapshot(self) -> tuple[dict, dict, dict]:
        """Take a deep-copy snapshot of all shared state."""
        telemetry = json.loads(json.dumps(state.latest_telemetry))
        permits   = json.loads(json.dumps(state.active_permits))
        context   = {
            "maintenance": json.loads(json.dumps(state.maintenance_schedule)),
            "shifts":      json.loads(json.dumps(state.shift_roster)),
            "incidents":   json.loads(json.dumps(state.incident_history)),
            "compliance":  json.loads(json.dumps(state.compliance_records)),
        }
        return telemetry, permits, context

    async def run_forever(self):
        """Main loop — evaluate, call LLM, handle result, sleep."""
        print(f"[AGENT] {self.name} started (interval={self.interval}s)")
        import time
        last_eval = 0
        
        while True:
            sleep_task = asyncio.create_task(asyncio.sleep(self.interval))
            event_task = asyncio.create_task(state.threshold_alert_event.wait())
            
            done, pending = await asyncio.wait(
                [sleep_task, event_task],
                return_when=asyncio.FIRST_COMPLETED
            )
            
            for t in pending:
                t.cancel()
                
            if event_task in done:
                # Debounce triggered runs (max 1 per 5 seconds)
                if time.time() - last_eval < 5.0:
                    await asyncio.sleep(1.0)
                    continue
                state.threshold_alert_event.clear()
                
            last_eval = time.time()

            try:
                telemetry, permits, context = self._snapshot()
                prompt = self.build_prompt(telemetry, permits, context)
                result = await ask_llm(prompt)
                
                # If LLM failed (rate limit, etc.), use the deterministic fallback
                if not result:
                    result = self.fallback_result(telemetry, permits, context)
                
                if result:
                    self.handle_result(result)
            except Exception as e:
                print(f"[AGENT:{self.name}] error: {e}")
