"""What a type checker knows about the DSL: the types it infers and the mistakes it finds."""

import re
from pathlib import Path

import pytest

import contract

mypy = pytest.importorskip("mypy.api", reason="mypy is not installed")
CASES = Path(__file__).parent / "typing_cases"


def errors_of(file: Path) -> list[tuple[int, str]]:
    config = str(contract.ROOT / "pyproject.toml")
    output, _, _ = mypy.run(["--config-file", config, "--no-pretty", str(file)])
    found = re.findall(rf"^\S*{file.name}:(\d+): error: .*\[([a-z-]+)\]$", output, re.MULTILINE)
    assert found or "Success" in output, output
    return [(int(line), code) for line, code in found]


def test_inferred_types() -> None:
    assert errors_of(CASES / "accepted.py") == []


def test_mistakes() -> None:
    file = CASES / "refused.py"
    expected = {
        number: match[1]
        for number, line in enumerate(file.read_text(encoding="utf-8").splitlines(), 1)
        if (match := re.search(r"# E: ([a-z-]+)$", line))
    }
    # A wrong value of a function is reported twice: for the function, and for the call.
    found: dict[int, set[str]] = {}
    for number, code in errors_of(file):
        found.setdefault(number, set()).add(code)
    assert list(found) == list(expected)
    for number, code in expected.items():
        assert code in found[number], number
