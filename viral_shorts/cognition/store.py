"""Cognition Store.

A simple JSON-backed knowledge store for two kinds of items:
  - "pattern": viral-hook / retention / CTA heuristics learned over time
  - "fact":    seed knowledge about human facts the Researcher can build on

Inspired by ASI-Evolve's CognitionStore but stripped of FAISS/embeddings;
we use simple keyword retrieval so the system runs free with zero deps.
"""
from __future__ import annotations

import json
import os
import re
import time
import uuid
from dataclasses import dataclass, field, asdict
from typing import Any


_TOK = re.compile(r"[a-z0-9]+")


def _tokens(text: str) -> set[str]:
    return set(_TOK.findall((text or "").lower()))


@dataclass
class CogItem:
    id: str
    kind: str  # "pattern" | "fact" | "lesson"
    title: str
    content: str
    tags: list[str] = field(default_factory=list)
    score: float = 0.0  # rolling success signal (lessons promote patterns that worked)
    used: int = 0
    created_at: float = field(default_factory=time.time)


class CognitionStore:
    def __init__(self, path: str):
        self.path = path
        os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
        self.items: dict[str, CogItem] = {}
        self._load()

    # ---------------- persistence ----------------
    def _load(self) -> None:
        if not os.path.exists(self.path):
            return
        with open(self.path, "r", encoding="utf-8") as f:
            data = json.load(f)
        for raw in data.get("items", []):
            item = CogItem(**raw)
            self.items[item.id] = item

    def save(self) -> None:
        with open(self.path, "w", encoding="utf-8") as f:
            json.dump(
                {"items": [asdict(v) for v in self.items.values()]},
                f, indent=2, ensure_ascii=False,
            )

    # ---------------- mutation -------------------
    def add(self, kind: str, title: str, content: str, tags: list[str] | None = None) -> str:
        item = CogItem(
            id=str(uuid.uuid4())[:8],
            kind=kind,
            title=title,
            content=content,
            tags=tags or [],
        )
        self.items[item.id] = item
        self.save()
        return item.id

    def add_many(self, items: list[dict[str, Any]]) -> list[str]:
        ids = []
        for it in items:
            ids.append(self.add(
                kind=it.get("kind", "pattern"),
                title=it["title"],
                content=it["content"],
                tags=it.get("tags", []),
            ))
        return ids

    def update_score(self, item_id: str, delta: float) -> None:
        if item_id in self.items:
            self.items[item_id].score += delta
            self.items[item_id].used += 1
            self.save()

    # ---------------- retrieval ------------------
    def retrieve(
        self,
        query: str = "",
        kind: str | None = None,
        top_k: int = 6,
    ) -> list[CogItem]:
        """Score-aware keyword retrieval.

        Score = jaccard(query, item) + 0.05 * rolling_score - 0.01 * times_used
        (we slightly penalize re-use so the loop doesn't tunnel-vision.)
        """
        q = _tokens(query)
        scored: list[tuple[float, CogItem]] = []
        for it in self.items.values():
            if kind and it.kind != kind:
                continue
            it_tok = _tokens(it.title + " " + it.content + " " + " ".join(it.tags))
            inter = len(q & it_tok)
            union = max(1, len(q | it_tok))
            jaccard = inter / union if q else 0.0
            base = jaccard + 0.05 * it.score - 0.01 * it.used
            # always give *something* a chance even with empty query
            if not q:
                base += 0.5
            scored.append((base, it))
        scored.sort(key=lambda t: t[0], reverse=True)
        return [it for _, it in scored[: top_k]]

    def all(self, kind: str | None = None) -> list[CogItem]:
        return [it for it in self.items.values() if not kind or it.kind == kind]
