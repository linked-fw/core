"""The examples of the README run, and give the JSON it shows."""

import ast
import re
import sys
from types import ModuleType
from typing import Any

import contract
from fixtures.shapes_layer import registered
from linked import set_query_context

BLOCK = re.compile(r"^```(python|json)\n(.*?)^```", re.MULTILINE | re.DOTALL)
QUOTE = re.compile("^> ?", re.MULTILINE)


def test_examples() -> None:
    module = ModuleType("readme_examples")
    sys.modules[module.__name__] = module
    text = QUOTE.sub("", (contract.ROOT / "README.md").read_text("utf-8"))
    last: Any = None
    shown = 0
    try:
        with registered([]):
            for language, block in BLOCK.findall(text):
                if language == "json":
                    assert last == block.strip()
                    shown += 1
                    continue
                for statement in ast.parse(block).body:
                    if isinstance(statement, ast.Expr):
                        code = compile(ast.Expression(statement.value), "README.md", "eval")
                        last = eval(code, vars(module))
                        if hasattr(last, "to_json"):
                            last.to_json()
                    else:
                        exec(
                            compile(ast.Module([statement], []), "README.md", "exec"), vars(module)
                        )
    finally:
        set_query_context("user", None)
        del sys.modules[module.__name__]
    assert shown == 1
