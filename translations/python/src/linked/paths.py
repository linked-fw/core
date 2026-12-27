"""Property paths: which way a property goes through the graph.

A path is usually a node or a string in SPARQL's path syntax (`"ex:knows/ex:name"`,
`"^ex:next"`, `"ex:next*"`). The functions here build the same paths from nodes.
"""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal, NoReturn, TypeAlias

from ._json import Json
from .errors import ShapeError
from .nodes import Node, Prefix

Operator: TypeAlias = Literal[
    "seq", "alt", "inv", "zeroOrMore", "oneOrMore", "zeroOrOne", "negatedPropertySet"
]
_LISTS = frozenset({"seq", "alt", "negatedPropertySet"})


@dataclass(frozen=True, slots=True)
class PathOperation:
    """An operator with the paths it applies to."""

    operator: Operator
    operands: tuple[Path, ...]


#: One step (a node, or a string holding an IRI or prefixed name), or an operation on paths.
Path: TypeAlias = "str | Node | PathOperation"
#: What a property accepts as its path; a list is a sequence.
PathInput: TypeAlias = "Path | Sequence[PathInput]"


def seq(*steps: PathInput) -> PathOperation:
    """One step after the other (`a/b`)."""
    return _operation("seq", steps)


def alt(*branches: PathInput) -> PathOperation:
    """Any of these paths (`a|b`)."""
    return _operation("alt", branches)


def inverse(path: PathInput) -> PathOperation:
    """The path backwards (`^a`)."""
    return _operation("inv", [path])


def zero_or_more(path: PathInput) -> PathOperation:
    """The path any number of times (`a*`)."""
    return _operation("zeroOrMore", [path])


def one_or_more(path: PathInput) -> PathOperation:
    """The path at least once (`a+`)."""
    return _operation("oneOrMore", [path])


def zero_or_one(path: PathInput) -> PathOperation:
    """The path or nothing (`a?`)."""
    return _operation("zeroOrOne", [path])


def none_of(*steps: PathInput) -> PathOperation:
    """One step along any other property (`!(a|^b)`)."""
    return _operation("negatedPropertySet", steps)


def _operation(operator: Operator, operands: Sequence[PathInput]) -> PathOperation:
    return PathOperation(operator, tuple(_normalized(operand) for operand in operands))


def to_path(value: PathInput) -> Path:
    """The path a property declares, parsed and checked."""
    path = _normalized(value)
    _check(path)
    return path


def _normalized(value: PathInput) -> Path:
    if isinstance(value, str):
        if _is_bare_iri(value) or not _OPERATORS.search(value):
            return value
        return _Parser(value).parse()
    if isinstance(value, (Node, PathOperation)):
        return value
    if isinstance(value, Sequence):
        steps = tuple(_normalized(step) for step in value)
        return steps[0] if len(steps) == 1 else PathOperation("seq", steps)
    raise ShapeError(f"a property path is a node, a string or a list of them, got {value!r}")


def path_data(path: Path) -> Json:
    """The path as the contract's shape metadata writes it."""
    if isinstance(path, str):
        return path
    if isinstance(path, Node):
        return {"id": path.id}
    operands = [path_data(operand) for operand in path.operands]
    return {path.operator: operands if path.operator in _LISTS else operands[0]}


def step_iri(step: str | Node) -> str:
    """The IRI of one step: a prefixed name is written out with the prefixes that are loaded."""
    if isinstance(step, Node):
        return step.id
    return Prefix.to_full(step) if _PREFIXED_NAME.fullmatch(step) else step


def path_key(path: Path) -> object:
    """Equal for two paths that are the same once prefixes are expanded."""
    if isinstance(path, PathOperation):
        return (path.operator, *map(path_key, path.operands))
    text = path.id if isinstance(path, Node) else path
    prefix, colon, local = text.partition(":")
    namespace = Prefix.get_full_uri(prefix) if isinstance(path, str) and colon else None
    return text if namespace is None else namespace + local


# --- checks ---------------------------------------------------------------------------------

_OPERATORS = re.compile(r"[/|^*+?()!<]")
_SCHEME = re.compile(r"[A-Za-z][A-Za-z0-9+.\-]*:")
_UNSAFE_IN_IRI = re.compile(r'[\s\x00-\x20<>"{}|^`\\]')

_LETTER = (
    "A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u02ff\u0370-\u037d\u037f-\u1fff\u200c-\u200d"
    "\u2070-\u218f\u2c00-\u2fef\u3001-\ud7ff\uf900-\ufdcf\ufdf0-\ufffd\U00010000-\U000effff"
)
_NAME = _LETTER + "_\\-0-9\u00b7\u0300-\u036f\u203f-\u2040"
_PERCENT = "%[0-9A-Fa-f]{2}"
# SPARQL 1.1, 19.8: PN_PREFIX ':' PN_LOCAL, without backslash escapes.
_PREFIXED_NAME = re.compile(
    f"([{_LETTER}]([{_NAME}.]*[{_NAME}])?)?:"
    f"(([{_LETTER}_:0-9]|{_PERCENT})(([{_NAME}.:]|{_PERCENT})*([{_NAME}:]|{_PERCENT}))?)?"
)


def _is_bare_iri(text: str) -> bool:
    if "://" in text and _SCHEME.match(text):
        return not re.search(r"[|^*+?()!<>\s]", text)
    return bool(_SCHEME.match(text)) and not _OPERATORS.search(text)


def _check(path: Path) -> None:
    if isinstance(path, PathOperation):
        if not path.operands:
            raise ShapeError(f"the path operation {path.operator!r} needs at least one step")
        for operand in path.operands:
            _check(operand)
            if path.operator == "negatedPropertySet" and not _is_negatable(operand):
                raise ShapeError("`!` in a property path takes single steps, or `^` and a step")
        return
    if isinstance(path, Node):
        safe = not _UNSAFE_IN_IRI.search(path.id)
    else:
        safe = bool(_PREFIXED_NAME.fullmatch(path)) or (
            _is_bare_iri(path) and not _UNSAFE_IN_IRI.search(path)
        )
    if not safe:
        raise ShapeError(
            f"{str(path)!r} is no step of a property path: write a prefixed name (`ex:name`), "
            "an absolute IRI (`<urn:x:name>`) or a Node"
        )


def _is_negatable(path: Path) -> bool:
    if isinstance(path, PathOperation):
        return path.operator == "inv" and not isinstance(path.operands[0], PathOperation)
    return True


# --- parser ---------------------------------------------------------------------------------

_POSTFIX: dict[str, Operator] = {"*": "zeroOrMore", "+": "oneOrMore", "?": "zeroOrOne"}
_TOKEN = re.compile(r"<[^>]*>|[/|*+?()^!]|[^\s/|*+?()^!]+")


class _Parser:
    """Recursive descent over the tokens of a SPARQL property path."""

    def __init__(self, text: str) -> None:
        self._text = text
        self._tokens = _TOKEN.findall(text)
        self._next = 0

    def parse(self) -> Path:
        path = self._alternatives()
        if self._peek():
            self._fail(f"unexpected {self._peek()!r}")
        return path

    def _peek(self) -> str:
        return self._tokens[self._next] if self._next < len(self._tokens) else ""

    def _accept(self, *tokens: str) -> str:
        token = self._peek()
        if token not in tokens:
            return ""
        self._next += 1
        return token

    def _fail(self, problem: str) -> NoReturn:
        raise ShapeError(f"cannot read the property path {self._text!r}: {problem}")

    def _alternatives(self) -> Path:
        branches = [self._sequence()]
        while self._accept("|"):
            branches.append(self._sequence())
        return branches[0] if len(branches) == 1 else PathOperation("alt", tuple(branches))

    def _sequence(self) -> Path:
        steps = [self._unary()]
        while self._accept("/"):
            steps.append(self._unary())
        return steps[0] if len(steps) == 1 else PathOperation("seq", tuple(steps))

    def _unary(self) -> Path:
        if self._accept("^"):
            return PathOperation("inv", (self._unary(),))
        path = self._primary()
        postfix = self._accept(*_POSTFIX)
        return PathOperation(_POSTFIX[postfix], (path,)) if postfix else path

    def _primary(self) -> Path:
        if self._accept("("):
            path = self._alternatives()
            self._close()
            return path
        if not self._accept("!"):
            return self._iri()
        if not self._accept("("):
            return PathOperation("negatedPropertySet", (self._negated(),))
        items = [self._negated()]
        while self._accept("|"):
            items.append(self._negated())
        self._close()
        return PathOperation("negatedPropertySet", tuple(items))

    def _close(self) -> None:
        if not self._accept(")"):
            self._fail("a `)` is missing")

    def _negated(self) -> Path:
        return PathOperation("inv", (self._iri(),)) if self._accept("^") else self._iri()

    def _iri(self) -> Path:
        token = self._peek()
        if not token or token in "/|*+?()^!":
            self._fail(f"expected an IRI or a prefixed name, got {token or 'the end'!r}")
        self._next += 1
        if not token.startswith("<"):
            return token
        if not token.endswith(">"):
            self._fail("a `>` is missing")
        iri = token[1:-1]
        # Without `://` a bare string would read as a prefixed name, so it stays a node.
        return iri if "://" in iri else Node(iri)
