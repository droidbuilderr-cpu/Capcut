"""ffmpeg composer: glue frames + audio into a 1080x1920 MP4 ready for YouTube Shorts."""
from __future__ import annotations

import os
import shutil
import subprocess

import imageio_ffmpeg


def _ffmpeg() -> str:
    # Prefer system ffmpeg if installed; otherwise the bundled static build.
    sys_path = shutil.which("ffmpeg")
    if sys_path:
        return sys_path
    return imageio_ffmpeg.get_ffmpeg_exe()


def compose(
    frames_dir: str,
    audio_path: str,
    out_path: str,
    fps: int = 24,
) -> str:
    """Encode frames + mp3 into out_path (mp4, h264 + aac)."""
    os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)
    ffmpeg = _ffmpeg()

    cmd = [
        ffmpeg,
        "-y",
        "-framerate", str(fps),
        "-i", os.path.join(frames_dir, "f_%05d.jpg"),
        "-i", audio_path,
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-preset", "veryfast",
        "-crf", "23",
        "-c:a", "aac",
        "-b:a", "160k",
        "-shortest",
        "-movflags", "+faststart",
        out_path,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"ffmpeg failed (code {proc.returncode}):\n"
            f"STDOUT:\n{proc.stdout[-2000:]}\n"
            f"STDERR:\n{proc.stderr[-2000:]}"
        )
    return out_path
