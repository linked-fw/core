"""The example app runs against two data servers, and each gets its own queries only."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from typing import Any

import contract
from data_server import DataServer, Request, data_server, json_answer

MOA = {
    "id": "https://acme.example.org/moa",
    "name": "Moa",
    "birthDate": {"__dt": "1990-04-01T00:00:00.000Z"},
    "knows": [{"id": "https://acme.example.org/semmy", "name": "Semmy"}],
}
INVOICE = "https://acme.example.org/invoice/42"
LINES = [
    {"id": f"{INVOICE}/1", "quantity": 2, "price": 85.5},
    {"id": f"{INVOICE}/2", "quantity": 1, "price": 12.25},
]
OUTPUT = """\
Moa 1990-04-01 ['Semmy']
refused: Invoice.number must match /^INV-\\d{4}$/, got '42'
refused: InvoiceLine.price must be above 0, got 0.0
made INV-0042 for Moa
total 183.25
{'id': 'https://acme.example.org/invoice/42', 'status': 'paid', 'lines': 2}
deleted 1
"""


def answer(request: Request) -> Any:
    query = (json.loads(request.body).get("args") or [None])[0]
    match request.line.rpartition("/server/")[2].split()[0]:
        case "ping":
            found: Any = {"supports": []}
        case "createQuery":
            data = query["data"]
            lines = [{**line, "id": f"{INVOICE}/1"} for line in data["lines"]["@list"]]
            customer = {"id": data["customer"]["@id"]}
            found = {**data, "id": INVOICE, "customer": customer, "lines": lines}
        case "updateQuery":
            found = {"id": INVOICE, "status": query["data"]["status"]}
        case "deleteQuery":
            found = {"deleted": [{"id": INVOICE}], "count": 1}
        case _ if query["shape"].endswith("/Person"):
            found = [MOA]
        case _ if len(query["fields"]) == 2 and query["fields"][0] == "lines.quantity":
            found = {"id": INVOICE, "lines": LINES}
        case _:
            found = {"id": INVOICE, "status": "paid", "lines": 2}
    return json_answer(200, json.dumps(found))


def shapes_sent(server: DataServer) -> list[str]:
    queries = [args[0] for request in server.requests if (args := json.loads(request.body)["args"])]
    return [query["shape"].rpartition("/")[2] for query in queries]


def tokens(server: DataServer) -> set[str | None]:
    return {request.headers.get("authorization") for request in server.requests}


def test_the_example() -> None:
    with data_server(answer) as people, data_server(answer) as billing:
        env = {
            **os.environ,
            "PYTHONPATH": str(contract.ROOT / "src"),
            "PEOPLE_URL": people.url,
            "BILLING_URL": billing.url,
            "BILLING_TOKEN": "t0ken",
        }
        done = subprocess.run(
            [sys.executable, "-W", "error", "-m", "office"],
            cwd=contract.ROOT / "examples",
            env=env,
            capture_output=True,
            text=True,
            timeout=60,
            check=False,
        )
    assert done.stderr == ""
    assert done.stdout == OUTPUT
    assert shapes_sent(people) == ["Person"]
    assert shapes_sent(billing) == ["Invoice"] * 5
    assert tokens(people) == {None}
    assert tokens(billing) == {"Bearer t0ken"}
