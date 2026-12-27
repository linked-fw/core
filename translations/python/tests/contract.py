"""Where the wire contract is. The only place that knows."""

import json
import os
from pathlib import Path
from typing import Any

ROOT = Path(__file__).parent.parent
CONTRACT = Path(os.environ.get("LINKED_CONTRACT_DIR", ROOT.parent / "contract"))


def read(name: str) -> Any:
    return json.loads((CONTRACT / name).read_text(encoding="utf-8"))


def cases(layer: str, feature: str) -> list[dict[str, Any]]:
    path = CONTRACT / "cases" / layer / f"{feature}.json"
    if not path.exists():
        return []
    found: list[dict[str, Any]] = json.loads(path.read_text(encoding="utf-8"))["cases"]
    return found


def layer(name: str) -> dict[str, dict[str, Any]]:
    """Every case of a layer, by id."""
    return {
        case["id"]: case
        for file in sorted((CONTRACT / "cases" / name).glob("*.json"))
        for case in json.loads(file.read_text(encoding="utf-8"))["cases"]
    }
