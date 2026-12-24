"""Writes JSON text exactly as the wire contract asks: compact, UTF-8, ECMAScript numbers."""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from datetime import datetime
from decimal import Decimal
from typing import TypeAlias, TypeVar

from .errors import QueryError

Json: TypeAlias = "str | float | bool | Sequence[Json] | Mapping[str, Json] | None"
ItemT = TypeVar("ItemT")

_SHORT_ESCAPES = {
    '"': '\\"',
    "\\": "\\\\",
    "\b": "\\b",
    "\t": "\\t",
    "\n": "\\n",
    "\f": "\\f",
    "\r": "\\r",
}
_SURROGATE_PAIR = re.compile("[\ud800-\udbff][\udc00-\udfff]")
_INDEX = re.compile("0|[1-9][0-9]{0,9}")
_ESCAPED = re.compile('["\\\\\x00-\x1f\ud800-\udfff]')


def dumps(value: Json) -> str:
    """The JSON text of `value`, keys in the order that JavaScript gives them."""
    written: list[str] = []
    # What is still to write, last first; `True` marks finished text. A loop, since conditions
    # that add up are nested deeper than Python likes to recurse.
    todo: list[tuple[bool, Json]] = [(False, value)]
    while todo:
        finished, item = todo.pop()
        if finished or not isinstance(item, (Mapping, Sequence)) or isinstance(item, str):
            written.append(str(item) if finished else _scalar(item))
            continue
        parts: list[tuple[bool, Json]] = []
        if isinstance(item, Mapping):
            for key, inner in in_order(item):
                parts += ((True, f"{',' if parts else '{'}{string(key)}:"), (False, inner))
            parts.append((True, "}" if parts else "{}"))
        else:
            for inner in item:
                parts += ((True, "," if parts else "["), (False, inner))
            parts.append((True, "]" if parts else "[]"))
        todo += reversed(parts)
    return "".join(written)


def _scalar(value: Json) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return number(value)
    if not isinstance(value, str):  # only when a caller goes against the types
        raise QueryError(f"text is needed here, got {value!r}")
    return string(value)


def in_order(keys: Mapping[str, ItemT]) -> list[tuple[str, ItemT]]:
    """The items as JavaScript orders them: array indexes first, by number, then as written."""
    indexes = [key for key in keys if _INDEX.fullmatch(key) and int(key) < 2**32 - 1]
    if not indexes:
        return list(keys.items())
    first = sorted(indexes, key=int)
    return [(key, keys[key]) for key in (*first, *(key for key in keys if key not in indexes))]


def string(text: str) -> str:
    # Two surrogates that form a pair are one character; only a lone one is escaped.
    joined = _SURROGATE_PAIR.sub(
        lambda pair: pair[0].encode("utf-16", "surrogatepass").decode("utf-16"), text
    )
    return '"' + _ESCAPED.sub(_escape, joined) + '"'


def _escape(match: re.Match[str]) -> str:
    char = match[0]
    return _SHORT_ESCAPES.get(char) or f"\\u{ord(char):04x}"


def date_text(moment: datetime) -> str:
    """A moment in UTC, to the millisecond."""
    milliseconds = moment.microsecond // 1000
    return f"{moment.year:04}-{moment:%m-%dT%H:%M:%S}.{milliseconds:03}Z"


def utf16(text: str) -> bytes:
    """What the contract sorts text by: its UTF-16 code units."""
    return text.encode("utf-16-be", "surrogatepass")


def number(value: float) -> str:
    """A number as ECMAScript prints it. `repr` finds the same shortest digits."""
    sign, digit_tuple, exponent = Decimal(repr(float(value))).as_tuple()
    if not isinstance(exponent, int):
        raise ValueError(f"{value} is not a number JSON can hold")
    digits = "".join(map(str, digit_tuple)).lstrip("0")
    exponent += len(digits) - len(digits.rstrip("0"))
    digits = digits.rstrip("0")
    if not digits:
        return "0"
    # The value is 0.<digits> x 10^point.
    point = exponent + len(digits)
    if 0 < point <= 21:
        if len(digits) <= point:
            text = digits.ljust(point, "0")
        else:
            text = f"{digits[:point]}.{digits[point:]}"
    elif -6 < point <= 0:
        text = f"0.{'0' * -point}{digits}"
    else:
        mantissa = digits[0] + (f".{digits[1:]}" if len(digits) > 1 else "")
        text = f"{mantissa}e{point - 1:+d}"
    return f"-{text}" if sign else text
