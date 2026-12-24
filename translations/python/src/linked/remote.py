"""The store that is behind a data server, reached over HTTP."""

from __future__ import annotations

import http.client
import re
import ssl
import threading
import warnings
from collections.abc import Callable, Collection, Mapping
from json import JSONDecodeError
from typing import TYPE_CHECKING, Any, Self, TypeAlias
from urllib.parse import quote, urlsplit

from . import _model as m
from ._answers import loads
from ._json import dumps
from .dataset import Dataset, Feature
from .errors import DatasetError, GraphQueryError, QueryError

if TYPE_CHECKING:
    from .query import Query

#: Gives more headers for a request to a URL, or `None`: `lambda url: {"x-tenant": "acme"}`.
HeadersHook: TypeAlias = "Callable[[str], Mapping[str, str] | None]"

_SERVER = "@_linked/server"
_OWN_HEADERS = {"Content-Type": "application/json", "Accept": "application/json"}
#: The token of the signed-in user and the proof that goes with it. One alone is of no use.
_USER_HEADERS = frozenset({"x-linked-user-token", "dpop"})
#: What a `ping` answers when there is something else, or nothing, at the URL.
_NOT_THERE = frozenset({404, 501, 502, 503, 504})
_GRAPH_REFUSALS = frozenset(
    {
        "unsupported-query-kind",
        "graph-not-registered",
        "graph-not-routed",
        "graph-name-read-only",
        "graph-exists",
    }
)
_HEADER_NAME = re.compile(r"[!#$%&'*+.^_`|~0-9A-Za-z-]+")
_HEADER_VALUE = re.compile(r"[\t -~\x80-\xff]+")


class RemoteDatasetError(DatasetError):
    """A data server refused or failed. `status` is that of HTTP, 0 without an answer; `code` is
    what the server calls the problem, and `detail` what it says about it, when it does."""

    def __init__(
        self,
        message: str,
        url: str,
        status: int,
        code: str | None = None,
        detail: str | None = None,
    ) -> None:
        self.url = url
        self.status = status
        self.code = code
        self.detail = detail
        super().__init__(message)


class RemoteDatasetUnreachableError(RemoteDatasetError):
    """No data server answers at the URL."""


class RemoteDatasetUnauthorizedError(RemoteDatasetError):
    """The data server does not accept the token, or not for this."""


class _Secret:
    """A text that no `repr()` shows."""

    __slots__ = ("reveal",)
    reveal: Callable[[], str]

    def __init__(self, text: str) -> None:
        self.reveal = lambda: text


class RemoteDataset(Dataset):
    """The store of a data server: `RemoteDataset("https://data.example.org", token=...)`.

    Each has its own URL and token, and there can be several. A request is sent once: it is never
    tried again, and a redirect is not followed, since the token is for this server only.

    - `token` says who this program is.
    - `headers` gives more headers for each request, such as those of the signed-in user. It is
      called with the URL, in the thread that runs the query. When it raises there is a warning,
      and the query goes without them; when it gives no headers but something else, the query
      is not sent.
    - `forward_user_token=False` keeps the user's token, which `headers` may give, from this server.
    - `timeout` is how many seconds to wait for the server each time it is silent.
    """

    def __init__(
        self,
        url: str,
        token: str | None = None,
        *,
        headers: HeadersHook | None = None,
        forward_user_token: bool = True,
        timeout: float = 60,
    ) -> None:
        self.url = url.strip().rstrip("/").strip()
        parts = urlsplit(self.url)
        if parts.username is not None or parts.password is not None:
            raise QueryError("the URL of a data server has no name or password; use `token`")
        token = (token or "").strip()
        if token and not _HEADER_VALUE.fullmatch(token):
            raise QueryError("the token of a data server has characters that cannot be sent")
        self._token = _Secret(token)
        self.headers = headers
        self.forward_user_token = forward_user_token
        self.timeout = timeout
        self._info: dict[str, Any] | None = None
        self._pinging = threading.Lock()

    @classmethod
    def from_config(cls, config: Mapping[str, Any]) -> Self:
        """From an entry of `linked.datasets.json`: `url`, `token`, `forwardUserToken` and
        `timeout`."""
        url, token = config.get("url"), config.get("token")
        if not isinstance(url, str):
            raise QueryError('needs a text "url"')
        if token is not None and not isinstance(token, str):
            raise QueryError('"token" must be a text')
        read = {"url", "token", "forwardUserToken", "timeout"}
        # Of use to core only, or told of by `load_stores()`.
        unknown = config.keys() - read - {"id", "name", "ontologyGraph", "shapeGraph"}
        if unknown:
            warnings.warn(
                f"a RemoteDataset does not read {', '.join(sorted(unknown))}", stacklevel=2
            )
        try:
            timeout = float(config.get("timeout", 60))
        except (TypeError, ValueError):
            raise QueryError('"timeout" must be a number of seconds') from None
        forward = config.get("forwardUserToken") not in (False, "false")
        return cls(url, token, forward_user_token=forward, timeout=timeout)

    def __repr__(self) -> str:
        return f"RemoteDataset({self.url!r})"

    @property
    def info(self) -> dict[str, Any] | None:
        """What the server said of itself, once `init()` has asked."""
        return self._info

    @property
    def supports(self) -> Collection[Feature]:  # type: ignore[override]
        holds = (self._info or {}).get("supports")
        # Whether the store behind the server can group is for the server to say; the query names
        # what it `requires`, so an older one refuses it too.
        supported: list[Feature] = ["ask", "groupBy", "min", "max"]
        if isinstance(holds, list) and "transactions" in holds:
            supported.append("transactions")
        return supported

    def init(self) -> dict[str, Any]:
        """Asks the server whether it is there and what it can do. An answer is kept; after a
        failure the next call asks again."""
        with self._pinging:
            if self._info is None:
                answer = self._post("ping")
                self._info = answer if isinstance(answer, dict) else {}
            return self._info

    # --- queries

    def read_query(self, query: Query[Any]) -> Any:
        if isinstance(query._model, (m.TriplesQuery, m.TermsQuery)):
            raise DatasetError("a data server does not answer reads of triples")
        return self._post("readQuery", query.to_json())

    def create_query(self, query: Query[Any]) -> Any:
        return self._post("createQuery", query.to_json())

    def update_query(self, query: Query[Any]) -> Any:
        return self._post("updateQuery", query.to_json())

    def delete_query(self, query: Query[Any]) -> Any:
        return self._post("deleteQuery", query.to_json())

    def graph_query(self, query: Query[Any]) -> Any:
        graph: str = query._model.graph
        try:
            return self._post("graphQuery", query.to_json())
        except RemoteDatasetError as error:
            if error.code in _GRAPH_REFUSALS:
                raise GraphQueryError(error.code, str(error), graph) from error
            if error.code is None and error.status in (404, 501):
                raise GraphQueryError(
                    "unsupported-query-kind",
                    f"this data server does not support queries of whole graphs: {error}",
                    graph,
                ) from error
            raise

    # --- transactions

    def begin_transaction(self) -> str:
        transaction = self._post("beginTransaction")
        if not isinstance(transaction, str) or not transaction:
            raise RemoteDatasetError(
                f"the data server at {self.url} answered beginTransaction without an id",
                self.url,
                200,
            )
        return transaction

    def commit(self, transaction: str) -> None:
        self._post("commit", dumps(transaction))

    def rollback(self, transaction: str) -> None:
        self._post("rollback", dumps(transaction))

    # --- HTTP

    def _post(self, method: str, argument: str = "") -> Any:
        """Calls a method of the server with an argument that is JSON already."""
        if not self.url:
            raise RemoteDatasetUnreachableError(
                f"no url of a data server is set (it is empty); cannot {method}", "", 0
            )
        target = f"{self.url}/call/{_SERVER}/{method}"
        headers = self._headers(target)
        try:
            status, reason, text = _request(
                target, f'{{"args":[{argument}]}}'.encode(), headers, self.timeout
            )
        except _BrokenOffError as error:
            raise RemoteDatasetUnreachableError(
                f"the answer of the data server at {self.url} broke off ({method}); a write may "
                "have been carried out",
                self.url,
                0,
            ) from error
        except (OSError, http.client.HTTPException, ValueError) as error:
            raise RemoteDatasetUnreachableError(
                f"cannot reach the data server at {self.url} ({method}): "
                f"{error or type(error).__name__}",
                self.url,
                0,
            ) from error
        try:
            body, is_json, flaw = loads(text), True, None
        except ValueError as error:
            body, is_json, flaw = text, False, error
        answered = f"the data server at {self.url} answered {method}"
        if 200 <= status < 300:
            if is_json:
                return body
            if method == "ping" or text:
                kind = RemoteDatasetUnreachableError if method == "ping" else RemoteDatasetError
                invalid = isinstance(flaw, JSONDecodeError)
                what = "is not JSON" if invalid else f"cannot be read: {flaw}"
                raise kind(f"{answered} with a body that {what}", self.url, status)
            return None
        record = body if isinstance(body, dict) else {}
        code = record.get("code") if isinstance(record.get("code"), str) else None
        words = record.get("error")
        words = _without_secrets(words, headers) if isinstance(words, str) else None
        detail = words if words is not None else body if isinstance(body, str) and body else reason
        said = f"{answered} with {status}{f' ({code[:80]})' if code else ''}"
        detail = _without_secrets(detail, headers)[:1000]
        message = _without_secrets(said, headers) + (f": {detail}" if detail else "")
        kind = RemoteDatasetError
        if status in (401, 403):
            kind = RemoteDatasetUnauthorizedError
        elif method == "ping" and (status in _NOT_THERE or not is_json):
            kind = RemoteDatasetUnreachableError
        raise kind(message, self.url, status, code and _without_secrets(code, headers), words)

    def _headers(self, target: str) -> dict[str, str]:
        own = dict(_OWN_HEADERS)
        if token := self._token.reveal():
            own["Authorization"] = f"Bearer {token}"
        if self.headers is None:
            return own
        try:
            given = self.headers(target)
        except Exception as error:
            warnings.warn(
                f"the headers of {self!r} failed with {type(error).__name__}; the query goes "
                "without them",
                stacklevel=2,
            )
            return own
        more = _checked_headers(given)
        names = {name.lower() for name in more}
        refused = {name.lower() for name in own}
        if not self.forward_user_token or not names >= _USER_HEADERS:
            refused |= _USER_HEADERS
        return own | {name: value for name, value in more.items() if name.lower() not in refused}


def _checked_headers(given: object) -> dict[str, str]:
    """What `headers` gave. A mistake is an error, and shows no value: one can be a secret."""
    if given is None:
        return {}
    if not isinstance(given, Mapping):
        raise DatasetError(
            f"headers gave {type(given).__name__}, not a dict of headers; nothing was sent"
        )
    for name, value in given.items():
        if not isinstance(name, str) or not _HEADER_NAME.fullmatch(name):
            raise DatasetError(f"headers gave {name!r}, which is no name of a header")
        if not isinstance(value, str) or not _HEADER_VALUE.fullmatch(value):
            raise DatasetError(
                f"headers gave a value for {name} that cannot be sent; it is text without line "
                "ends, and a header without a value is left out"
            )
    return dict(given)


class _BrokenOffError(Exception):
    """The answer began and did not end."""


def _request(
    target: str, body: bytes, headers: Mapping[str, str], timeout: float
) -> tuple[int, str, str]:
    """One POST, over a connection of its own."""
    parts = urlsplit(target)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise ValueError("the url is not one of http or https")
    connection = (
        http.client.HTTPSConnection(
            parts.hostname, parts.port, timeout=timeout, context=ssl.create_default_context()
        )
        if parts.scheme == "https"
        else http.client.HTTPConnection(parts.hostname, parts.port, timeout=timeout)
    )
    try:
        connection.request("POST", quote(parts.path, safe="/%:@!$&'()*+,;=~"), body, headers)
        answer = connection.getresponse()
        try:
            text = answer.read().decode("utf-8-sig", errors="replace")
        except (OSError, http.client.HTTPException) as error:
            raise _BrokenOffError from error
        return answer.status, answer.reason, text
    finally:
        connection.close()


def _without_secrets(message: str, headers: Mapping[str, str]) -> str:
    """A server may repeat what it was sent."""
    for name, value in headers.items():
        if name not in _OWN_HEADERS:
            for secret in filter(None, (value.strip(), value.split(" ")[-1])):
                message = message.replace(secret, "***")
    return message
