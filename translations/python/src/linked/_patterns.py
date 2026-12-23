"""Runs the regular expressions of shapes, which are JavaScript's, with Python's `re`."""

from __future__ import annotations

import re
from functools import lru_cache

from .errors import ShapeError

_FLAGS = {"i": re.IGNORECASE, "m": re.MULTILINE, "s": re.DOTALL}
_TOKEN = re.compile(r"\\u\{([0-9A-Fa-f]+)\}|\\k<(\w+)>|\\.|\(\?<(?=\w)|.", re.DOTALL)
_SPACE = "\\t-\\r \\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000\\ufeff"
# What is written differently in Python. JavaScript's \d, \w and \b know ASCII only.
_OUTSIDE = {
    "\\/": "/",
    "\\s": f"[{_SPACE}]",
    "\\S": f"[^{_SPACE}]",
    "(?<": "(?P<",
    **{escape: f"(?a:{escape})" for escape in ("\\d", "\\D", "\\w", "\\W", "\\b", "\\B")},
}
_IN_CLASS = {"\\/": "/", "\\s": _SPACE, "\\d": "0-9", "\\w": "A-Za-z0-9_", "[": "\\["}


@lru_cache
def compile_pattern(source: str, flags: str) -> re.Pattern[str]:
    in_class = False
    parts = []
    for token in _TOKEN.finditer(source):
        text, code_point, group = token[0], token[1], token[2]
        if code_point:
            text = re.escape(chr(int(code_point, 16)))
        elif group:
            text = f"(?P={group})"
        elif text == "$" and not in_class and "m" not in flags:
            text = r"\Z"  # `$` would also match before a final line break
        else:
            text = (_IN_CLASS if in_class else _OUTSIDE).get(text, text)
        in_class = text != "]" if in_class else text == "["
        parts.append(text)
    python_flags = re.NOFLAG
    for flag in flags:
        python_flags |= _FLAGS.get(flag, re.NOFLAG)
    try:
        return re.compile("".join(parts), python_flags)
    except re.error as error:
        raise ShapeError(f"the pattern /{source}/{flags} cannot be checked here: {error}") from None
