"""Heuristic virality scorer for short-form text.

This is the *evaluator* in the ASI-Evolve sense: it takes a candidate
(a script + render metrics) and returns a scalar score plus a metric
breakdown the Analyzer can turn into lessons.

Score is in 0..100. The components:

  hook         (0-25)  first-12-words signal: numbers, questions, contradictions
  pacing       (0-15)  words per second close to 2.8
  length       (0-15)  duration in 25..50s sweet spot
  pattern_int  (0-10)  "But here's", "And", numeric beats every ~6s
  cta          (0-10)  ends in question / direct ask
  emotion      (0-10)  density of high-arousal words
  novelty      (0-10)  1 - max ngram overlap with prior trials
  concrete     (0-5)   has measurable units / numbers in the body
"""
from __future__ import annotations

import re
from collections import Counter

# rough but effective vocabularies
_EMOTION_WORDS = {
    "insane", "wild", "shocking", "unbelievable", "weird", "strange",
    "incredible", "mind-blowing", "blew", "stunning", "bizarre", "creepy",
    "horrifying", "amazing", "fascinating", "obsessed", "secret", "hidden",
    "mysterious", "terrifying", "gross", "disgusting", "beautiful", "wow",
    "ridiculous", "absurd", "impossible", "freaky", "spectacular",
}
_HOOK_STARTERS = {
    "did", "you", "your", "here's", "heres", "this", "what", "why",
    "imagine", "watch", "listen", "ever", "look",
}
_QUESTION_END = re.compile(r"[?]\s*$")
_NUM = re.compile(r"\b\d[\d,\.]*\b")


def _ngrams(tokens: list[str], n: int) -> set[tuple]:
    return {tuple(tokens[i : i + n]) for i in range(0, max(0, len(tokens) - n + 1))}


def _tokens(text: str) -> list[str]:
    return re.findall(r"[a-zA-Z']+|\d[\d,\.]*", text.lower())


def score(
    script: str,
    duration_s: float,
    prior_scripts: list[str] | None = None,
) -> tuple[float, dict]:
    prior_scripts = prior_scripts or []
    metrics: dict = {}
    s = script.strip()
    toks = _tokens(s)
    n_words = len(toks)

    # ---- hook (0-25)
    first12 = toks[:12]
    hook = 0.0
    if first12 and first12[0] in _HOOK_STARTERS:
        hook += 8
    if any(_NUM.fullmatch(t) for t in first12):
        hook += 8
    # contradiction / negation cue
    if any(t in {"but", "however", "actually", "no", "not"} for t in first12):
        hook += 4
    # avoid bland filler ("hey guys", "today we're")
    bland = {"hey", "today", "guys", "everyone"}
    if first12 and first12[0] in bland:
        hook -= 5
    hook = max(0, min(25, hook + 5))  # +5 baseline so a sane hook lands ~ 13-25
    metrics["hook"] = round(hook, 2)

    # ---- pacing (0-15)
    wps = n_words / max(0.5, duration_s)
    # gauss-ish around 2.8
    pace = 15 * max(0.0, 1 - abs(wps - 2.8) / 1.5)
    metrics["pacing"] = round(pace, 2)
    metrics["wps"] = round(wps, 2)

    # ---- length (0-15)
    if 25 <= duration_s <= 50:
        length = 15.0
    elif 18 <= duration_s < 25:
        length = 9.0
    elif 50 < duration_s <= 58:
        length = 9.0
    else:
        length = 3.0
    metrics["length"] = round(length, 2)
    metrics["duration_s"] = round(duration_s, 2)

    # ---- pattern interrupts (0-10)
    interrupts = sum(
        s.lower().count(p)
        for p in ("but here", "and that's", "wait", "now ", "imagine", "but ")
    )
    interrupts += len(_NUM.findall(s)) // 2
    pattern_score = min(10.0, interrupts * 2.5)
    metrics["pattern_interrupts"] = round(pattern_score, 2)

    # ---- CTA (0-10)
    last = s.split(".")[-2] if s.endswith(".") and "." in s[:-1] else s.split(".")[-1]
    cta = 0.0
    if _QUESTION_END.search(s):
        cta += 6
    cta_kw = ("comment", "follow", "tell me", "what do you think", "shocked")
    if any(k in s.lower() for k in cta_kw):
        cta += 5
    cta = min(10.0, cta)
    metrics["cta"] = round(cta, 2)

    # ---- emotion (0-10)
    em = sum(1 for t in toks if t in _EMOTION_WORDS)
    emotion = min(10.0, em * 2.5)
    metrics["emotion"] = round(emotion, 2)

    # ---- novelty (0-10)
    cur4 = _ngrams(toks, 4)
    if not prior_scripts or not cur4:
        nov = 10.0
    else:
        max_overlap = 0.0
        for p in prior_scripts:
            ptoks = _tokens(p)
            p4 = _ngrams(ptoks, 4)
            if not p4:
                continue
            overlap = len(cur4 & p4) / max(1, len(cur4))
            max_overlap = max(max_overlap, overlap)
        nov = max(0.0, 10 * (1 - max_overlap))
    metrics["novelty"] = round(nov, 2)

    # ---- concreteness (0-5)
    concrete = 0.0
    nums = _NUM.findall(s)
    if nums:
        concrete += min(3.0, len(nums))
    units = ("ms", "kg", "lb", "%", "trillion", "billion", "million", "seconds", "minutes")
    if any(u in s.lower() for u in units):
        concrete += 2
    concrete = min(5.0, concrete)
    metrics["concrete"] = round(concrete, 2)

    total = hook + pace + length + pattern_score + cta + emotion + nov + concrete
    metrics["total"] = round(total, 2)
    return total, metrics
