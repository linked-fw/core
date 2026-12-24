"""Where the wire contract is. The only place that knows."""

import json
import os
from pathlib import Path
from typing import Any

ROOT = Path(__file__).parent.parent
CONTRACT = Path(os.environ.get("LINKED_CONTRACT_DIR", ROOT.parent / "contract"))
#: The layers for ontologies, routing, the store and results: not in the pinned version yet.
NEXT = Path(os.environ.get("LINKED_NEXT_CONTRACT_DIR", CONTRACT))


def read(name: str) -> Any:
    return json.loads((CONTRACT / name).read_text(encoding="utf-8"))


def cases(layer: str, feature: str) -> list[dict[str, Any]]:
    path = CONTRACT / "cases" / layer / f"{feature}.json"
    if not path.exists():
        return []
    found: list[dict[str, Any]] = json.loads(path.read_text(encoding="utf-8"))["cases"]
    return found


def layer(name: str) -> dict[str, dict[str, Any]]:
    """Every case of a layer that is not pinned yet, by id; none when it is not there."""
    return {
        case["id"]: case
        for file in sorted((NEXT / "cases" / name).glob("*.json"))
        for case in json.loads(file.read_text(encoding="utf-8"))["cases"]
    }


def layer_file(name: str) -> Any:
    path = NEXT / name
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
