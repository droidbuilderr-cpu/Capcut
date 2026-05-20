# Viral Shorts Evolve

Two surfaces, one ASI-Evolve&ndash;style loop for autonomous viral
YouTube Shorts about human facts.

## 1. Web studio (Vercel-deployable, this repo root)

A Next.js 14 app that runs the *brain* of the pipeline on Vercel:
Researcher → Scorer → free Edge TTS, with a 9:16 kinetic-caption preview.

```bash
npm install
npm run dev          # http://localhost:3000
# or
npm run build && npm start
```

API routes:
| Route | Method | Purpose |
|---|---|---|
| `/api/facts` | GET | seed facts + viral patterns |
| `/api/researcher` | POST | propose a script + score (LLM or template) |
| `/api/score` | POST | re-score any script + duration |
| `/api/tts` | POST | edge-tts MP3 + word timings (no API key) |

Set `VS_LLM_API_KEY` in Vercel env (Groq / OpenRouter / Gemini OpenAI-compat)
to upgrade the Researcher from template mode to LLM mode.

## 2. Python CLI (`viral_shorts/`)

The original autonomous loop that renders **ready-to-post 1080×1920 MP4s**
locally — see [`viral_shorts/README.md`](./viral_shorts/README.md).

```bash
pip install -r viral_shorts/requirements.txt
python -m viral_shorts.main --steps 10 --workdir ./vs_run
```

Both surfaces share the same patterns, fact pool, and virality-scoring
heuristic, so a script that scores 79.4 in the CLI scores 79.4 in the studio.

## Roadmap

- **Pass 2**: FFmpeg.wasm in-browser MP4 export so the studio produces the
  exact same output as the Python CLI, and Vercel-KV-backed cognition store
  so lessons persist across sessions.
- Royalty-free music bed picker.
- YouTube Data API auto-publish.

Inspired by [GAIR-NLP/ASI-Evolve](https://github.com/GAIR-NLP/ASI-Evolve).
