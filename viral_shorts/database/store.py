"""Experiment Database.

Every Short the system produces is a 'node' here. Each node has:
  - the script + metadata that produced it
  - the virality score and breakdown
  - the parent node id (so we can trace lineage)
  - the patterns/facts it borrowed from cognition

Sampler chooses which historical node the Researcher should mutate
next. ASI-Evolve uses UCB1 / greedy / random / island; we ship the
first three (island sampling = nice-to-have, omitted for simplicity).
"""
from __future__ import annotations

import json
import math
import os
import random
import time
import uuid
from dataclasses import dataclass, asdict, field
from typing import Any


@dataclass
class TrialNode:
    id: str
    parent_id: str | None
    round_idx: int
    script: str
    title: str
    description: str
    hashtags: list[str]
    fact_id: str | None
    pattern_ids: list[str]
    score: float
    metrics: dict[str, Any]
    output_dir: str  # path to ready-to-post folder
    voice: str = ""
    created_at: float = field(default_factory=time.time)
    visits: int = 1  # for UCB1


class ExperimentDB:
    def __init__(self, path: str):
        self.path = path
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        self.nodes: dict[str, TrialNode] = {}
        self._load()

    # ----- persistence -----
    def _load(self) -> None:
        if not os.path.exists(self.path):
            return
        with open(self.path, "r", encoding="utf-8") as f:
            data = json.load(f)
        for raw in data.get("nodes", []):
            n = TrialNode(**raw)
            self.nodes[n.id] = n

    def save(self) -> None:
        with open(self.path, "w", encoding="utf-8") as f:
            json.dump(
                {"nodes": [asdict(v) for v in self.nodes.values()]},
                f, indent=2, ensure_ascii=False,
            )

    # ----- mutation -----
    def add(self, **kwargs) -> TrialNode:
        node = TrialNode(id=str(uuid.uuid4())[:8], **kwargs)
        self.nodes[node.id] = node
        self.save()
        return node

    def mark_visited(self, node_id: str) -> None:
        if node_id in self.nodes:
            self.nodes[node_id].visits += 1
            self.save()

    # ----- sampling -----
    def sample_parents(self, n: int = 3, algorithm: str = "ucb1") -> list[TrialNode]:
        if not self.nodes:
            return []
        nodes = list(self.nodes.values())

        if algorithm == "random":
            return random.sample(nodes, min(n, len(nodes)))

        if algorithm == "greedy":
            return sorted(nodes, key=lambda x: x.score, reverse=True)[:n]

        # UCB1 (default): exploit best score + sqrt(2 ln N / visits) exploration term
        total = sum(x.visits for x in nodes)
        log_total = math.log(max(2, total))

        def ucb(node: TrialNode) -> float:
            avg = node.score / 100.0  # score in 0..100 → 0..1
            exploration = math.sqrt(2 * log_total / max(1, node.visits))
            return avg + 0.4 * exploration

        return sorted(nodes, key=ucb, reverse=True)[:n]

    def best(self, n: int = 5) -> list[TrialNode]:
        return sorted(self.nodes.values(), key=lambda x: x.score, reverse=True)[:n]

    def round_count(self) -> int:
        if not self.nodes:
            return 0
        return max((n.round_idx for n in self.nodes.values()), default=0)

    def all_scripts(self) -> list[str]:
        return [n.script for n in self.nodes.values()]
