"""Free TTS via Microsoft Edge's online voices (no API key, no charge).

We use the `edge-tts` library, which streams the TTS as a single MP3 plus
a list of word-level timing 'WordBoundary' events. We capture both so the
visuals layer can sync big text on screen with each spoken word.
"""
from __future__ import annotations

import asyncio
import os
from dataclasses import dataclass

import edge_tts


@dataclass
class WordTick:
    word: str
    offset_ms: int  # start time
    duration_ms: int


@dataclass
class TTSResult:
    audio_path: str
    duration_s: float
    words: list[WordTick]


async def _async_tts(text: str, voice: str, audio_path: str) -> list[WordTick]:
    communicate = edge_tts.Communicate(
        text=text, voice=voice, rate="+0%", boundary="WordBoundary"
    )
    words: list[WordTick] = []
    with open(audio_path, "wb") as f:
        async for chunk in communicate.stream():
            t = chunk.get("type")
            if t == "audio":
                f.write(chunk["data"])
            elif t == "WordBoundary":
                # edge-tts reports offsets in 100-ns ticks
                offset_ms = int(chunk["offset"] / 10_000)
                duration_ms = int(chunk["duration"] / 10_000)
                words.append(
                    WordTick(
                        word=chunk["text"],
                        offset_ms=offset_ms,
                        duration_ms=duration_ms,
                    )
                )
    return words


def synthesize(text: str, voice: str, audio_path: str) -> TTSResult:
    """Synchronous wrapper. Produces an mp3 + word timings."""
    os.makedirs(os.path.dirname(audio_path) or ".", exist_ok=True)
    words = asyncio.run(_async_tts(text, voice, audio_path))
    if not words:
        raise RuntimeError("edge-tts returned no audio — check network access")
    last = words[-1]
    duration_s = (last.offset_ms + last.duration_ms) / 1000.0
    return TTSResult(audio_path=audio_path, duration_s=duration_s, words=words)
