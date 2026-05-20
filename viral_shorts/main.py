"""Entry point — runs the full Learn → Design → Experiment → Analyze loop.

Usage:
    python -m viral_shorts.main --steps 5 --workdir ./vs_run \\
        --handle @HumanFactsDaily --algorithm ucb1

After it finishes, every Short lives at:
    {workdir}/outputs/short_{id}/final.mp4   ← upload this
    {workdir}/outputs/short_{id}/metadata.json ← title/desc/hashtags
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
import traceback

# allow running as `python main.py` from inside the package dir
if __package__ in (None, ""):
    HERE = os.path.dirname(os.path.abspath(__file__))
    sys.path.insert(0, os.path.dirname(HERE))
    __package__ = "viral_shorts"

from .cognition.store import CognitionStore
from .cognition.seeds import seed_store
from .database.store import ExperimentDB
from .pipeline import researcher, engineer, analyzer
from .scoring.virality import score as score_script
from .llm import client as llm_client


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Viral Shorts Evolve")
    p.add_argument("--steps", type=int, default=3, help="Evolution rounds (=Shorts to produce)")
    p.add_argument("--workdir", default="./vs_run", help="Where state + outputs live")
    p.add_argument("--handle", default="@HumanFactsDaily", help="Channel handle shown on screen")
    p.add_argument(
        "--algorithm",
        default="ucb1",
        choices=["ucb1", "greedy", "random"],
        help="Parent-trial sampling strategy",
    )
    p.add_argument("--sample-n", type=int, default=3, help="How many parents to show the Researcher")
    p.add_argument("--min-score", type=float, default=70.0,
                   help="If a candidate scores below this we keep it (loop still progresses) "
                        "but log a warning.")
    return p.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)

    workdir = os.path.abspath(args.workdir)
    out_root = os.path.join(workdir, "outputs")
    os.makedirs(out_root, exist_ok=True)

    cog_path = os.path.join(workdir, "cognition.json")
    db_path = os.path.join(workdir, "experiments.json")

    cognition = CognitionStore(cog_path)
    seed_store(cognition)
    db = ExperimentDB(db_path)

    print("=" * 64)
    print(f"Viral Shorts Evolve · steps={args.steps} · algo={args.algorithm}")
    print(f"  workdir : {workdir}")
    print(f"  cognition items: {len(cognition.items)}")
    print(f"  prior trials   : {len(db.nodes)}")
    print(f"  LLM mode       : {'ON' if llm_client.llm_available() else 'OFF (template fallback)'}")
    print("=" * 64)

    start_round = db.round_count() + 1
    for step in range(args.steps):
        round_idx = start_round + step
        t0 = time.time()
        print(f"\n— Round {round_idx} ————————————————")

        # 1) DESIGN
        prop = researcher.propose(
            cognition=cognition,
            db=db,
            sample_n=args.sample_n,
            algorithm=args.algorithm,
        )
        print(f"  · Researcher chose voice={prop.voice}")
        print(f"  · script: {prop.script[:120]}{'...' if len(prop.script)>120 else ''}")

        # 2) EXPERIMENT (render)
        out_dir = os.path.join(out_root, f"short_{round_idx:03d}")
        try:
            render_info = engineer.render(prop, out_dir, handle=args.handle)
        except Exception as e:
            print(f"  ! Engineer failed: {e}")
            traceback.print_exc()
            continue

        # 3) EVALUATE
        v_score, metrics = score_script(
            script=prop.script,
            duration_s=render_info["duration_s"],
            prior_scripts=db.all_scripts(),
        )

        # 4) Persist trial
        node = db.add(
            parent_id=None,  # we don't track per-parent edges here; sampler picks any
            round_idx=round_idx,
            script=prop.script,
            title=prop.title,
            description=prop.description,
            hashtags=prop.hashtags,
            fact_id=prop.fact_id,
            pattern_ids=prop.pattern_ids,
            score=v_score,
            metrics=metrics,
            output_dir=out_dir,
            voice=prop.voice,
        )

        # 5) ANALYZE
        lesson_id = analyzer.analyze(cognition, db, node, metrics)
        elapsed = time.time() - t0
        print(f"  · score = {v_score:.1f}/100   metrics = {metrics}")
        print(f"  · output -> {out_dir}/final.mp4")
        if lesson_id:
            print(f"  · NEW lesson stored ({lesson_id})")
        if v_score < args.min_score:
            print(f"  ! below min_score={args.min_score}, but kept for learning")
        print(f"  · round time {elapsed:.1f}s")

    # ---- summary ----
    print("\n" + "=" * 64)
    print("Top 5 Shorts so far:")
    for n in db.best(5):
        print(f"  [{n.score:5.1f}] r{n.round_idx:>3} · {n.title[:60]}")
        print(f"           -> {n.output_dir}/final.mp4")
    print("=" * 64)

    # write a manifest pointing at every ready-to-post short
    manifest = [
        {
            "id": n.id,
            "round": n.round_idx,
            "score": n.score,
            "title": n.title,
            "description": n.description,
            "hashtags": n.hashtags,
            "voice": n.voice,
            "video": os.path.join(n.output_dir, "final.mp4"),
            "thumb": os.path.join(n.output_dir, "thumb.jpg"),
            "metadata": os.path.join(n.output_dir, "metadata.json"),
        }
        for n in db.best(len(db.nodes))
    ]
    with open(os.path.join(workdir, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    print(f"manifest -> {os.path.join(workdir, 'manifest.json')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
