# Viral Shorts Evolve

An autonomous, ASI-Evolve-style loop that designs, renders, and self-improves
viral YouTube Shorts about human-body and human-mind facts.

> Inspired by [GAIR-NLP/ASI-Evolve](https://github.com/GAIR-NLP/ASI-Evolve).
> Same `LEARN → DESIGN → EXPERIMENT → ANALYZE` core loop. Different domain.

```
        ┌────────────┐
        │ Cognition  │  ← seeded with viral patterns + 20 human facts
        │   Store    │  ← lessons accumulate every round
        └─────┬──────┘
              ▼                                ┌──────────────┐
   ┌──── Researcher ────► Proposal ───────►   │  Engineer    │
   │       (LLM or                            │  TTS + viz + │
   │     template)                            │  ffmpeg      │
   │                                          └──────┬───────┘
   │                                                 │
   │                                                 ▼
   │                                            final.mp4
   │                                          + metadata.json
   │                                                 │
   │      Lesson ◄───── Analyzer ◄──── Score ◄──── Virality
   └──────────────                                  scorer
        appended to
        Cognition Store
```

The whole pipeline is **free**. No paid TTS, no paid video API, no paid LLM:
- TTS via Microsoft Edge's free voices (`edge-tts`).
- Visuals via Pillow (kinetic typography on a drifting gradient).
- Video via a bundled, static `ffmpeg` (`imageio-ffmpeg`).
- LLM is **optional** — the system ships a template-mode Researcher that
  produces postable Shorts with zero API key. Plug a free Groq / OpenRouter
  key in to upgrade quality.

## Install

```bash
pip install -r viral_shorts/requirements.txt
```

## Run

```bash
# 5 Shorts in one go, default channel handle
python -m viral_shorts.main --steps 5 --workdir ./vs_run
```

Outputs:

```
vs_run/
├── cognition.json       # patterns, facts, accumulated lessons
├── experiments.json     # full DB of every Short the loop produced
├── manifest.json        # ranked list of ready-to-post Shorts
└── outputs/
    ├── short_001/
    │   ├── final.mp4         ← upload this to YouTube Shorts
    │   ├── voice.mp3
    │   ├── script.txt
    │   ├── thumb.jpg
    │   └── metadata.json     ← title / description / hashtags
    ├── short_002/...
```

## Optional: enable LLM mode (still free)

Grab a free key from any OpenAI-compatible provider, e.g.
[Groq Cloud](https://console.groq.com/keys) (free tier, fast Llama 3.3-70B):

```bash
export VS_LLM_API_KEY=gsk_...
# the defaults already point to Groq:
# export VS_LLM_BASE_URL=https://api.groq.com/openai/v1
# export VS_LLM_MODEL=llama-3.3-70b-versatile

python -m viral_shorts.main --steps 5
```

OpenRouter free models, Gemini's OpenAI-compat layer, or a local Ollama
all work with the same env vars — set `VS_LLM_BASE_URL` and `VS_LLM_MODEL`.

## How it improves over time

1. **First round**: the Researcher picks a fact, applies all viral patterns
   uniformly, renders, scores.
2. **Subsequent rounds**: the parent sampler (UCB1 by default) picks
   high-scoring prior Shorts to guide the Researcher; the Analyzer rewards
   the patterns those winners used; the cognition store retrieves them
   more often. Each high-water-mark round writes a new "lesson" the
   Researcher reads next time.
3. **After ~10–20 rounds** the system converges on phrasings, hooks, and
   pacing that consistently score 80+ on the virality heuristic.

## What "ready to post" means

Every `final.mp4` is:
- 1080×1920 (9:16) at 24 fps, H.264 + AAC, `+faststart` for fast preview
- 25–55 seconds (Shorts-eligible)
- Hard-burned kinetic captions (works without subtitles being toggled)
- Channel handle pinned, progress bar at bottom

`metadata.json` gives you the title, description, hashtag stack, and tags
to paste into the YouTube uploader. You can also drive the YouTube Data
API with that JSON if you want full automation.

## Configuration knobs

See `viral_shorts/config.yaml`. CLI flags override config; env vars
override LLM block.

## Files

| Path | Role |
|------|------|
| `cognition/store.py` | Keyword-scored knowledge store (patterns + facts + lessons). |
| `cognition/seeds.py` | 10 viral patterns + 20 starter human facts. |
| `database/store.py`  | Experiment DB with UCB1 / greedy / random sampling. |
| `pipeline/researcher.py` | DESIGN: produces script + title + hashtags. |
| `pipeline/engineer.py`   | EXPERIMENT: renders TTS → frames → MP4. |
| `pipeline/analyzer.py`   | ANALYZE: rewards patterns, writes lessons. |
| `render/tts.py`          | edge-tts wrapper with word-level timing. |
| `render/visuals.py`      | Kinetic-typography frame generator. |
| `render/compose.py`      | ffmpeg encoder. |
| `scoring/virality.py`    | The "evaluator" — scores hook, pacing, novelty… |
| `llm/client.py`          | Tiny urllib OpenAI-compatible client. |
| `main.py`                | The full Learn → Design → Experiment → Analyze loop. |

## Roadmap

- Pexels / Pixabay free B-roll background
- Whisper-based caption alignment for non-English voices
- Island sampling (MAP-Elites) for genre diversity
- Auto-publish via YouTube Data API
