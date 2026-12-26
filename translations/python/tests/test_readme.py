"""The code of the README and of the text for the pull request runs, and gives the JSON it shows."""

from __future__ import annotations

import ast
import json
import re
import sys
from collections.abc import Iterator
from types import ModuleType
from typing import Any

import pytest

import contract
from fixtures.shapes_layer import registered
from linked import Prefix
from stores import routing

BLOCK = re.compile(r"^```(python|json)\n(.*?)^```", re.MULTILINE | re.DOTALL)
#: A block that begins with the name of a file is a part of that file.
FILE = re.compile(r"# (examples/\S+)\n")

README = (contract.ROOT / "README.md").read_text("utf-8")
REPORT = (contract.ROOT / "docs" / "report.md").read_text("utf-8")
PR = REPORT.partition("\n## PR\n")[2].partition("\n## Details\n")[0]


@pytest.fixture
def module() -> Iterator[ModuleType]:
    module = ModuleType("examples_of_a_text")
    sys.modules[module.__name__] = module
    prefixes = Prefix.to_map()
    try:
        with registered([]), routing():
            yield module
    finally:
        Prefix.load(prefixes)
        for name in [name for name in sys.modules if name.partition(".")[0] == "office"]:
            del sys.modules[name]
        del sys.modules[module.__name__]


@pytest.mark.parametrize("text", [README, PR], ids=["readme", "pr"])
def test_examples(text: str, module: ModuleType) -> None:
    last: Any = None
    shown = 0
    blocks = BLOCK.findall(text)
    assert blocks
    for language, block in blocks:
        if language == "json":
            if isinstance(last, str):
                assert in_order(last) == in_order(block)
                shown += 1
            else:
                json.loads(block)
        elif part := FILE.match(block):
            assert block[part.end() :] in (contract.ROOT / part[1]).read_text("utf-8")
        else:
            last = run(block, module)
    assert shown == 1


def in_order(text: str) -> Any:
    return json.loads(text, object_pairs_hook=list)


def run(block: str, module: ModuleType) -> Any:
    last: Any = None
    for statement in ast.parse(block).body:
        if isinstance(statement, ast.Expr):
            code = compile(ast.Expression(statement.value), "example", "eval")
            last = eval(code, vars(module))
            if hasattr(last, "to_json"):
                last.to_json()
        else:
            exec(compile(ast.Module([statement], []), "example", "exec"), vars(module))
    return last
