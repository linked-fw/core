"""Reading: `Person.select(...)` and what follows from it."""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import TYPE_CHECKING, Any, Protocol, Self, TypeAlias

from . import _model as m
from . import registry
from ._fields import field_of, fields_of, is_property, path_by_labels
from ._values import listed
from .errors import QueryError, refuses_deep
from .expressions import (
    Expr,
    ListExpr,
    LiteralSet,
    Predicate,
    condition_model,
    operand,
)
from .fieldset import FieldSet
from .metadata import ROOT_SHAPE
from .nodes import Node, expand, graph_iris
from .query import Transactional
from .query_context import Context
from .relations import Relation

if TYPE_CHECKING:
    from .grouping import GroupedSelect

#: A node by itself, by name, or by its IRI or prefixed name.
Target: TypeAlias = "Node | Context | str"


class Component(Protocol):
    """Anything that says what it needs of a node, such as a view or a serializer."""

    @property
    def query(self) -> Select | FieldSet: ...


#: What `preload()` takes: a component, as a class or an object, or just its query.
Preloadable: TypeAlias = "Component | type[Component] | Select | FieldSet"


class Select(Transactional):
    """Reads fields of the nodes of a shape.

    `Person.select(...)` runs by itself. `Person.friends.select(...)` is a field of another
    select and can only be sorted and paged.
    """

    __slots__ = ("_preloaded", "_relation")
    _model: m.SelectQuery
    _relation: Relation | None
    _preloaded: bool

    @classmethod
    def _of_shape(
        cls, shape: str, items: tuple[Any, ...], named: Mapping[str, Any], *, bare: bool = False
    ) -> Select:
        """`bare` is a select of nothing in particular, which the wire tells from an empty one."""
        fields = None if bare else fields_of(shape, items, named)
        select = cls(m.SelectQuery(shape, fields))
        select._relation, select._preloaded = None, False
        return select

    @classmethod
    def _of_relation(
        cls,
        relation: Relation,
        items: Iterable[Any],
        named: Mapping[str, Any],
        *,
        preloaded: bool = False,
    ) -> Select:
        if not relation._path.steps:
            raise QueryError("a nested select starts at a relation, not at the member itself")
        scope = relation._path.member_shape
        given = {name: item for name, item in named.items() if item is not None}
        fields = fields_of(scope, (item for item in items if item is not None), given)
        select = cls(m.SelectQuery(scope, fields))
        select._relation, select._preloaded = relation, preloaded
        return select

    def _with(self, **changes: Any) -> Self:
        copy = super()._with(**changes)
        copy._relation, copy._preloaded = self._relation, self._preloaded
        return copy

    def _as_field(self, name: str | None) -> m.PathField:
        relation, query = self._relation, self._model
        if relation is None:
            raise QueryError(
                "a select of a shape cannot be a field; select from a relation: "
                "Person.friends.select(...)"
            )
        select = m.SubSelect(query.fields or (), query.limit, query.offset, query.order)
        return m.PathField(
            relation._path, name, relation._filter, select=select, preloaded=self._preloaded
        )

    def _refuse_nested(self, method: str) -> str:
        if self._relation is not None:
            raise QueryError(
                f".{method}() is not for a nested select; it can be sorted and paged, and the "
                "relation filtered before it: Person.friends.where(...).select(...)"
            )
        assert self._model.shape is not None
        return self._model.shape

    # --- fields

    def select(self, /, *fields: Any, **named: Any) -> Self:
        """Reads these fields instead."""
        return self._with(fields=fields_of(self._refuse_nested("select"), fields, named))

    def select_all(self) -> Self:
        """Reads every property."""
        scope = self._refuse_nested("select_all")
        return self.select(*registry.shape_info(scope).labels)

    def preload(self, relation: Any, component: Preloadable) -> Self:
        """Also reads what a component needs of a relation."""
        scope = self._refuse_nested("preload")
        if isinstance(relation, str):
            relation = Relation(path_by_labels(scope, relation))
        added = m.field_at(preloaded(relation, component)._as_field(None), scope)
        return self._with(preloads=(*self._model.preloads, added))

    # --- which nodes

    def where(self, condition: Predicate) -> Self:
        """Only nodes that meet the condition. Conditions add up, as with `&`."""
        added = m.rooted_at(condition_model(condition), self._refuse_nested("where"))
        where = self._model.where
        return self._with(where=added if where is None else m.both(where, added))

    def exclude(self, *what: Any) -> Self:
        """Leaves out nodes of another shape, that meet a condition, or that have these
        properties: `.exclude(Employee)`, `.exclude(Person.hobby == "Go")`,
        `.exclude(Person.hobby, Person.friends)`."""
        scope = self._refuse_nested("exclude")
        return self._with(exclusions=(*self._model.exclusions, _exclusion(scope, what)))

    def for_id(self, node: Target | None) -> Self:
        """Only this node, read as one object. `None` is nobody: the result is empty."""
        self._refuse_nested("for_id")
        if node is None:
            return self._with(subject=None, subjects=(), one=True, no_subject=True)
        target = subject(node)
        # As in core, only a context without a node takes back an earlier `for_id(None)`.
        nobody = self._model.no_subject and not isinstance(target, m.ContextRef)
        return self._with(subject=target, subjects=(), one=True, no_subject=nobody)

    def for_ids(self, nodes: Iterable[Target]) -> Self:
        """Only these nodes. Beware: as in core, no nodes at all is no restriction and reads
        every node; check for an empty list first."""
        self._refuse_nested("for_ids")
        if isinstance(nodes, str):
            raise QueryError("for_ids() takes a list of nodes; for one node use for_id()")
        ids = []
        for node in listed(nodes):
            found = subject(node)
            if isinstance(found, m.ContextRef):
                raise QueryError(f"for_ids() needs known nodes; nothing is set for {node!r}")
            ids.append(found.iri)
        return self._with(subject=None, subjects=tuple(ids), one=False)

    def for_all(self) -> Self:
        """Every node of the shape again, after `for_id()` or `for_ids()`."""
        return self.for_ids([])

    def from_graphs(self, *graphs: Node | str) -> Self:
        """Reads from these named graphs only."""
        self._refuse_nested("from_graphs")
        return self._with(graphs=graph_iris(graphs))

    # --- order and number

    def order_by(self, *keys: Any, descending: bool = False) -> Self:
        """Sorts by properties or expressions, all in the same direction."""
        scope = self._model.shape
        assert scope is not None
        if not keys:
            raise QueryError("order_by() needs something to sort by")
        order = tuple(m.sort_key_at(_sort_key(key, descending), scope) for key in keys)
        if self._relation is not None:
            for key in order:
                if not isinstance(key.key, m.Path) or key.filter or len(key.key.steps) != 1:
                    raise QueryError("a nested select sorts by properties of its members only")
        return self._with(order=order)

    def limit(self, count: int) -> Self:
        return self._with(limit=whole_number(count, "limit"))

    def offset(self, count: int) -> Self:
        return self._with(offset=whole_number(count, "offset"))

    def one(self) -> Self:
        """The first node only, read as one object."""
        self._refuse_nested("one")
        return self._with(limit=1, one=True)

    # --- other questions

    def count(self) -> Tally:
        """Asks how many nodes there are. Fields, order and paging do not matter."""
        if self._refuse_nested("count") == ROOT_SHAPE:
            raise QueryError("counting every node of the store is not possible; count a shape")
        self._refuse_in_transaction()
        return Tally(m.TallyQuery("count", self._model))

    def exists(self) -> Tally:
        """Asks whether there is any such node."""
        self._refuse_nested("exists")
        self._refuse_in_transaction()
        return Tally(m.TallyQuery("ask", self._model))

    def group_by(self, *names: str) -> GroupedSelect:
        """Groups by fields of this select, given by name. The others must be aggregates."""
        from .grouping import GroupedSelect

        self._refuse_nested("group_by")
        self._refuse_in_transaction()
        return GroupedSelect._of(self._model, names)

    def in_transaction(self, transaction: str) -> Self:
        self._refuse_nested("in_transaction")
        return super().in_transaction(transaction)

    def to_json(self) -> str:
        self._refuse_nested("to_json")
        return super().to_json()


class Tally(Transactional):
    """A count of nodes, or whether there are any."""

    __slots__ = ()
    _model: m.TallyQuery

    def from_graphs(self, *graphs: Node | str) -> Self:
        """Looks in these named graphs only."""
        return self._with(graphs=graph_iris(graphs))


def subject(node: Target) -> m.NodeRef | m.ContextRef:
    """The node a query is about. A context counts by name only while nothing is set for it."""
    if isinstance(node, Context):
        return m.NodeRef(node.node.id) if node.node else m.ContextRef(node.name)
    if isinstance(node, Node):
        return m.NodeRef(node.id)
    if isinstance(node, str):
        return m.NodeRef(expand(node))
    raise QueryError(f"a node is needed: Node(...), an IRI or context(...); got {node!r}")


def preloaded(relation: Relation, component: Preloadable) -> Select:
    if relation._filter is not None:
        raise QueryError(
            "a relation with a .where() cannot preload, the filter would be lost; "
            "read the fields with .where(...).select(...)"
        )
    query: Any = component
    if not isinstance(query, (Select, FieldSet)):
        query = query.query
    if isinstance(query, FieldSet):
        fields: tuple[m.Field, ...] = query._fields
    elif query._relation is None:
        fields = query._model.fields or ()
    else:
        raise QueryError("a component asks for a select of a shape, not of a relation")
    member = relation._path.member_shape
    return Select._of_relation(relation, (), {}, preloaded=True)._with(
        fields=tuple(m.field_at(field, member) for field in fields)
    )


def whole_number(count: int, name: str) -> int:
    if not isinstance(count, int) or isinstance(count, bool) or count < 0:
        raise QueryError(f"{name}() takes a whole number, zero or more, got {count!r}")
    return count


def _exclusion(scope: str, what: tuple[Any, ...]) -> m.Exclusion:
    if not what:
        raise QueryError("exclude() needs a shape, a condition or properties")
    if len(what) == 1:
        if isinstance(what[0], type):
            iri: str = what[0].__iri__  # type: ignore[attr-defined]
            return m.Exclusion(iri)
        if not _is_path(what[0]):
            return m.Exclusion(m.rooted_at(condition_model(what[0]), scope))
    paths = []
    for item in what:
        field = field_of(scope, item, None) if _is_path(item) else None
        if not isinstance(field, m.PathField) or field.filter or not field.path.steps:
            raise QueryError(f"several things to exclude must all be properties, got {item!r}")
        paths.append(field.path)
    return m.Exclusion(tuple(paths))


def _is_path(value: object) -> bool:
    if isinstance(value, (Relation, ListExpr)):
        return True
    return isinstance(value, (Expr, LiteralSet)) and isinstance(value._expression, m.PathValue)


@refuses_deep
def _sort_key(key: object, descending: bool) -> m.SortKey:
    if isinstance(key, (Relation, Expr, LiteralSet)):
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
        return m.SortKey(expression, descending)
    hint = f"; for a label use getattr(TheShape, {key!r})" if isinstance(key, str) else ""
    raise QueryError(f"order_by() takes properties and expressions, got {key!r}{hint}")
