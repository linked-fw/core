"""Runs the regular expressions of shapes, which are JavaScript's, with Python's `re`."""

from __future__ import annotations

import re
import sys
from collections.abc import Iterable, Iterator, Mapping
from functools import lru_cache

from ._calls import warn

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
    letter: ranges
    for upper, own in (("D", _DIGITS), ("W", _WORDS), ("S", _SPACES))
    for letter, ranges in ((upper.lower(), own), (upper, _others(own)))
}
_LINE_ENDS = r"\n\r\u2028\u2029"
_CONTROLS = {"b": "\b", "f": "\f", "n": "\n", "r": "\r", "t": "\t", "v": "\v"}

# Characters by number, as they are written inside and outside of `[...]`.
_NUMBERED = r"""
      \\u(?P<high>[Dd][89ABab][0-9A-Fa-f]{2})\\u(?P<low>[Dd][C-Fc-f][0-9A-Fa-f]{2})
    | \\u\{(?P<code_point>[0-9A-Fa-f]+)\}
    | \\u(?P<unit>[0-9A-Fa-f]{4}) | \\x(?P<byte>[0-9A-Fa-f]{2})
    | \\c(?P<control>[A-Za-z])
"""
_TOKEN = re.compile(
    _NUMBERED
    + r"""
    | \\k<(?P<reference>\w+)>
    | \\(?P<back>[1-9]\d*)
    | \\(?P<escaped>.)
    | \(\?<(?P<name>\w+)>
    | \{,\d*\}
    | .""",
    re.DOTALL | re.VERBOSE,
)
_MEMBER = re.compile(
    _NUMBERED
    + r"""
    | \\(?P<octal>[0-3][0-7]{0,2}|[4-7][0-7]?)
    | \\(?P<escaped>.)
    | .""",
    re.DOTALL | re.VERBOSE,
)


# A shape can come from outside, and Python cannot stop a pattern that runs.
_MOST_CHARACTERS = 5_000
_MOST_GROUPS = 50
_REPEATED_TWICE = re.compile(
    r"\((?:\?:|\?<\w+>)?(?:\\.|\[(?:\\.|[^\]\\])*\]|[^()\[\]\\])(?:[+*]|\{\d+,\})\)(?:[+*]|\{\d+,\})",
    re.DOTALL,
)


def _depth(source: str) -> int:
    """How many groups are within each other, at most."""
    depth = deepest = 0
    for bracket in re.findall(r"\\.|\[(?:\\.|[^\]\\])*\]|[()]", source, re.DOTALL):
        depth += (bracket == "(") - (bracket == ")")
        deepest = max(deepest, depth)
    return deepest


@lru_cache
def matcher(source: str, flags: str) -> re.Pattern[str] | None:
    """The pattern for `matches()`; `None`, with a warning, when `re` cannot say the same."""
    by_character = _by_character(flags)
    try:
        if by_character and re.search(r"\\[pP]\{", source):
            raise re.error("Python has no \\p{...}")
        if len(source) > _MOST_CHARACTERS or _depth(source) > _MOST_GROUPS:
            raise re.error("it is too long, or has too many groups within groups")
        if _REPEATED_TWICE.search(source):
            raise re.error("a repeated group of a repeat, such as (a+)+, can take forever")
        pattern = source if by_character else _units(source)
        return re.compile("".join(_translated(pattern, flags)))
    except (re.error, OverflowError, RecursionError) as error:
        shown = source if len(source) <= 200 else f"{source[:200]}..."
        warn(f"values are not checked against /{shown}/{flags}, which Python cannot run: {error}")
        return None


def matches(source: str, flags: str, text: str) -> bool:
    """Whether the pattern is found in the text, as far as Python can tell."""
    pattern = matcher(source, flags)
    if pattern is None:
        return True
    if not _by_character(flags):
        text = _units(text)
    return pattern.search(text.translate(_one_case(flags))) is not None


def _by_character(flags: str) -> bool:
    return "u" in flags or "v" in flags


def _units(text: str) -> str:
    """The text with a character for each UTF-16 unit, which is what JavaScript matches."""
    if text.isascii():
        return text
    units = memoryview(text.encode(f"utf-16-{sys.byteorder[0]}e", "surrogatepass")).cast("H")
    return "".join(map(chr, units))


def _one_case(flags: str) -> Mapping[int, int]:
    """What the flag `i` takes for the same character. Pattern and text are both written so,
    since `re.IGNORECASE` finds more characters equal than JavaScript does."""
    if "i" not in flags:
        return {}
    return _folded() if _by_character(flags) else _upper()


@lru_cache
def _upper() -> Mapping[int, int]:
    """Without `u`: upper case, when that is one unit and does not turn into ASCII."""
    table = {}
    for code in range(0x10000):
        upper = chr(code).upper()
        if len(upper) == 1 and code != ord(upper) < 0x10000 and not ord(upper) < 0x80 <= code:
            table[code] = ord(upper)
    return table


@lru_cache
def _folded() -> Mapping[int, int]:
    """With `u`: Unicode's simple case folding."""
    table = {}
    for code in range(0x20000):  # no letter after it has case
        character = chr(code)
        folded = character.casefold()
        if len(folded) > 1:
            folded = character.lower()
        if len(folded) == 1 and folded != character:
            table[code] = ord(folded)
    return table


def _translated(pattern: str, flags: str) -> Iterator[str]:
    position = 0
    while position < len(pattern):
        if pattern[position] == "[":
            text, position = _class(pattern, position + 1, flags)
            yield text
        else:
            token = _TOKEN.match(pattern, position)
            assert token
            position = token.end()
            yield _outside_class(token, flags)


def _outside_class(token: re.Match[str], flags: str) -> str:
    text = token[0]
    numbered = _numbered(token, flags)
    if numbered is not None:
        return re.escape(numbered.translate(_one_case(flags)))
    if token["reference"]:
        if "(?<" + token["reference"] + ">" not in token.string:
            return re.escape(text[1:])
        return _reference(token["reference"], f"(?P={token['reference']})")
    if token["back"]:
        is_group = int(token["back"]) <= _count_groups(token.string)
        return _reference(token["back"], text) if is_group else text
    if token["name"]:
        return f"(?P<{token['name']}>"
    escaped = token["escaped"]
    if escaped in _SETS:
        return f"[{_class_text(_SETS[escaped])}]"
    if escaped in ("b", "B"):
        return r"(?a:\b)" if escaped == "b" else r"(?!(?a:\b))"
    if escaped is not None:
        keeps_meaning = escaped in "fnrtv0123456789"
        return text if keeps_meaning else re.escape(escaped.translate(_one_case(flags)))
    if text.startswith("{,"):
        return re.escape(text)
    match text:
        case ".":
            return "(?s:.)" if "s" in flags else f"[^{_LINE_ENDS}]"
        case "^":
            return f"(?<![^{_LINE_ENDS}])" if "m" in flags else r"\A"
        case "$":
            return f"(?![^{_LINE_ENDS}])" if "m" in flags else r"\Z"
        case _:
            return text.translate(_one_case(flags))


def _reference(group: str, text: str) -> str:
    """What a group found. A group that took no part finds nothing in JavaScript, and fails in
    Python."""
    return f"(?:(?({group}){text}))"


def _count_groups(pattern: str) -> int:
    plain = re.sub(r"\\.|\[(?:\\.|[^\]\\])*\]", "", pattern, flags=re.DOTALL)
    return len(re.findall(r"\((?!\?)|\(\?<\w", plain))


def _numbered(token: re.Match[str], flags: str) -> str | None:
    """The character that is given by number; two when it is a pair of UTF-16 units."""
    if token["high"]:
        pair = chr(int(token["high"], 16)) + chr(int(token["low"], 16))
        if _by_character(flags):
            return pair.encode("utf-16", "surrogatepass").decode("utf-16")
        return pair
    if token["code_point"] and _by_character(flags):
        return chr(int(token["code_point"], 16))
    number = token["unit"] or token["byte"]
    if number:
        return chr(int(number, 16))
    if token["control"]:
        return chr(ord(token["control"]) % 32)
    return None


def _class(pattern: str, start: int, flags: str) -> tuple[str, int]:
    """What stands in `[...]`, all of it as ranges, and the position after it."""
    negated = pattern.startswith("^", start)
    position = start + negated
    # A character, one of the sets, or `None` for a `-` that may make a range.
    members: list[str | _Ranges | None] = []
    while not pattern.startswith("]", position):
        token = _MEMBER.match(pattern, position)
        if token is None:
            raise re.error("a [ is not closed")
        position = token.end()
        if "v" in flags and token[0] in ("[", "-", "&", "\\q"):
            raise re.error("Python has no sets of the flag v")
        members += _members(token, flags)
    if not members:
        return "(?s:.)" if negated else "(?!)", position + 1
    ranges = _joined(members)
    same = [
        (other, other)
        for code, other in _one_case(flags).items()
        if any(first <= code <= last for first, last in ranges)
    ]
    # The sets need no other case: they have all characters that are the same as one of theirs.
    sets = [range_ for member in members if isinstance(member, tuple) for range_ in member]
    return f"[{'^' * negated}{_class_text((*ranges, *same, *sets))}]", position + 1


def _members(token: re.Match[str], flags: str) -> Iterable[str | _Ranges | None]:
    numbered = _numbered(token, flags)
    if numbered is not None:
        return numbered
    if token["code_point"]:  # without the flag `u`, `\u` is a `u`
        return token[0][1:]
    if token["octal"]:
        return chr(int(token["octal"], 8))
    escaped = token["escaped"]
    if escaped in _SETS:
        return (_SETS[escaped],)
    if escaped is not None:
        return _CONTROLS.get(escaped, escaped)
    return (None,) if token[0] == "-" else token[0]


def _joined(members: list[str | _Ranges | None]) -> list[tuple[int, int]]:
    """The characters and ranges, without the sets. A `-` beside a set is only itself."""
    ranges = []
    position = 0
    while position < len(members):
        some = members[position : position + 3]
        if len(some) < 3 or some[1] is not None:
            some = some[:1]
        position += len(some)
        codes = [ord(member or "-") for member in some if not isinstance(member, tuple)]
        if len(codes) < 3:
            ranges += [(code, code) for code in codes]
        elif codes[0] <= codes[2]:
            ranges.append((codes[0], codes[2]))
        else:
            raise re.error("a range in [...] is upside down")
    return ranges
