"""Reading: `Person.select(...)` and what follows from it."""

from __future__ import annotations

from collections.abc import Callable, Iterable, Mapping, Sequence
from typing import (
    TYPE_CHECKING,
    Any,
    Generic,
    Literal,
    Protocol,
    Self,
    TypeAlias,
    TypeVar,
    overload,
)

from . import _model as m
from . import registry
from ._answers import read_one, read_rows
from ._encode import shared_in
from ._fields import fields_of, is_property
from ._values import brief, described, listed, node_id
from .errors import QueryError, refuses_deep
from .expressions import (
    ExpressionNode,
    ListExpr,
    LiteralSet,
    Predicate,
    Quantifier,
    called,
    condition_model,
    condition_on,
    operand,
)
from .fieldset import FieldSet
from .metadata import ROOT_SHAPE
from .nodes import Node, Prefix, graph_iris
from .query import AnswerT_co, Transactional
from .query_context import Context
from .relations import Relation

if TYPE_CHECKING:
    from .grouping import GroupedSelect
    from .results import Row
    from .shape import Shape

#: The shape the nodes of a query have.
ShapeT_co = TypeVar("ShapeT_co", bound="Shape", covariant=True)
ShapeT = TypeVar("ShapeT", bound="Shape")
#: What one node is read as: its shape, or a `Row` when the fields have names.
RowT = TypeVar("RowT")

#: A node by itself, as an instance that has an id, by context name, or by its IRI or prefixed
#: name.
Target: TypeAlias = "Node | Shape | Context | str"

#: One field: a property, an expression, a nested select or a field set.
_Value: TypeAlias = "ExpressionNode | Quantifier | LiteralSet[Any] | ListExpr"
Field: TypeAlias = "_Value | type[Shape] | SelectBase[Any, Any, Any] | FieldSet | None"
#: A function from the node to one field or a list of them.
Fields: TypeAlias = "Callable[[type[ShapeT]], Field | Sequence[Field | Sequence[Field]]]"
#: A function from the node to a dict that names the fields of the result.
NamedFields: TypeAlias = "Callable[[type[ShapeT]], Mapping[str, Field]]"
#: Labels as on the wire (`"bestFriend.name"`), field sets, and dicts of those by relation.
Labels: TypeAlias = "Sequence[str | FieldSet | Mapping[str, Any]]"
#: Everything `select()` takes.
FieldsOf: TypeAlias = "Fields[ShapeT] | NamedFields[ShapeT] | FieldSet | Labels"

Direction: TypeAlias = Literal["ASC", "DESC"]


#: What `for_all()` has without a list. A list that is `None` by mistake is not everybody.
_EVERYBODY: Any = object()


class Component(Protocol):
    """Anything that says what it needs of a node, such as a view or a serializer."""

    @property
    def query(self) -> Select[Any, Any] | FieldSet: ...


#: What `preload_for()` takes: a component, as a class or an object, or just its query.
Preloadable: TypeAlias = "Component | type[Component] | Select[Any, Any] | FieldSet"


class SelectBase(Transactional[AnswerT_co], Generic[AnswerT_co, ShapeT_co, RowT]):
    """What selects of many nodes and of one node have in common."""

    __slots__ = ("_named", "_preloaded", "_relation")
    _model: m.SelectQuery
    _relation: Relation | None
    _preloaded: bool
    #: Whether the fields were given as a dict, which makes the rows dicts too.
    _named: bool

    def _with(self, **changes: Any) -> Self:
        copy = super()._with(**changes)
        copy._relation, copy._preloaded = self._relation, self._preloaded
        copy._named = self._named
        return copy

    def _as(self, kind: type[SelectT], **changes: Any) -> SelectT:
        """This query with changes, read as one node or as several."""
        select = self._with(**changes)
        return kind._make(select._model, select._relation, select._preloaded, select._named)

    @classmethod
    def _make(
        cls,
        model: m.SelectQuery,
        relation: Relation | None = None,
        preloaded: bool = False,
        named: bool = False,
    ) -> Self:
        select = cls(model)
        select._relation, select._preloaded, select._named = relation, preloaded, named
        return select

    def _as_field(self, name: str | None) -> m.PathField:
        relation, query = self._relation, self._model
        if relation is None:
            raise QueryError(
                "a select of a shape cannot be a field; select from a relation: "
                "p.friends.select(...)"
            )
        assert query.member is not None
        select = m.SubSelect(
            query.member, query.fields or (), query.limit, query.offset, query.order
        )
        return m.PathField(
            relation._path,
            name,
            relation._filter,
            shared=relation._shared,
            select=select,
            preloaded=self._preloaded,
        )

    def _refuse_nested(self, method: str) -> str:
        if self._relation is not None:
            raise QueryError(
                f".{method}() is not for a nested select; it can be sorted and paged, and the "
                "relation filtered before it: p.friends.where(...).select(...)"
            )
        assert self._model.shape is not None
        return self._model.shape

    # --- fields

    def preload(
        self, relation: Callable[[type[ShapeT_co]], type[Shape]], component: Preloadable
    ) -> Self:
        """Also reads what a component needs of a relation:
        `.preload(lambda p: p.pets, PetCard)`."""
        shape, node = self._refuse_nested("preload"), m.Scope()
        if not callable(relation):
            raise QueryError("preload() takes a function: .preload(lambda p: p.best_friend, Card)")
        found: Any = called(relation, _node(shape, node))
        if not isinstance(found, Relation):
            raise QueryError(
                f"preload() reads of a relation, such as p.best_friend; got {brief(found)}"
            )
        added = m.of_query(preloaded(found, component)._as_field(None), shape, node)
        return self._with(preloads=(*self._model.preloads, added))

    # --- which nodes

    def where(self, condition: Callable[[type[ShapeT_co]], Predicate]) -> Self:
        """Only nodes that meet the condition. Conditions add up, as with `.and_()`."""
        added = condition_at(self._refuse_nested("where"), condition)
        where = self._model.where
        return self._with(where=added if where is None else m.both(where, added))

    def minus(
        self,
        what: type[Shape] | Callable[[type[ShapeT_co]], Predicate | Field | Sequence[Field]],
    ) -> Self:
        """Leaves out nodes of another shape, that meet a condition, or that have these
        properties: `.minus(Employee)`, `.minus(lambda p: p.hobby.equals("Go"))`,
        `.minus(lambda p: [p.hobby, p.friends])`."""
        scope = self._refuse_nested("minus")
        return self._with(exclusions=(*self._model.exclusions, _exclusion(scope, what)))

    def for_(self, node: Target | None) -> SelectOne[ShapeT_co, RowT]:
        """Only this node, read as one object. `None` is nobody: the result is `None`."""
        self._refuse_nested("for_")
        if node is None:
            return self._as(SelectOne, subject=None, subjects=None, one=True, no_subject=True)
        target = subject(node)
        return self._as(SelectOne, subject=target, subjects=None, one=True, no_subject=False)

    def for_all(self, nodes: Iterable[Target] = _EVERYBODY) -> Select[ShapeT_co, RowT]:
        """Only these nodes; an empty list is nobody. Without a list every node of the shape
        again."""
        self._refuse_nested("for_all")
        if isinstance(nodes, (str, Node)) or described(nodes):
            raise QueryError("for_all() takes a list of nodes; for one node use for_()")
        subjects = None if nodes is _EVERYBODY else tuple(map(subject, listed(nodes)))
        nobody = subjects == ()
        return self._as(Select, subject=None, subjects=subjects, one=False, no_subject=nobody)

    def from_(self, graphs: Node | str | Iterable[Node | str]) -> Self:
        """Reads from this named graph only, or from these."""
        self._refuse_nested("from_")
        return self._with(graphs=graph_iris(graphs))

    # --- order and number

    def order_by(
        self,
        keys: Callable[[type[ShapeT_co]], Field | Sequence[Field]],
        direction: Direction = "ASC",
    ) -> Self:
        """Sorts by a property or expression, or by a list of them, all in the same direction:
        `.order_by(lambda p: [p.hobby, p.name], "DESC")`."""
        shape = self._model.shape
        assert shape is not None
        if not callable(keys):
            raise QueryError(
                f"order_by() takes a function: .order_by(lambda p: p.name); got {brief(keys)}"
            )
        member = self._model.member
        node = m.Scope() if member is None else member
        written: Any = called(keys, _node(shape, node))
        found = [_sort_key(key, descending(direction)) for key in _several(written)]
        if not found:
            raise QueryError("order_by() needs something to sort by")
        if member is None:
            return self._with(order=tuple(m.of_query(key, shape, node) for key in found))
        for key in found:
            path = key.key if isinstance(key.key, m.Path) else m.Path(shape)
            own = path.scope is member and len(path.steps) == 1 and not path.steps[0].prop.is_match
            if not own or key.filter:
                raise QueryError("a nested select sorts by properties of its members only")
        return self._with(order=tuple(found))

    def limit(self, count: int) -> Self:
        return self._with(limit=whole_number(count, "limit"))

    def offset(self, count: int) -> Self:
        return self._with(offset=whole_number(count, "offset"))

    def one(self) -> SelectOne[ShapeT_co, RowT]:
        """The first node only, read as one object."""
        self._refuse_nested("one")
        return self._as(SelectOne, limit=1, one=True)

    # --- other questions

    def count(self) -> CountQuery:
        """Asks how many nodes there are. Fields, order and paging do not matter."""
        if self._refuse_nested("count") == ROOT_SHAPE:
            raise QueryError("counting every node of the store is not possible; count a shape")
        self._refuse_shared("a count")
        return CountQuery(m.TallyQuery("count", self._model, transaction=self._model.transaction))

    def exists(self) -> AskQuery:
        """Asks whether there is any such node."""
        self._refuse_nested("exists")
        self._refuse_shared("an ask")
        return AskQuery(m.TallyQuery("ask", self._model, transaction=self._model.transaction))

    def _refuse_shared(self, what: str) -> None:
        name = next(shared_in((*(self._model.fields or ()), *self._model.preloads)), None)
        if name is not None:
            raise QueryError(
                f"the paths with the name {name!r} decide which nodes there are, and {what} leaves "
                "the fields out; compare the paths in .where()"
            )

    def in_transaction(self, transaction: str) -> Self:
        self._refuse_nested("in_transaction")
        return super().in_transaction(transaction)

    def to_json(self) -> str:
        self._refuse_nested("to_json")
        return super().to_json()


SelectT = TypeVar("SelectT", bound=SelectBase[Any, Any, Any])


class Select(SelectBase[list[RowT], ShapeT_co, RowT], Generic[ShapeT_co, RowT]):
    """Reads fields of the nodes of a shape.

    `Person.select(...)` runs by itself. `p.friends.select(...)` is a field of another select and
    can only be sorted and paged.
    """

    __slots__ = ()

    @classmethod
    def _of_shape(cls, shape: str, fields: Any = None) -> Select[Any, Any]:
        """No `fields` is a select of nothing in particular, which the wire tells from an empty
        one."""
        query = cls._make(m.SelectQuery(shape))
        return query if fields is None else query._reading(shape, fields)

    def _reading(self, shape: str, fields: Any) -> Self:
        given: list[object] = []
        if callable(fields) and not isinstance(fields, type):
            fields = _noting(fields, given)
        select = self._with(fields=fields_of(shape, fields))
        select._named = any(isinstance(result, Mapping) for result in given)
        return select

    def _read(self, answer: Any) -> list[RowT]:
        return read_rows(self._model, answer, named=self._named)

    @classmethod
    def _of_relation(cls, relation: Relation, fields: Any) -> Select[Any, Any]:
        if not relation._path.steps:
            raise QueryError("a nested select starts at a relation, not at the node itself")
        shape, member = relation._path.member_shape, m.Scope()
        found = () if fields is None else fields_of(shape, fields, member)
        return cls._make(m.SelectQuery(shape, found, member), relation)

    @overload
    def select(self, fields: NamedFields[ShapeT_co], /) -> Select[ShapeT_co, Row]: ...
    @overload
    def select(
        self, fields: Fields[ShapeT_co] | FieldSet | Labels, /
    ) -> Select[ShapeT_co, ShapeT_co]: ...
    def select(self, fields: Any, /) -> Any:
        """Reads these fields instead."""
        return self._reading(self._refuse_nested("select"), fields)

    def select_all(self) -> Select[ShapeT_co, ShapeT_co]:
        """Reads every property."""
        return self.select(registry.shape_info(self._refuse_nested("select_all")).labels)

    def group_by(self, *names: str) -> GroupedSelect:
        """Groups by fields of this select, given by name. The others must be aggregates."""
        from .grouping import GroupedSelect

        self._refuse_nested("group_by")
        return GroupedSelect._of(self._model, names)


class SelectOne(SelectBase["RowT | None", ShapeT_co, RowT], Generic[ShapeT_co, RowT]):
    """Reads fields of one node: the result is that node, or `None`."""

    __slots__ = ()

    def _read(self, answer: Any) -> Any:
        return read_one(self._model, answer, named=self._named)

    def group_by(self, *names: str) -> GroupedSelect:
        """Does not exist for one node."""
        raise QueryError(
            "group_by(): it groups many nodes, so it cannot follow for_() or one(); "
            f"leave that out to group by {', '.join(names)}"
        )


class _Tally(Transactional[AnswerT_co]):
    __slots__ = ()
    _model: m.TallyQuery

    def from_(self, graphs: Node | str | Iterable[Node | str]) -> Self:
        """Looks in this named graph only, or in these."""
        return self._with(graphs=graph_iris(graphs))


class CountQuery(_Tally[int]):
    """How many nodes there are."""

    __slots__ = ()

    def _read(self, answer: Any) -> int:
        return int(answer)


class AskQuery(_Tally[bool]):
    """Whether there is any such node."""

    __slots__ = ()

    def _read(self, answer: Any) -> bool:
        return bool(answer)


def _noting(function: Callable[[Any], Any], results: list[object]) -> Callable[[Any], Any]:
    """The function, that also notes what it gave."""

    def noting(node: Any) -> Any:
        results.append(function(node))
        return results[-1]

    return noting


def _node(shape: str, node: m.Scope) -> Any:
    """What a function of a query is called with."""
    return Relation(m.Path(shape, scope=node))


def condition_at(shape: str, function: object) -> m.Condition:
    """The condition a function writes on the nodes of a shape."""
    node = m.Scope()
    return m.of_query(condition_model(condition_on(_node(shape, node), function)), shape, node)


def _several(value: Any) -> Sequence[Any]:
    return value if isinstance(value, (list, tuple)) else (value,)


def descending(direction: object) -> bool:
    if direction not in ("ASC", "DESC"):
        raise QueryError(f"a direction is 'ASC' or 'DESC', got {direction!r}")
    return direction == "DESC"


def subject(node: Target) -> m.NodeRef | m.ContextRef:
    """The node a query is about. A context counts by name only while nothing is set for it."""
    if isinstance(node, Context):
        return m.NodeRef(node.node.id) if node.node else m.ContextRef(node.name)
    if (iri := node_id(node)) is not None:
        return m.NodeRef(iri)
    if isinstance(node, str):
        return m.NodeRef(Prefix.to_full(node))
    raise QueryError(
        f"a node is needed: a term, an IRI or get_query_context(...); got {brief(node)}"
    )


def preloaded(relation: Relation, component: Preloadable) -> Select[Any, Any]:
    query: Any = component
    if not isinstance(query, (SelectBase, FieldSet)):
        query = getattr(query, "query", None)
    if not isinstance(query, (SelectBase, FieldSet)):
        raise QueryError(
            f"a component with a `query` is needed, or a select or FieldSet; got {brief(component)}"
        )
    if isinstance(query, FieldSet):
        fields: tuple[m.Field, ...] = query._fields
    elif query._relation is None:
        fields = query._model.fields or ()
    else:
        raise QueryError("a component asks for a select of a shape, not of a relation")
    select = Select._of_relation(relation, [])
    select._preloaded = True
    shape, member = relation._path.member_shape, select._model.member
    assert member is not None
    return select._with(fields=tuple(m.moved(field, shape, None, member) for field in fields))


def whole_number(count: int, name: str) -> int:
    if not isinstance(count, int) or isinstance(count, bool) or count < 0:
        raise QueryError(f"{name}() takes a whole number, zero or more, got {count!r}")
    return count


def _exclusion(shape: str, what: Any) -> m.Exclusion:
    if isinstance(what, type):
        iri: str = what.__iri__  # type: ignore[attr-defined]
        return m.Exclusion(iri)
    if not callable(what):
        raise QueryError(
            "minus() takes a shape, or a function to a condition or properties: "
            f"lambda p: p.hobby.equals('Go'); got {brief(what)}"
        )
    node = m.Scope()
    found = called(what, _node(shape, node))
    if not isinstance(found, (list, tuple)) and not _is_path(found):
        return m.Exclusion(m.of_query(condition_model(found), shape, node))
    paths = []
    for item in _several(found):
        path = (
            item._path
            if isinstance(item, Relation)
            else item._expression.path
            if _is_path(item)
            else None
        )
        if path is None or item._filter or not path.steps:
            raise QueryError(
                f"several things to leave out must all be properties, got {brief(item)}"
            )
        paths.append(m.of_query(path, shape, node))
    if not paths:
        raise QueryError("minus() needs a shape, a condition or properties")
    return m.Exclusion(tuple(paths))


def _is_path(value: object) -> bool:
    if isinstance(value, (Relation, ListExpr)):
        return True
    return isinstance(value, (ExpressionNode, LiteralSet)) and isinstance(
        value._expression, m.PathValue
    )


@refuses_deep
def _sort_key(key: object, descending: bool) -> m.SortKey:
    if isinstance(key, (Relation, ExpressionNode, LiteralSet)):
        if isinstance(key, Relation):
            return m.SortKey(key._path, descending, key._filter)
        if is_property(key):
            assert isinstance(key._expression, m.PathValue)
            return m.SortKey(key._expression.path, descending, key._filter)
        expression = operand(key)
        if any(m.aggregates_in(expression)):
            raise QueryError(
                "order_by() cannot sort by an aggregate (.size(), .min(), .max(), "
                ".count_distinct()); group first, then sort the groups"
            )
        if isinstance(expression, m.ContextRef):
            raise QueryError(
                f"order_by() cannot sort by {expression.path or 'the node'} of a context, which is "
                "the same for every node"
            )
        return m.SortKey(expression, descending)
    raise QueryError(f"order_by() sorts by properties and expressions of p, got {brief(key)}")
