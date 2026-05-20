"""Analyzer agent: ANALYZE step of the loop.

Takes a finished trial + its score breakdown, and:
  1. Updates the cognition store score on the patterns the trial used
     (so high-performing patterns get retrieved more often).
  2. Distills a 'lesson' note when a trial breaks personal best, so the
     Researcher can see *why* it worked next round.
"""
from __future__ import annotations

from ..cognition.store import CognitionStore
from ..database.store import ExperimentDB, TrialNode


def analyze(
    cognition: CognitionStore,
    db: ExperimentDB,
    trial: TrialNode,
    metrics: dict,
) -> str | None:
    """Returns the lesson id if a new lesson was produced, else None."""
    # 1) propagate signal to patterns used this round
    delta = (trial.score - 60.0) / 20.0  # >60 rewards, <60 punishes, scaled
    for pid in trial.pattern_ids:
        cognition.update_score(pid, delta)

    # 2) decide if this trial is a "personal best" and write a lesson
    best_so_far = max((n.score for n in db.nodes.values() if n.id != trial.id), default=0.0)
    if trial.score <= best_so_far:
        return None

    # build a short, actionable lesson
    strongest = sorted(
        [
            ("hook", metrics.get("hook", 0), 25),
            ("pacing", metrics.get("pacing", 0), 15),
            ("length", metrics.get("length", 0), 15),
            ("pattern_interrupts", metrics.get("pattern_interrupts", 0), 10),
            ("cta", metrics.get("cta", 0), 10),
            ("emotion", metrics.get("emotion", 0), 10),
            ("novelty", metrics.get("novelty", 0), 10),
            ("concrete", metrics.get("concrete", 0), 5),
        ],
        key=lambda x: x[1] / max(1, x[2]),
        reverse=True,
    )
    top = ", ".join(f"{n}={v}" for n, v, _ in strongest[:3])
    title = f"Lesson r{trial.round_idx}: top score {trial.score:.1f}"
    content = (
        f"Best trial so far ({trial.score:.1f}). "
        f"What worked most: {top}. "
        f"Reuse phrasing patterns from this script when proposing future Shorts: "
        f"first 8 words = '{' '.join(trial.script.split()[:8])}'. "
        f"Voice that worked: {trial.voice}."
    )
    return cognition.add(kind="lesson", title=title, content=content, tags=["lesson"])
