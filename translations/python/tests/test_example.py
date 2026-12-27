"""The example app runs against two data servers, and each gets its own queries only."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from typing import Any

import contract
from data_server import DataServer, Request, data_server, json_answer
from demo import answer

OUTPUT = """\
Moa 1990-04-01 ['Semmy']
know somebody of their own country: ['Moa']
refused: Invoice.number must match /^INV-\\d{4}$/, got '42'
refused: InvoiceLine.price must be above 0, got 0
made INV-0042 for Moa
total 183.25
{'id': 'https://acme.example.org/invoice/42', 'status': 'paid', 'lines': 2}
deleted 1
"""


def answering(request: Request) -> Any:
    method = request.line.split()[1].rpartition("/")[2]
    return json_answer(200, json.dumps(answer(method, query_of(request))))


def query_of(request: Request) -> Any:
    return next(iter(json.loads(request.body)["args"]), None)


def shapes_sent(server: DataServer) -> list[str]:
    queries = filter(None, map(query_of, server.requests))
    return [query["shape"].rpartition("/")[2] for query in queries]


def tokens(server: DataServer) -> set[str | None]:
    return {request.headers.get("authorization") for request in server.requests}


def run(*command: str, **env: str) -> str:
    done = subprocess.run(
        [sys.executable, "-W", "error", *command],
        cwd=contract.ROOT / "examples",
        env={**os.environ, **env},
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )
    assert done.stderr == ""
    return done.stdout


def test_the_example() -> None:
    with data_server(answering) as people, data_server(answering) as billing:
        output = run(
            *("-m", "office"),
            PYTHONPATH=str(contract.ROOT / "src"),
            PEOPLE_URL=people.url,
            BILLING_URL=billing.url,
            BILLING_TOKEN="t0ken",
        )
    assert output == OUTPUT
    assert shapes_sent(people) == ["Person"] * 2
    assert shapes_sent(billing) == ["Invoice"] * 5
    assert tokens(people) == {None}
    assert tokens(billing) == {"Bearer t0ken"}


def test_the_demo_needs_nothing_else() -> None:
    lines = run("demo.py").splitlines(keepends=True)
    assert "".join(line for line in lines if not line.startswith("  [")) == OUTPUT
    assert any(line.startswith("  [people] readQuery") for line in lines)
    assert any(line.startswith("  [billing] createQuery") for line in lines)
