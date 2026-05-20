"""Visuals: kinetic-typography frames for a 9:16 Short.

Format that consistently performs for fact channels:
  - Dark gradient background (subtly drifts over the duration)
  - Big bold caption phrase (3-4 words) that updates as the voice speaks
  - Channel handle pinned to the bottom

We render PNG frames at low FPS (12) and let ffmpeg upsample. This keeps
us fast and CPU-only with no GPU.
"""
from __future__ import annotations

import math
import os
from dataclasses import dataclass

from PIL import Image, ImageDraw, ImageFont

from .tts import WordTick


W, H = 1080, 1920  # vertical 9:16
FPS = 24


# ---------- font discovery ----------

def _find_font() -> str | None:
    # Try common bundled fonts first; PIL's default is too thin for shorts.
    candidates = [
        "/usr/share/fonts/dejavu-sans-fonts/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/google-noto/NotoSans-Bold.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            return p
    return None


# ---------- caption phrase grouping ----------

@dataclass
class Phrase:
    text: str
    start_ms: int
    end_ms: int


def group_words_into_phrases(words: list[WordTick], max_words: int = 3) -> list[Phrase]:
    """Group word ticks into ~3-word phrases that the eye can grab in one glance."""
    out: list[Phrase] = []
    i = 0
    while i < len(words):
        chunk = words[i : i + max_words]
        if not chunk:
            break
        text = " ".join(w.word for w in chunk).strip()
        # collapse whitespace from punctuation tokens
        text = " ".join(text.split())
        out.append(
            Phrase(
                text=text,
                start_ms=chunk[0].offset_ms,
                end_ms=chunk[-1].offset_ms + chunk[-1].duration_ms,
            )
        )
        i += max_words
    return out


# ---------- background painter ----------

def _gradient_bg(t_norm: float) -> Image.Image:
    """Slow-drifting vertical gradient. t_norm in [0,1]."""
    # We hue-shift over time for subtle motion without being distracting.
    # Two anchor colors interpolated.
    palette = [
        ((10, 10, 25), (30, 10, 60)),     # deep purple
        ((5, 20, 40), (10, 60, 80)),      # ocean
        ((25, 10, 30), (60, 15, 30)),     # crimson
    ]
    idx_f = t_norm * (len(palette))
    i = int(idx_f) % len(palette)
    j = (i + 1) % len(palette)
    blend = idx_f - int(idx_f)

    def lerp(a, b, x):
        return tuple(int(a[k] + (b[k] - a[k]) * x) for k in range(3))

    top = lerp(palette[i][0], palette[j][0], blend)
    bot = lerp(palette[i][1], palette[j][1], blend)

    img = Image.new("RGB", (W, H), top)
    px = img.load()
    for y in range(H):
        f = y / (H - 1)
        c = (
            int(top[0] + (bot[0] - top[0]) * f),
            int(top[1] + (bot[1] - top[1]) * f),
            int(top[2] + (bot[2] - top[2]) * f),
        )
        for x in range(W):
            px[x, y] = c
    return img


# ---------- text drawer ----------

def _wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.ImageFont, max_w: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur = ""
    for w in words:
        trial = (cur + " " + w).strip()
        bbox = draw.textbbox((0, 0), trial, font=font)
        if bbox[2] - bbox[0] <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def _draw_phrase(
    bg: Image.Image,
    phrase_text: str,
    pop: float,
    handle: str,
    progress: float,
    font_path: str | None,
) -> Image.Image:
    """pop: 0..1 anim factor used to scale the text in (snappy ease-out)."""
    img = bg.copy()
    draw = ImageDraw.Draw(img)

    # body text
    base_size = 130
    size = int(base_size * (0.85 + 0.15 * pop))
    font = (
        ImageFont.truetype(font_path, size) if font_path else ImageFont.load_default()
    )
    lines = _wrap_text(draw, phrase_text.upper(), font, max_w=int(W * 0.85))

    # vertical centering
    line_heights = []
    for ln in lines:
        bb = draw.textbbox((0, 0), ln, font=font)
        line_heights.append(bb[3] - bb[1])
    total_h = sum(line_heights) + (len(lines) - 1) * 24
    y = (H - total_h) // 2

    for ln, lh in zip(lines, line_heights):
        bb = draw.textbbox((0, 0), ln, font=font)
        w = bb[2] - bb[0]
        x = (W - w) // 2
        # drop shadow for legibility
        draw.text((x + 6, y + 6), ln, fill=(0, 0, 0), font=font)
        draw.text((x, y), ln, fill=(255, 235, 80), font=font)  # warm yellow pops on dark bg
        y += lh + 24

    # handle (channel) at bottom
    if handle:
        h_font = (
            ImageFont.truetype(font_path, 44) if font_path else ImageFont.load_default()
        )
        bb = draw.textbbox((0, 0), handle, font=h_font)
        hw = bb[2] - bb[0]
        draw.text(
            ((W - hw) // 2 + 3, H - 130 + 3), handle, fill=(0, 0, 0), font=h_font
        )
        draw.text(
            ((W - hw) // 2, H - 130), handle, fill=(255, 255, 255), font=h_font
        )

    # progress bar
    bar_h = 8
    bar_y = H - 60
    draw.rectangle((60, bar_y, W - 60, bar_y + bar_h), fill=(255, 255, 255, 80))
    draw.rectangle(
        (60, bar_y, 60 + int((W - 120) * progress), bar_y + bar_h),
        fill=(255, 235, 80),
    )

    return img


def render_frames(
    phrases: list[Phrase],
    duration_s: float,
    out_dir: str,
    handle: str = "@HumanFactsDaily",
) -> int:
    """Write JPG frames for the whole short. Returns frame count."""
    os.makedirs(out_dir, exist_ok=True)
    font_path = _find_font()
    n_frames = max(1, int(math.ceil(duration_s * FPS)))

    # precompute backgrounds once per second, reuse within the second to save CPU.
    bg_cache: dict[int, Image.Image] = {}

    cur_phrase_idx = 0
    for f in range(n_frames):
        t_ms = int(f * 1000 / FPS)
        # advance phrase pointer
        while (
            cur_phrase_idx < len(phrases) - 1
            and t_ms >= phrases[cur_phrase_idx + 1].start_ms
        ):
            cur_phrase_idx += 1
        ph = phrases[cur_phrase_idx] if phrases else Phrase("", 0, 1000)

        sec = t_ms // 1000
        if sec not in bg_cache:
            bg_cache[sec] = _gradient_bg(min(1.0, sec / max(1, int(duration_s))))
        bg = bg_cache[sec]

        # pop animation: 0->1 over the first 180ms of each phrase
        pop_progress = max(0.0, min(1.0, (t_ms - ph.start_ms) / 180.0))
        pop = 1 - (1 - pop_progress) ** 3  # ease-out cubic

        progress = min(1.0, t_ms / max(1, duration_s * 1000))
        frame = _draw_phrase(bg, ph.text, pop, handle, progress, font_path)
        frame.save(os.path.join(out_dir, f"f_{f:05d}.jpg"), quality=82)

    return n_frames
