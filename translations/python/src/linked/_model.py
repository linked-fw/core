"""The query model: plain immutable data between the DSL and the encoder.

The DSL builds these objects; `_encode` turns them into JSON. Paths know the shape they start
from, so a path written in a function (`p.name`) can be read from a sub-shape or a member.
"""

from __future__ import annotations

from collections.abc import Iterator, Mapping
from dataclasses import dataclass, field, fields, is_dataclass, replace
from datetime import datetime
from typing import Any, Literal, TypeAlias, TypeVar

from . import registry
from ._json import Json
from .errors import LinkedError, QueryError, refuses_deep
from .extensions import is_extension_aggregate
from .literals import TypedLiteral
from .metadata import ROOT_SHAPE, PropertyInfo

PartT = TypeVar("PartT")

# --- paths ----------------------------------------------------------------------------------


class Scope:
    """The node that a function of a query is called with. Each function has one of its own, and a
    path knows the one it starts at, so it can be used in the functions further in."""

    __slots__ = ()


#: What `Expr.count()` counts: the nodes of the query, wherever it is written.
NODES = Scope()


@dataclass(frozen=True, slots=True)
class Step:
    """One property of a path, and the shape its owner was cast to before it, if any."""

    prop: PropertyInfo
    cast: str | None = None


@dataclass(frozen=True, slots=True)
class Path:
    """Properties followed from a node of the shape `root`. No steps: that node itself."""

    root: str
    steps: tuple[Step, ...] = ()
    #: The shape the end of the path is read as, when `.as_()` says another than its own.
    cast: str | None = None
    #: The node it starts at; `None` is the node of the query.
    scope: Scope | None = field(default=None, compare=False, repr=False)

    @property
    def last(self) -> PropertyInfo | None:
        return self.steps[-1].prop if self.steps else None

    @property
    def is_single(self) -> bool:
        """One value at most: no property along the path reads as a set."""
        return all(step.prop.is_single for step in self.steps)

    @property
    def member_shape(self) -> str:
        """The shape that tells which properties the end of the path has."""
        if self.cast:
            return self.cast
        if self.last is None:
            return self.root
        return self.last.value_shape or ROOT_SHAPE

    def child(self, prop: PropertyInfo) -> Path:
        return Path(self.root, (*self.steps, Step(prop, self.cast)), scope=self.scope)

    def rooted_at(self, shape: str, scope: Scope | None) -> Path:
        """The same labels followed from another node, of a shape that extends this path's root."""
        if self.root == shape:
            return replace(self, scope=scope)
        of_any_node = self.steps and self.steps[0].prop.is_match
        if not of_any_node and not registry.is_sub_shape(shape, self.root):
            raise _out_of_scope(self, shape)
        path = Path(shape, scope=scope)
        for step in self.steps:
            owner = step.cast or path.member_shape
            prop = registry.shape_info(owner).find(step.prop.label)
            if step.prop.is_match:
                prop = step.prop
            if prop is None:  # only when an override narrowed to a shape without the property
                raise _out_of_scope(self, shape)
            path = replace(path, steps=(*path.steps, Step(prop, step.cast)))
        return replace(path, cast=self.cast)

    def in_python(self) -> str:
        """The path as a developer writes it: `Person.best_friend.name`."""
        names = (step.prop.attribute or step.prop.label for step in self.steps)
        return ".".join((registry.shape_info(self.root).name, *names))

    def __str__(self) -> str:
        return ".".join(step.prop.label for step in self.steps)


def _out_of_scope(path: Path, shape: str) -> QueryError:
    root, here = registry.shape_info(path.root).name, registry.shape_info(shape).name
    what = f"{root}.{path}" if path.steps else root
    hint = (
        f"read the relation as {root} first, with `.as_({root})`"
        if registry.is_sub_shape(path.root, shape)
        else f"use the properties of {here}; a path always starts at the shape it is used on, "
        "inside `.some()` and the like at the member"
    )
    return QueryError(f"{what} is used where {here} is read: {hint}")


# --- values and expressions -----------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class Constant:
    value: str | bool | float | datetime | TypedLiteral


@dataclass(frozen=True, slots=True)
class NodeRef:
    iri: str


@dataclass(frozen=True, slots=True)
class ContextRef:
    """A context node by name, or one property read off it."""

    name: str
    path: Path | None = None


@dataclass(frozen=True, slots=True)
class PathValue:
    path: Path


@dataclass(frozen=True, slots=True)
class Call:
    """An operator, comparison, function or aggregate, by its name on the wire."""

    name: str
    args: tuple[Expression, ...]


@dataclass(frozen=True, slots=True)
class Membership:
    value: Expression
    members: tuple[Expression, ...]
    negated: bool


@dataclass(frozen=True, slots=True)
class Logic:
    operator: Literal["and", "or"]
    left: Expression
    right: Expression


@dataclass(frozen=True, slots=True)
class Not:
    operand: Expression


Expression: TypeAlias = (
    "Constant | NodeRef | ContextRef | PathValue | Call | Membership | Logic | Not"
)


@dataclass(frozen=True, slots=True)
class Quantifier:
    """A condition on the members of a relation: `some`, or `none` when negated.

    `every` is kept as "none of them not"; the encoder writes it back. `links` are the
    conditions joined to it from the left.
    """

    path: Path
    #: What holds of a member, which is the node of `scope`.
    predicate: Condition
    scope: Scope = field(compare=False, repr=False)
    negated: bool = False
    links: tuple[tuple[Literal["and", "or"], Condition], ...] = ()

    def joined(self, operator: Literal["and", "or"], other: Condition) -> Quantifier:
        return replace(self, links=(*self.links, (operator, other)))


Condition: TypeAlias = "Expression | Quantifier"


def both(left: Condition, right: Condition) -> Condition:
    """`left and right`. A condition on members is written first, whatever side it stands on."""
    if isinstance(left, Quantifier):
        return left.joined("and", right)
    if isinstance(right, Quantifier):
        return right.joined("and", left)
    return Logic("and", left, right)


def negate(condition: Condition) -> Condition:
    """`not`, with quantifiers flipped rather than wrapped."""
    if not isinstance(condition, Quantifier):
        return Not(condition)
    return replace(
        condition,
        negated=not condition.negated,
        links=tuple(
            ("or" if operator == "and" else "and", _negate_link(link))
            for operator, link in condition.links
        ),
    )


def _negate_link(link: Condition) -> Condition:
    return link.operand if isinstance(link, Not) else negate(link)


def expressions_of(condition: Condition) -> Iterator[Expression]:
    """The expressions of a condition: itself, or those a quantifier and its links hold."""
    if not isinstance(condition, Quantifier):
        yield condition
        return
    yield from expressions_of(condition.predicate)
    for _, link in condition.links:
        yield from expressions_of(link)


def _is_aggregate(expression: Expression) -> bool:
    return isinstance(expression, Call) and (
        expression.name in ("count", "min", "max") or is_extension_aggregate(expression.name)
    )


def aggregates_in(expression: Expression) -> Iterator[str]:
    """The names of the aggregates in an expression, repeats included."""
    if isinstance(expression, Call) and _is_aggregate(expression):
        yield expression.name
    for part in parts_of(expression):
        yield from aggregates_in(part)


def reads_outside_aggregates(expression: Expression) -> bool:
    """Whether an expression reads a path that is not inside an aggregate."""
    if isinstance(expression, PathValue):
        return True
    if _is_aggregate(expression):
        return False
    return any(reads_outside_aggregates(part) for part in parts_of(expression))


def calls_in(*parts: Any) -> Iterator[Call]:
    """Every call in these parts of a query, wherever it stands."""
    # A loop, since conditions that add up are nested deeper than Python likes to recurse.
    todo = list(parts)
    while todo:
        part = todo.pop()
        if isinstance(part, Call):
            yield part
        if isinstance(part, tuple):
            todo += part
        elif is_dataclass(part) and not isinstance(part, (Path, PropertyInfo)):
            todo += (getattr(part, each.name) for each in fields(part))


def parts_of(expression: Expression) -> tuple[Expression, ...]:
    match expression:
        case Call(_, args):
            return args
        case Membership(value, members, _):
            return (value, *members)
        case Logic(_, left, right):
            return (left, right)
        case Not(operand):
            return (operand,)
        case _:
            return ()


# --- selects --------------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class Filter:
    """A condition on the values of one segment of a path, each the node of `scope`, read as the
    shape `cast` when the filter was written after a cast. A cast after the filter does not touch
    it."""

    segment: int
    condition: Condition
    scope: Scope = field(compare=False, repr=False)
    cast: str | None = None


@dataclass(frozen=True, slots=True)
class SubSelect:
    """What a relation field reads of its members, which have the member shape of its path and are
    the node of `scope`."""

    scope: Scope = field(compare=False, repr=False)
    fields: tuple[Field, ...] = ()
    limit: int | None = None
    offset: int | None = None
    order: tuple[SortKey, ...] = ()


@dataclass(frozen=True, slots=True)
class PathField:
    """`count` counts the values instead of reading them. `preloaded` marks what a component
    asks for."""

    path: Path
    name: str | None = None
    filter: Filter | None = None
    count: bool = False
    #: Every path of the query with this name ends at the same node.
    shared: str | None = None
    select: SubSelect | None = None
    preloaded: bool = False


@dataclass(frozen=True, slots=True)
class ComputedField:
    value: Expression
    name: str | None = None


Field: TypeAlias = "PathField | ComputedField"


@dataclass(frozen=True, slots=True)
class SortKey:
    key: Path | Expression
    descending: bool
    filter: Filter | None = None


@dataclass(frozen=True, slots=True)
class Exclusion:
    """What a select leaves out: a shape, a condition, or nodes that have these paths."""

    what: str | tuple[Path, ...] | Condition


@dataclass(frozen=True, slots=True)
class Grouping:
    keys: tuple[str, ...]
    having: Expression | None = None
    order: tuple[tuple[str, bool], ...] = ()


@dataclass(frozen=True, slots=True)
class SelectQuery:
    shape: str | None
    fields: tuple[Field, ...] | None = None
    #: Of a nested select, the member that its fields are read of.
    member: Scope | None = field(default=None, compare=False, repr=False)
    preloads: tuple[PathField, ...] = ()
    where: Condition | None = None
    order: tuple[SortKey, ...] = ()
    limit: int | None = None
    offset: int | None = None
    subject: NodeRef | ContextRef | None = None
    #: `None` is every node, and none at all is nobody.
    subjects: tuple[NodeRef | ContextRef, ...] | None = None
    one: bool = False
    no_subject: bool = False
    exclusions: tuple[Exclusion, ...] = ()
    graphs: tuple[str, ...] = ()
    grouping: Grouping | None = None
    transaction: str | None = None


@dataclass(frozen=True, slots=True)
class TallyQuery:
    """How many nodes a select reads, or whether it reads any. `graphs` replaces the select's."""

    operation: Literal["count", "ask"]
    select: SelectQuery
    graphs: tuple[str, ...] = ()
    transaction: str | None = None


# --- the nodes that paths start at ------------------------------------------------------------


@refuses_deep
def of_query(part: PartT, shape: str, node: Scope | None = None) -> PartT:
    """A part of a query on `shape` whose node is `node`, as it is kept: that node is `None` from
    now on. It is a whole, so every other node its paths start at is one it goes through."""
    here = (shape, None)
    moved: PartT = _Moving({None: here, node: here}, is_whole=True).part(part)
    return moved


@refuses_deep
def moved(part: PartT, shape: str, from_: Scope | None, to: Scope) -> PartT:
    """The part with the paths of one node starting at another one, of the shape `shape`."""
    found: PartT = _Moving({from_: (shape, to)}, is_whole=False).part(part)
    return found


class _Moving:
    """Lets paths start at other nodes."""

    def __init__(
        self, nodes: Mapping[Scope | None, tuple[str, Scope | None]], *, is_whole: bool
    ) -> None:
        self.nodes = nodes
        self.is_whole = is_whole

    def inside(self, scope: Scope, shape: str) -> _Moving:
        return _Moving({**self.nodes, scope: (shape, scope)}, is_whole=self.is_whole)

    def path(self, path: Path) -> Path:
        node = self.nodes.get(path.scope)
        if node is not None:
            return path.rooted_at(*node)
        if self.is_whole and path.scope is not NODES:
            raise of_another_query(path)
        return path

    def part(self, part: Any) -> Any:
        match part:
            case Path():
                return self.path(part)
            case Quantifier():
                path = self.path(part.path)
                return replace(
                    part,
                    path=path,
                    predicate=self.inside(part.scope, path.member_shape).part(part.predicate),
                    links=tuple((op, self.part(link)) for op, link in part.links),
                )
            case PathValue(path):
                return PathValue(self.path(path))
            case Call(name, args):
                return Call(name, tuple(map(self.part, args)))
            case Membership(value, members, negated):
                return Membership(self.part(value), tuple(map(self.part, members)), negated)
            case Logic(operator, left, right):
                return Logic(operator, self.part(left), self.part(right))
            case Not(operand):
                return Not(self.part(operand))
            case ComputedField():
                return replace(part, value=self.part(part.value))
            case PathField():
                path, select = self.path(part.path), part.select
                if select is not None:
                    member = self.inside(select.scope, path.member_shape)
                    select = replace(
                        select,
                        fields=tuple(map(member.part, select.fields)),
                        order=tuple(map(member.part, select.order)),
                    )
                filter_ = part.filter and self._filter(part.filter, path)
                return replace(part, path=path, filter=filter_, select=select)
            case SortKey(Path() as key):
                path = self.path(key)
                return replace(
                    part, key=path, filter=part.filter and self._filter(part.filter, path)
                )
            case SortKey():
                return replace(part, key=self.part(part.key))
            case _:
                return part

    def _filter(self, filter_: Filter, path: Path) -> Filter:
        prop = path.steps[filter_.segment].prop
        shape = (prop.is_relation and (filter_.cast or prop.value_shape)) or ROOT_SHAPE
        return replace(filter_, condition=self.inside(filter_.scope, shape).part(filter_.condition))


def of_another_query(path: Path) -> QueryError:
    return QueryError(
        f"{path.in_python()} is read of a node that is not there any more, of another query or of "
        "a function that has returned; use the parameters of this query and of the functions "
        "around"
    )


# --- mutations ------------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class Unset:
    """Clears a property."""


@dataclass(frozen=True, slots=True)
class ValueList:
    items: tuple[Value, ...]


@dataclass(frozen=True, slots=True)
class SetChange:
    add: tuple[Value, ...] | None
    remove: tuple[NodeRef | ContextRef, ...] | None


@dataclass(frozen=True, slots=True)
class NodeData:
    """A described node. Its shape is set only when the property does not already say it. The
    values keep the order they were given in."""

    shape: str | None
    id: str | None
    values: tuple[tuple[PropertyInfo, Value], ...]


Value: TypeAlias = "Expression | Unset | ValueList | SetChange | NodeData"


@dataclass(frozen=True, slots=True)
class Everything:
    """Every node of the shape."""


@dataclass(frozen=True, slots=True)
class Where:
    """The nodes to change or delete."""

    condition: Condition


@dataclass(frozen=True, slots=True)
class CreateQuery:
    shape: str
    data: NodeData
    transaction: str | None = None
    #: Why it cannot be written. It is told when the query is, so that a transaction hears of it.
    flaw: LinkedError | None = None


@dataclass(frozen=True, slots=True)
class UpdateQuery:
    shape: str
    data: NodeData
    upsert: bool
    target: NodeRef | ContextRef | Where | Everything | None = None
    transaction: str | None = None
    flaw: LinkedError | None = None


@dataclass(frozen=True, slots=True)
class DeleteQuery:
    shape: str | None
    target: tuple[NodeRef | ContextRef, ...] | Where | Everything
    #: Whether the links of other nodes to the deleted ones stay. Shape sync asks for it.
    keep_incoming: bool = False
    transaction: str | None = None
    flaw: LinkedError | None = None


# --- triples and graphs ---------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class TriplesQuery:
    subject: str | None = None
    predicate: str | None = None
    object: str | None = None
    #: Terms to look for in the position of the predicate or the object; one of the two at most.
    predicates: tuple[str, ...] | None = None
    objects: tuple[str, ...] | None = None
    graphs: tuple[str, ...] = ()
    limit: int | None = None
    record_class: str | None = None


@dataclass(frozen=True, slots=True)
class TermsQuery:
    """Which of the listed terms of a read occur."""

    read: TriplesQuery


MediaType: TypeAlias = Literal["text/turtle", "application/n-triples"]


@dataclass(frozen=True, slots=True)
class Content:
    text: str
    media_type: MediaType = "text/turtle"
    #: Whether the JSON has the text before the media type.
    text_first: bool = field(default=False, kw_only=True, repr=False, compare=False)


@dataclass(frozen=True, slots=True)
class GraphQuery:
    kind: Literal["create", "patch", "replace", "drop"]
    graph: str
    record_class: str
    record: Mapping[str, Json] | None = None
    content: Content | None = None
    #: What to insert and to delete, in the order given.
    patch: tuple[tuple[str, Content], ...] = ()
    content_hash: str | None = None
