"""Grouped selects: one row per group instead of one per node."""

from __future__ import annotations

from collections.abc import Callable, Iterable
from dataclasses import replace
from typing import Any, Self

from . import _model as m
from ._answers import read_rows
from ._values import listed
from .errors import QueryError, refuses_deep
from .expressions import Predicate, TermExpr, condition_model, condition_on
from .nodes import Node, graph_iris
from .query import Transactional
from .results import Row
from .select import Direction, descending, whole_number


class GroupedSelect(Transactional[list[Row]]):
    """A select grouped by some of its fields:

    `Person.select(lambda p: {"hobby": p.hobby, "n": Expr.count()}).group_by("hobby")`. The result
    has a `Row` per group, without an `id`.
    """

    __slots__ = ()
    _model: m.SelectQuery

    def _read(self, answer: Any) -> list[Row]:
        return read_rows(self._model, answer, named=True)

    @classmethod
    def _of(cls, query: m.SelectQuery, keys: tuple[str, ...]) -> GroupedSelect:
        _check_groupable(query, keys)
        return cls(replace(query, grouping=m.Grouping(keys)))

    def _grouped(self, **changes: object) -> Self:
        assert self._model.grouping is not None
        return self._with(grouping=replace(self._model.grouping, **changes))  # type: ignore[arg-type]

    @refuses_deep
    def having(self, field: str, condition: Callable[[TermExpr], Predicate]) -> Self:
        """Only groups whose field meets a condition: `.having("n", lambda n: n.gt(1))`.

        The field is a key or an aggregate, given by name; a key is one of the values of its path.
        Conditions add up.
        """
        grouping = self._model.grouping
        assert grouping is not None
        model = condition_model(condition_on(TermExpr(self._field(field)), condition))
        assert not isinstance(model, m.Quantifier)
        if grouping.having is not None:
            model = m.Logic("and", grouping.having, model)
        return self._grouped(having=model)

    def _field(self, name: str) -> m.Expression:
        for field in self._model.fields or ():
            if field.name == name:
                return _value_of(field)
        raise QueryError(f"having(): {name!r} is not a field of this select")

    def order_by(self, names: str | Iterable[str], direction: Direction = "ASC") -> Self:
        """Sorts the groups by a field or by several, given by name, all in the same direction."""
        names = (names,) if isinstance(names, str) else listed(names)
        known = {field.name for field in self._model.fields or ()}
        for name in names:
            if name not in known:
                raise QueryError(f"order_by(): {name!r} is not a field of this select")
        down = descending(direction)
        return self._grouped(order=tuple((name, down) for name in names))

    def limit(self, count: int) -> Self:
        return self._with(limit=whole_number(count, "limit"))

    def offset(self, count: int) -> Self:
        return self._with(offset=whole_number(count, "offset"))

    def from_(self, graphs: Node | str | Iterable[Node | str]) -> Self:
        """Reads from this named graph only, or from these."""
        return self._with(graphs=graph_iris(graphs))


def _value_of(field: m.Field) -> m.Expression:
    """A field as an expression, the way a condition writes it."""
    if isinstance(field, m.ComputedField):
        return field.value
    path = m.PathValue(field.path)
    return m.Call("count", (path,)) if field.count else path


@refuses_deep
def _check_groupable(query: m.SelectQuery, keys: tuple[str, ...]) -> None:
    def refuse(problem: str) -> QueryError:
        return QueryError(f"group_by(): {problem}")

    if query.one or query.subject:
        raise refuse("it groups many nodes, so it cannot follow for_() or one()")
    if query.order:
        raise refuse("sort the groups instead of the nodes: put order_by() after group_by()")
    if query.preloads:
        raise refuse("a group cannot preload; it has only keys and aggregates")
    if query.where is not None and any(
        any(m.aggregates_in(part)) for part in m.expressions_of(query.where)
    ):
        raise refuse("where() filters nodes and cannot use an aggregate; use having()")
    fields = query.fields or ()
    if not fields or any(field.name is None for field in fields):
        raise refuse(
            'every field needs a name: select(lambda p: {"hobby": p.hobby, "n": Expr.count()})'
        )
    if not keys:
        raise refuse("name at least one field")
    unknown = set(keys) - {field.name for field in fields}
    if unknown:
        raise refuse(f"{min(map(str, unknown))!r} is not a field of this select")
    for field in fields:
        problem = _problem_as_key(field) if field.name in keys else _problem_as_value(field)
        if problem:
            raise refuse(f"the field {field.name!r} {problem}")


def _problem_as_key(field: m.Field) -> str | None:
    if isinstance(field, m.ComputedField):
        if any(m.aggregates_in(field.value)):
            return "is an aggregate and cannot be a key"
        return "is computed; keys are properties"
    if field.count:
        return "is an aggregate and cannot be a key"
    if field.path.last is not None and field.path.last.is_list:
        return "is a list and cannot be a key"
    return _problem_as_path(field)


def _problem_as_path(field: m.PathField) -> str | None:
    if field.select is not None:
        return "is a nested select; a group has only keys and aggregates"
    if field.filter is not None:
        return "has a filter; filter the nodes with where() before group_by()"
    return None


def _problem_as_value(field: m.Field) -> str | None:
    if isinstance(field, m.PathField):
        neither = None if field.count else "is neither a key nor an aggregate"
        return _problem_as_path(field) or neither
    if not any(m.aggregates_in(field.value)):
        return "is neither a key nor an aggregate"
    if m.reads_outside_aggregates(field.value):
        return "mixes an aggregate with the value of a single node; aggregate everything it reads"
    return None
