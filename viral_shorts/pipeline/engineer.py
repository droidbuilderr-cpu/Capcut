"""Engineer agent: takes a Proposal and produces a fully rendered Short folder.

  outputs/short_<id>/
    ├── script.txt
    ├── voice.mp3
    ├── final.mp4
    ├── thumb.jpg
    └── metadata.json   (title, description, hashtags, tags)
"""
from __future__ import annotations

import json
import os
import shutil

from .researcher import Proposal
from ..render import tts as tts_mod
from ..render import visuals as vis_mod
from ..render import compose as compose_mod


def _build_metadata(prop: Proposal) -> dict:
    base_tags = ["shorts", "humanbody", "humanfacts", "didyouknow", "facts", "biology", "psychology"]
    return {
        "title": prop.title,
        "description": prop.description,
        "hashtags": prop.hashtags,
        "tags": base_tags,
        "category": "Education",
        "default_visibility": "public",
        "publish_time": "auto",
    }


def _write_thumb(frames_dir: str, out_path: str) -> None:
    """Pick a frame around 25% of the way through as a thumbnail."""
    frames = sorted(f for f in os.listdir(frames_dir) if f.endswith(".jpg"))
    if not frames:
        return
    pick = frames[len(frames) // 4]
    shutil.copy(os.path.join(frames_dir, pick), out_path)


def render(proposal: Proposal, out_dir: str, handle: str = "@HumanFactsDaily") -> dict:
    os.makedirs(out_dir, exist_ok=True)
    script_path = os.path.join(out_dir, "script.txt")
    audio_path = os.path.join(out_dir, "voice.mp3")
    frames_dir = os.path.join(out_dir, "_frames")
    final_path = os.path.join(out_dir, "final.mp4")
    thumb_path = os.path.join(out_dir, "thumb.jpg")
    meta_path = os.path.join(out_dir, "metadata.json")

    with open(script_path, "w", encoding="utf-8") as f:
        f.write(proposal.script.strip() + "\n")

    # 1) TTS
    tts = tts_mod.synthesize(proposal.script, voice=proposal.voice, audio_path=audio_path)

    # 2) Phrases for kinetic typography
    phrases = vis_mod.group_words_into_phrases(tts.words, max_words=3)

    # 3) Frames
    n_frames = vis_mod.render_frames(
        phrases=phrases,
        duration_s=tts.duration_s,
        out_dir=frames_dir,
        handle=handle,
    )

    # 4) Compose mp4
    compose_mod.compose(frames_dir, audio_path, final_path, fps=vis_mod.FPS)

    # 5) Thumb + metadata
    _write_thumb(frames_dir, thumb_path)
    metadata = _build_metadata(proposal)
    metadata["duration_s"] = round(tts.duration_s, 2)
    metadata["voice"] = proposal.voice
    metadata["frames"] = n_frames
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2, ensure_ascii=False)

    # cleanup heavy frame folder once the mp4 is built
    shutil.rmtree(frames_dir, ignore_errors=True)

    return {
        "duration_s": tts.duration_s,
        "n_frames": n_frames,
        "n_words": len(tts.words),
        "final_mp4": final_path,
        "thumb": thumb_path,
        "metadata_path": meta_path,
    }
