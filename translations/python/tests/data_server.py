"""An HTTP server that expects certain requests and gives certain answers."""

from __future__ import annotations

import socket
import threading
from collections.abc import Callable, Iterator, Mapping
from contextlib import contextmanager
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any


@dataclass
class Request:
    line: str
    headers: Mapping[str, str]
    body: bytes


@dataclass
class DataServer:
    """What the server was sent, and what it answers."""

    url: str
    #: From a request to a status, headers and a body; `None` cuts the connection, and bytes are
    #: all that is sent.
    answer: Callable[[Request], tuple[int, Mapping[str, str], bytes] | bytes | None]
    requests: list[Request] = field(default_factory=list)


def json_answer(status: int, text: str) -> tuple[int, Mapping[str, str], bytes]:
    return status, {"content-type": "application/json"}, text.encode()


@contextmanager
def data_server(answer: Any = None) -> Iterator[DataServer]:
    """Runs a server on a free port. `answer` is a function of the request, or the JSON of every
    answer."""

    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def handle_one(self) -> None:
            body = self.rfile.read(int(self.headers.get("content-length", 0)))
            headers = {name.lower(): value for name, value in self.headers.items()}
            request = Request(self.requestline, headers, body)
            server.requests.append(request)
            answered = server.answer(request)
            self.close_connection = True
            if isinstance(answered, bytes):
                self.wfile.write(answered)
                return
            if answered is None:
                self.connection.shutdown(socket.SHUT_RDWR)
                return
            status, more, text = answered
            self.send_response(status)
            for name, value in more.items():
                self.send_header(name, value)
            if status != 204 and "content-length" not in more:
                self.send_header("content-length", str(len(text)))
            self.end_headers()
            self.wfile.write(text)

        do_POST = do_GET = handle_one  # noqa: N815

        def log_message(self, *_: Any) -> None: ...

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as http:
        always = answer if callable(answer) else lambda _: json_answer(200, answer or "null")
        server = DataServer(f"http://127.0.0.1:{http.server_port}", always)
        thread = threading.Thread(target=http.serve_forever, args=(0.01,), daemon=True)
        thread.start()
        try:
            yield server
        finally:
            http.shutdown()
            thread.join()


def closed_url() -> str:
    """An address where nothing listens."""
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return f"http://127.0.0.1:{probe.getsockname()[1]}"
