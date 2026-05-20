"""Tiny LLM client.

Strategy:
  - If env var VS_LLM_API_KEY is set, talk to any OpenAI-compatible
    endpoint (Groq free tier, OpenRouter free models, Together,
    Gemini's OpenAI-compat layer, or local Ollama). No SDK needed —
    we just POST JSON via urllib so we have zero extra deps.
  - Otherwise, return None and let the caller use its template fallback.

This means the system is 100% free out of the box, but plugs into a
better LLM the moment the user adds a free API key.
"""
from __future__ import annotations

import json
import os
import urllib.request
import urllib.error


DEFAULT_TIMEOUT = 60


def llm_available() -> bool:
    return bool(os.environ.get("VS_LLM_API_KEY"))


def chat(
    messages: list[dict],
    model: str | None = None,
    base_url: str | None = None,
    temperature: float = 0.9,
    max_tokens: int = 800,
    timeout: int = DEFAULT_TIMEOUT,
) -> str | None:
    """OpenAI-compatible chat completion. Returns text or None."""
    api_key = os.environ.get("VS_LLM_API_KEY")
    if not api_key:
        return None

    base_url = base_url or os.environ.get(
        "VS_LLM_BASE_URL", "https://api.groq.com/openai/v1"
    )
    model = model or os.environ.get("VS_LLM_MODEL", "llama-3.3-70b-versatile")

    url = base_url.rstrip("/") + "/chat/completions"
    payload = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return data["choices"][0]["message"]["content"]
    except (urllib.error.URLError, urllib.error.HTTPError, KeyError, json.JSONDecodeError) as e:
        # Fail soft — caller will fall back to templates.
        print(f"[llm] request failed, falling back to offline template: {e}")
        return None
