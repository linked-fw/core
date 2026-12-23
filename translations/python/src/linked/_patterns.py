"""Runs the regular expressions of shapes, which are JavaScript's, with Python's `re`."""

from __future__ import annotations

import re
import sys
import warnings
from collections.abc import Iterable
from functools import lru_cache

_Ranges = tuple[tuple[int, int], ...]


def _class_text(ranges: Iterable[tuple[int, int]]) -> str:
    """The ranges as they stand between `[` and `]`."""
    return "".join(f"\\U{first:08x}-\\U{last:08x}" for first, last in ranges)


def _others(ranges: _Ranges) -> _Ranges:
    starts = (0, *(last + 1 for _, last in ranges))
    ends = (*(first - 1 for first, _ in ranges), sys.maxunicode)
    return tuple(zip(starts, ends, strict=True))


# What the letters mean in JavaScript, in ascending order. \d and \w are ASCII only.
_DIGITS: _Ranges = ((0x30, 0x39),)
_WORDS: _Ranges = ((0x30, 0x39), (0x41, 0x5A), (0x5F, 0x5F), (0x61, 0x7A))
_SPACES: _Ranges = (
    *((0x09, 0x0D), (0x20, 0x20), (0xA0, 0xA0), (0x1680, 0x1680), (0x2000, 0x200A)),
    *((0x2028, 0x2029), (0x202F, 0x202F), (0x205F, 0x205F), (0x3000, 0x3000), (0xFEFF, 0xFEFF)),
)
_SETS = {
    letter: _class_text(ranges)
    for upper, own in (("D", _DIGITS), ("W", _WORDS), ("S", _SPACES))
    for letter, ranges in ((upper.lower(), own), (upper, _others(own)))
}
_LINE_ENDS = r"\n\r\u2028\u2029"

_TOKEN = re.compile(
    r"""\\u\{(?P<code_point>[0-9A-Fa-f]+)\}
      | \\k<(?P<reference>\w+)>
      | \\c(?P<control>[A-Za-z])
      | \\u[0-9A-Fa-f]{4} | \\x[0-9A-Fa-f]{2}
      | \\(?P<escaped>.)
      | \(\?<(?=\w)
      | \[\^?\]
      | \{,\d*\}
      | .""",
    re.DOTALL | re.VERBOSE,
)


@lru_cache
def matcher(source: str, flags: str) -> re.Pattern[str] | None:
    """The pattern for `matches()`; `None`, with a warning, when `re` cannot say the same."""
    by_character = "u" in flags or "v" in flags
    in_class = False
    parts = []
    for token in _TOKEN.finditer(source if by_character else _units(source)):
        parts.append(_translated(token, in_class, flags, by_character))
        if token[0] == "[":
            in_class = True
        elif token[0].endswith("]") and token["escaped"] is None:
            in_class = False  # also `[]` and `[^]`, whose `[` is a plain character in a class
    try:
        if by_character and re.search(r"\\[pP]\{", source):
            raise re.error("Python has no \\p{...}")
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", FutureWarning)  # about `[[` and `--` in a class
            return re.compile("".join(parts), re.IGNORECASE if "i" in flags else re.NOFLAG)
    except (re.error, OverflowError) as error:
        warnings.warn(
            f"values are not checked against /{source}/{flags}, which Python cannot run: {error}",
            stacklevel=2,
        )
        return None


def matches(source: str, flags: str, text: str) -> bool:
    """Whether the pattern is found in the text, as far as Python can tell."""
    pattern = matcher(source, flags)
    if pattern is None:
        return True
    by_character = "u" in flags or "v" in flags
    return pattern.search(text if by_character else _units(text)) is not None


def _units(text: str) -> str:
    """The text with a character for each UTF-16 unit, which is what JavaScript matches."""
    if text.isascii():
        return text
    units = memoryview(text.encode(f"utf-16-{sys.byteorder[0]}e", "surrogatepass")).cast("H")
    return "".join(map(chr, units))


def _translated(token: re.Match[str], in_class: bool, flags: str, by_character: bool) -> str:
    text = token[0]
    if token["code_point"]:
        if by_character:
            return re.escape(chr(int(token["code_point"], 16)))
        return f"u{{{token['code_point']}}}"
    if token["reference"]:
        if "(?<" + token["reference"] + ">" not in token.string:
            return re.escape(text[1:])
        return f"(?P={token['reference']})"
    if token["control"]:
        return re.escape(chr(ord(token["control"]) % 32))
    escaped = token["escaped"]
    if escaped in _SETS:
        return _SETS[escaped] if in_class else f"[{_SETS[escaped]}]"
    if escaped in ("b", "B") and not in_class:
        return r"(?a:\b)" if escaped == "b" else r"(?!(?a:\b))"
    if escaped is not None:
        keeps_meaning = escaped in "bfnrtv0123456789"
        return text if keeps_meaning else re.escape(escaped)
    if in_class:
        return f"\\{text}" if text.startswith("[") else text
    if text.startswith("{,"):
        return re.escape(text)
    match text:
        case "(?<":
            return "(?P<"
        case "[]":
            return "(?!)"
        case "[^]":
            return "(?s:.)"
        case ".":
            return "(?s:.)" if "s" in flags else f"[^{_LINE_ENDS}]"
        case "^":
            return f"(?<![^{_LINE_ENDS}])" if "m" in flags else r"\A"
        case "$":
            return f"(?![^{_LINE_ENDS}])" if "m" in flags else r"\Z"
        case _:
            return text
