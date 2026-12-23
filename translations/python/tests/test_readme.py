"""The examples of the README run, and give the JSON it shows."""

import ast
import re
import sys
from types import ModuleType
from typing import Any

import contract
from linked import set_context

BLOCK = re.compile(r"^```(python|json)\n(.*?)^```", re.MULTILINE | re.DOTALL)


def test_examples() -> None:
    module = ModuleType("readme_examples")
    sys.modules[module.__name__] = module
    last: Any = None
    shown = 0
    try:
        for language, text in BLOCK.findall((contract.ROOT / "README.md").read_text("utf-8")):
            if language == "json":
                assert last == text.strip()
                shown += 1
                continue
            for statement in ast.parse(text).body:
                if isinstance(statement, ast.Expr):
                    code = compile(ast.Expression(statement.value), "README.md", "eval")
                    last = eval(code, vars(module))
                    if hasattr(last, "to_json"):
                        last.to_json()
                else:
                    exec(compile(ast.Module([statement], []), "README.md", "exec"), vars(module))
    finally:
        set_context("user", None)
        del sys.modules[module.__name__]
    assert shown == 1
