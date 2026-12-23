"""Writes JSON text exactly as the wire contract asks: compact, UTF-8, ECMAScript numbers."""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from datetime import datetime
from decimal import Decimal
from typing import TypeAlias

Json: TypeAlias = "str | float | bool | Sequence[Json] | Mapping[str, Json] | None"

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
_ESCAPED = re.compile('["\\\\\x00-\x1f\ud800-\udfff]')


def dumps(value: Json) -> str:
    """The JSON text of `value`, keys in the order the mapping has them."""
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, str):
        return string(value)
    if isinstance(value, (int, float)):
        return number(value)
    if isinstance(value, Mapping):
        return "{" + ",".join(f"{string(key)}:{dumps(item)}" for key, item in value.items()) + "}"
    return "[" + ",".join(map(dumps, value)) + "]"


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
    return f"{moment:%m-%dT%H:%M:%S}".join(
        (f"{moment.year:04}-", f".{moment.microsecond // 1000:03}Z")
    )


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
