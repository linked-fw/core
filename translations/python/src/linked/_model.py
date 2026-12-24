"""The query model: plain immutable data between the DSL and the encoder.

The DSL builds these objects; `_encode` turns them into JSON. Paths know the shape they start
from, so a path written on a class (`Person.name`) can be read from a sub-shape or a member.
"""

from __future__ import annotations

from collections.abc import Iterator, Mapping
from dataclasses import dataclass, field, replace
from datetime import datetime
from typing import Literal, TypeAlias

from . import registry
from ._json import Json
from .errors import QueryError, refuses_deep
from .metadata import ROOT_SHAPE, PropertyInfo

# --- paths ----------------------------------------------------------------------------------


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
    #: The member a function was called with, when the path starts at one: `lambda friend: ...`.
    member: object | None = field(default=None, compare=False, repr=False)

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
        return Path(self.root, (*self.steps, Step(prop, self.cast)), member=self.member)

    def rooted_at(self, scope: str) -> Path:
        """The same labels followed from another shape, which must extend this path's root."""
        if self.root == scope:
            return self
        if not registry.is_sub_shape(scope, self.root):
            raise _out_of_scope(self, scope)
        path = Path(scope)
        for step in self.steps:
            owner = step.cast or path.member_shape
            prop = registry.shape_info(owner).find(step.prop.label)
            if prop is None:  # only when an override narrowed to a shape without the property
                raise _out_of_scope(self, scope)
            path = Path(scope, (*path.steps, Step(prop, step.cast)))
        return replace(path, cast=self.cast)

    def in_python(self) -> str:
        """The path as a developer writes it: `Person.best_friend.name`."""
        names = (step.prop.attribute or step.prop.label for step in self.steps)
        return ".".join((registry.shape_info(self.root).name, *names))

    def __str__(self) -> str:
        return ".".join(step.prop.label for step in self.steps)


def _out_of_scope(path: Path, scope: str) -> QueryError:
    root, here = registry.shape_info(path.root).name, registry.shape_info(scope).name
    what = f"{root}.{path}" if path.steps else root
    hint = (
        f"read the relation as {root} first, with `.as_({root})`"
        if registry.is_sub_shape(path.root, scope)
        else f"use the properties of {here}; a path always starts at the shape it is used on, "
        "inside `.any()` and the like at the member"
    )
    return QueryError(f"{what} is used where {here} is read: {hint}")


# --- values and expressions -----------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class Constant:
    value: str | bool | float | datetime


@dataclass(frozen=True, slots=True)
class NodeRef:
    iri: str


@dataclass(frozen=True, slots=True)
class ContextRef:
    """A context node by name, or one property read off it."""

    name: str
    label: str | None = None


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
    predicate: Condition
    negated: bool = False
    links: tuple[tuple[Literal["and", "or"], Condition], ...] = ()
    #: Whether the condition reads another node than the member, which JSON cannot say.
    reads_outer: bool = field(default=False, compare=False)

    def joined(self, operator: Literal["and", "or"], other: Condition) -> Quantifier:
        return replace(self, links=(*self.links, (operator, other)))


Condition: TypeAlias = "Expression | Quantifier"


def reads_outer(condition: Condition, member: object | None) -> bool:
    """Whether a condition on this member has paths that start at another node.

    `member` is `None` for a condition written with class attributes, which are always about the
    member. Core has no JSON for a comparison with such another node, and that is refused.
    """
    found = False
    todo: list[Condition] = [condition]
    while todo:
        part = todo.pop()
        if isinstance(part, Quantifier):
            found |= part.path.member is not member
            todo += (link for _, link in part.links)
            continue
        if isinstance(part, PathValue):
            found |= part.path.member is not member
        if isinstance(part, Call) and part.name == "=":
            paths = [arg.path for arg in part.args if isinstance(arg, PathValue)]
            if len(paths) == 2 and any(
                path.member is not member and (path.last is None or path.last.is_relation)
                for path in paths
            ):
                raise QueryError(
                    "a member cannot be compared with the node outside the condition or with a "
                    "relation of it; the query would compare the member with itself"
                )
        todo += parts_of(part)
    return found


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


@refuses_deep
def rooted_at(condition: Condition, scope: str) -> Condition:
    """The condition with every path starting at `scope`."""
    return _condition_at(condition, scope)


def _condition_at(condition: Condition, scope: str) -> Condition:
    if isinstance(condition, Quantifier):
        path = condition.path.rooted_at(scope)
        return replace(
            condition,
            path=path,
            predicate=_condition_at(condition.predicate, path.member_shape),
            links=tuple((op, _condition_at(link, scope)) for op, link in condition.links),
        )
    return _expression_at(condition, scope)


@refuses_deep
def expression_at(expression: Expression, scope: str) -> Expression:
    """The expression with every path starting at `scope`."""
    return _expression_at(expression, scope)


def _expression_at(expression: Expression, scope: str) -> Expression:
    match expression:
        case PathValue(path):
            return PathValue(path.rooted_at(scope))
        case Call(name, args):
            return Call(name, tuple(_expression_at(arg, scope) for arg in args))
        case Membership(value, members, negated):
            return Membership(
                _expression_at(value, scope),
                tuple(_expression_at(member, scope) for member in members),
                negated,
            )
        case Logic(operator, left, right):
            return Logic(operator, _expression_at(left, scope), _expression_at(right, scope))
        case Not(operand):
            return Not(_expression_at(operand, scope))
        case _:
            return expression


def expressions_of(condition: Condition) -> Iterator[Expression]:
    """The expressions of a condition: itself, or those a quantifier and its links hold."""
    if not isinstance(condition, Quantifier):
        yield condition
        return
    yield from expressions_of(condition.predicate)
    for _, link in condition.links:
        yield from expressions_of(link)


AGGREGATES = frozenset({"count", "min", "max"})


def aggregates_in(expression: Expression) -> Iterator[str]:
    """The names of the aggregates in an expression, repeats included."""
    if isinstance(expression, Call) and expression.name in AGGREGATES:
        yield expression.name
    for part in parts_of(expression):
        yield from aggregates_in(part)


def reads_outside_aggregates(expression: Expression) -> bool:
    """Whether an expression reads a path that is not inside an aggregate."""
    if isinstance(expression, PathValue):
        return True
    if isinstance(expression, Call) and expression.name in AGGREGATES:
        return False
    return any(reads_outside_aggregates(part) for part in parts_of(expression))


def paths_in(expression: Expression) -> Iterator[Path]:
    """The paths an expression reads."""
    if isinstance(expression, PathValue):
        yield expression.path
    for part in parts_of(expression):
        yield from paths_in(part)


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
    """A condition on the values of one segment of a path, read as the shape `cast` when the
    filter was written after a cast. A cast after the filter does not touch it."""

    segment: int
    condition: Condition
    cast: str | None = None

    def rooted_on(self, path: Path) -> Filter:
        """The same filter, with its condition starting at the members of `path`."""
        prop = path.steps[self.segment].prop
        if not prop.is_relation:
            return self
        scope = self.cast or prop.value_shape or ROOT_SHAPE
        return replace(self, condition=rooted_at(self.condition, scope))


@dataclass(frozen=True, slots=True)
class SubSelect:
    """What a relation field reads of its members, which have the member shape of its path."""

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
    select: SubSelect | None = None
    preloaded: bool = False


@dataclass(frozen=True, slots=True)
class ComputedField:
    value: Expression
    name: str | None = None


Field: TypeAlias = "PathField | ComputedField"


def field_at(field: Field, scope: str) -> Field:
    """The field with every path starting at `scope`."""
    if isinstance(field, ComputedField):
        return replace(field, value=expression_at(field.value, scope))
    path = field.path.rooted_at(scope)
    select = field.select
    if select is not None:
        member = path.member_shape
        select = replace(
            select,
            fields=tuple(field_at(inner, member) for inner in select.fields),
            order=tuple(sort_key_at(key, member) for key in select.order),
        )
    return replace(
        field, path=path, filter=field.filter and field.filter.rooted_on(path), select=select
    )


@dataclass(frozen=True, slots=True)
class SortKey:
    key: Path | Expression
    descending: bool
    filter: Filter | None = None


def sort_key_at(key: SortKey, scope: str) -> SortKey:
    if not isinstance(key.key, Path):
        return replace(key, key=expression_at(key.key, scope))
    path = key.key.rooted_at(scope)
    return replace(key, key=path, filter=key.filter and key.filter.rooted_on(path))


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
    preloads: tuple[PathField, ...] = ()
    where: Condition | None = None
    order: tuple[SortKey, ...] = ()
    limit: int | None = None
    offset: int | None = None
    subject: NodeRef | ContextRef | None = None
    subjects: tuple[str, ...] = ()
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

    def __post_init__(self) -> None:
        todo = [self.condition]
        while todo:
            part = todo.pop()
            if not isinstance(part, Quantifier):
                continue
            if part.reads_outer:
                raise QueryError(
                    "the condition on the members reads another node, and the query would read "
                    "the member instead: it could change or delete far too much. Inside a lambda "
                    "use only its parameter"
                )
            todo += (part.predicate, *(link for _, link in part.links))


@dataclass(frozen=True, slots=True)
class CreateQuery:
    shape: str
    data: NodeData
    transaction: str | None = None


@dataclass(frozen=True, slots=True)
class UpdateQuery:
    shape: str
    data: NodeData
    upsert: bool
    target: NodeRef | ContextRef | Where | Everything | None = None
    transaction: str | None = None


@dataclass(frozen=True, slots=True)
class DeleteQuery:
    shape: str | None
    target: tuple[NodeRef | ContextRef, ...] | Where | Everything
    #: Whether the links of other nodes to the deleted ones stay. Shape sync asks for it.
    keep_incoming: bool = False
    transaction: str | None = None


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
