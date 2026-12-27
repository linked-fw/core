"""Runs the example `office` with two small data servers of its own: `python examples/demo.py`.

The servers only know the answers to the queries of the example. They print what they are sent, so
that you see which query goes where.
"""

import json
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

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


def answer(method: str, query: Any) -> Any:
    """What a data server answers to a query of the example."""
    match method:
        case "ping":
            return {"supports": []}
        case "createQuery":
            data = query["data"]
            lines = [{**line, "id": f"{INVOICE}/1"} for line in data["lines"]["@list"]]
            customer = {"id": data["customer"]["@id"]}
            return {**data, "id": INVOICE, "customer": customer, "lines": lines}
        case "updateQuery":
            return {"id": INVOICE, "status": query["data"]["status"]}
        case "deleteQuery":
            return {"deleted": [{"id": INVOICE}], "count": 1}
    if query["shape"].endswith("/Person"):
        return [MOA]
    if query["fields"][0] == "lines.quantity":
        return {"id": INVOICE, "lines": LINES}
    return {"id": INVOICE, "status": "paid", "lines": 2}


def serve(name: str) -> str:
    """Starts a server in the background, and gives its URL."""

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self) -> None:
            body = json.loads(self.rfile.read(int(self.headers["content-length"])))
            method, query = self.path.rpartition("/")[2], next(iter(body["args"]), None)
            print(f"  [{name}] {method} {'' if query is None else json.dumps(query)}")
            text = json.dumps(answer(method, query)).encode()
            self.send_response(200)
            self.send_header("content-length", str(len(text)))
            self.end_headers()
            self.wfile.write(text)

        def log_message(self, format: str, *args: Any) -> None: ...

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{server.server_port}"


if __name__ == "__main__":
    # From a checkout the library need not be installed.
    sys.path.insert(1, str(Path(__file__).parents[1] / "src"))
    os.environ["PEOPLE_URL"] = serve("people")
    os.environ["BILLING_URL"] = serve("billing")

    from office.__main__ import main

    main()
