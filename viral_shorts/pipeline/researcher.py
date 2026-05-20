"""Researcher agent.

Reads from cognition store + experiment DB, then DESIGNS the next
Short candidate. Two modes:

  1. LLM mode (preferred, free if you grab a Groq / OpenRouter key)
  2. Template mode (zero-API, ships with a curated viral skeleton)

Returns a `Proposal`: script, title, description, hashtags, plus the
fact_id and pattern_ids the candidate is built on. The Engineer takes
that and renders the actual MP4.
"""
from __future__ import annotations

import json
import random
import re
from dataclasses import dataclass, field

from ..cognition.store import CognitionStore, CogItem
from ..database.store import ExperimentDB, TrialNode
from ..llm import client as llm


# A small voice catalog of free Microsoft Edge TTS voices that work
# for English fact channels. (edge-tts uses these without any key.)
VOICE_POOL = [
    "en-US-GuyNeural",       # confident male
    "en-US-AriaNeural",       # warm female
    "en-US-ChristopherNeural",# narrator-style
    "en-GB-RyanNeural",       # British male
    "en-US-JennyNeural",      # crisp female
]


@dataclass
class Proposal:
    script: str
    title: str
    description: str
    hashtags: list[str]
    fact_id: str | None
    pattern_ids: list[str] = field(default_factory=list)
    voice: str = "en-US-GuyNeural"


# ---------------- LLM PROMPTING ----------------

_SYSTEM = (
    "You are the Researcher in an autonomous evolutionary system that writes "
    "viral 25-50 second YouTube Shorts about fascinating facts of the human body and mind. "
    "Every script must:\n"
    "- Start with a hook in the first 8-12 words (ideally a number or a contradiction).\n"
    "- Use one tight fact per Short, with one amplifying detail.\n"
    "- End on a low-stakes question to bait comments.\n"
    "- Read aloud in 25-50 seconds at ~2.8 words per second.\n"
    "- Use concrete, sensory language.\n"
    "Output strictly as JSON with keys: script, title, description, hashtags (list)."
)


def _build_user_prompt(
    fact: CogItem,
    patterns: list[CogItem],
    parents: list[TrialNode],
) -> str:
    pat_block = "\n".join(f"- {p.title}: {p.content}" for p in patterns)
    parent_block = "\n".join(
        f"  [score={p.score:.1f}] {p.title} :: {p.script[:120]}..."
        for p in parents[:3]
    ) or "  (no prior trials yet)"
    return (
        f"FACT TO USE (anchor the Short on this):\n"
        f"  Title: {fact.title}\n  Detail: {fact.content}\n\n"
        f"PATTERNS TO APPLY:\n{pat_block}\n\n"
        f"PRIOR TRIALS (do NOT copy phrasing; learn from what scored higher):\n"
        f"{parent_block}\n\n"
        "Now write the next Short. Respond ONLY with JSON: "
        '{"script":"...","title":"...","description":"...","hashtags":["#shorts","#..."]}'
    )


def _parse_json_safely(raw: str) -> dict | None:
    if not raw:
        return None
    # strip code fences if the model added them
    raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw.strip(), flags=re.MULTILINE)
    # try to find the first JSON object
    m = re.search(r"\{.*\}", raw, re.DOTALL)
    if not m:
        return None
    try:
        return json.loads(m.group(0))
    except json.JSONDecodeError:
        return None


# ---------------- TEMPLATE FALLBACK ----------------

_HOOK_TEMPLATES = [
    "Did you know {teaser}?",
    "Here's something nobody tells you: {teaser}.",
    "{teaser}. And it gets weirder.",
    "Your body just did something insane: {teaser}.",
    "This will sound fake, but {teaser}.",
    "{teaser} — and that's only the beginning.",
]
_AMPLIFIERS = [
    "But here's the wild part:",
    "And that's not even the strange bit.",
    "It gets weirder.",
    "Now think about what that means:",
    "Here's where it breaks your brain:",
]
_CTA_TEMPLATES = [
    "Did you know that? Tell me below.",
    "Which fact about your body shocked you most?",
    "Follow for one weird fact about you, every day.",
    "Comment 'mind blown' if this is new to you.",
    "What other body fact should I cover next?",
]


def _template_proposal(fact: CogItem, patterns: list[CogItem]) -> Proposal:
    teaser = fact.title.lower().rstrip(".")
    # cheap "headline-ify" — capitalize first letter
    teaser = teaser[0].upper() + teaser[1:] if teaser else teaser

    hook = random.choice(_HOOK_TEMPLATES).format(teaser=teaser)
    amp = random.choice(_AMPLIFIERS)
    detail_sentences = re.split(r"(?<=[.!?])\s+", fact.content.strip())
    detail = " ".join(detail_sentences[:2])

    cta = random.choice(_CTA_TEMPLATES)

    script = f"{hook} {amp} {detail} {cta}"

    title_core = fact.title
    title = (title_core[:55] + "…") if len(title_core) > 56 else title_core
    description = (
        f"{fact.title}. {fact.content}\n\n"
        "Follow for one wild fact about the human body every day.\n\n"
        "#shorts #humanbody #facts #didyouknow"
    )
    base_tags = ["#shorts", "#humanbody", "#facts", "#didyouknow"]
    extra = ["#brain"] if "brain" in fact.tags else (["#biology"] if "biology" in fact.tags else [])
    return Proposal(
        script=script,
        title=title,
        description=description,
        hashtags=base_tags + extra,
        fact_id=fact.id,
        pattern_ids=[p.id for p in patterns],
        voice=random.choice(VOICE_POOL),
    )


# ---------------- public API ----------------

def propose(
    cognition: CognitionStore,
    db: ExperimentDB,
    sample_n: int = 3,
    algorithm: str = "ucb1",
) -> Proposal:
    """Design the next Short. Always returns a Proposal."""
    # 1) pick a fact we haven't beaten to death
    facts = cognition.retrieve(query="", kind="fact", top_k=12)
    used_titles = {n.title for n in db.nodes.values()}
    unused = [f for f in facts if f.title not in used_titles]
    fact = random.choice(unused) if unused else random.choice(facts)

    # 2) pull patterns aligned with this fact
    patterns = cognition.retrieve(
        query=" ".join(fact.tags) + " hook retention pacing cta",
        kind="pattern",
        top_k=5,
    )

    # 3) reference top trials for style guidance
    parents = db.sample_parents(n=sample_n, algorithm=algorithm)
    for p in parents:
        db.mark_visited(p.id)

    # 4) try LLM mode
    if llm.llm_available():
        prompt = _build_user_prompt(fact, patterns, parents)
        raw = llm.chat(
            messages=[
                {"role": "system", "content": _SYSTEM},
                {"role": "user", "content": prompt},
            ],
            temperature=0.95,
            max_tokens=600,
        )
        parsed = _parse_json_safely(raw or "")
        if parsed and parsed.get("script"):
            return Proposal(
                script=parsed["script"].strip(),
                title=parsed.get("title", fact.title)[:80],
                description=parsed.get("description", fact.title),
                hashtags=parsed.get("hashtags", ["#shorts", "#humanbody", "#facts"])[:5],
                fact_id=fact.id,
                pattern_ids=[p.id for p in patterns],
                voice=random.choice(VOICE_POOL),
            )

    # 5) zero-API fallback
    return _template_proposal(fact, patterns)
