"""Grouped selects: one row per group instead of one per node."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import replace
from typing import Self

from . import _model as m
from .errors import QueryError, refuses_deep
from .expressions import Condition, TermExpr, condition_model
from .nodes import Node, graph_iris
from .query import Transactional
from .select import whole_number


class Group:
    """The fields of one group by name, for `having()`. A key is one of the values of its path."""

    def __init__(self, fields: Mapping[str, m.Expression]) -> None:
        self._fields = fields

    def __getattr__(self, name: str) -> TermExpr:
        if name not in self._fields:
            raise QueryError(f"having(): {name!r} is not a field of this select")
        return TermExpr(self._fields[name])

    __getitem__ = __getattr__


class GroupedSelect(Transactional):
    """A select grouped by some of its fields:

    `Person.select(hobby=Person.hobby, n=fn.count()).group_by("hobby").having(fn.count() > 1)`
    """

    __slots__ = ()
    _model: m.SelectQuery

    @classmethod
    def _of(cls, query: m.SelectQuery, keys: tuple[str, ...]) -> GroupedSelect:
        _check_groupable(query, keys)
        return cls(replace(query, grouping=m.Grouping(keys)))

    def _grouped(self, **changes: object) -> Self:
        assert self._model.grouping is not None
        return self._with(grouping=replace(self._model.grouping, **changes))  # type: ignore[arg-type]

    @refuses_deep
    def having(self, condition: Condition | Callable[[Group], Condition]) -> Self:
        """Only groups that meet the condition, which uses the fields as they were selected, or by
        name: `.having(lambda group: group.n > 1)`.

        Conditions add up.
        """
        query, grouping = self._model, self._model.grouping
        assert query.shape is not None
        assert grouping is not None
        fields = {field.name or "": _value_of(field) for field in query.fields or ()}
        if not isinstance(condition, Condition) and callable(condition):
            condition = condition(Group(fields))
        model = m.rooted_at(condition_model(condition), query.shape)
        if isinstance(model, m.Quantifier):
            raise QueryError(
                "having() tests the fields of a group, not the members of a relation; "
                "for one value of a key write .having(lambda group: group.key == ...)"
            )
        _check_uses_fields(model, list(fields.values()))
        if grouping.having is not None:
            model = m.Logic("and", grouping.having, model)
        return self._grouped(having=model)

    def order_by(self, *names: str, descending: bool = False) -> Self:
        """Sorts the groups by fields, given by name, all in the same direction."""
        known = {field.name for field in self._model.fields or ()}
        for name in names:
            if name not in known:
                raise QueryError(f"order_by(): {name!r} is not a field of this select")
        return self._grouped(order=tuple((name, descending) for name in names))

    def limit(self, count: int) -> Self:
        return self._with(limit=whole_number(count, "limit"))

    def offset(self, count: int) -> Self:
        return self._with(offset=whole_number(count, "offset"))

    def from_graphs(self, *graphs: Node | str) -> Self:
        """Reads from these named graphs only."""
        return self._with(graphs=graph_iris(graphs))


def _value_of(field: m.Field) -> m.Expression:
    """A field as an expression, the way a condition writes it."""
    if isinstance(field, m.ComputedField):
        return field.value
    path = m.PathValue(field.path)
    return m.Call("count", (path,)) if field.count else path


def _check_uses_fields(condition: m.Expression, fields: list[m.Expression]) -> None:
    if condition in fields:
        return
    reads = isinstance(condition, m.PathValue) or (
        isinstance(condition, m.Call) and condition.name in m.AGGREGATES
    )
    if reads:
        raise QueryError("having() uses something that is not a field of this select; select it")
    for part in m.parts_of(condition):
        _check_uses_fields(part, fields)


@refuses_deep
def _check_groupable(query: m.SelectQuery, keys: tuple[str, ...]) -> None:
    def refuse(problem: str) -> QueryError:
        return QueryError(f"group_by(): {problem}")

    if query.one or query.subject:
        raise refuse("it groups many nodes, so it cannot follow for_id() or one()")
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
        raise refuse("every field needs a name: select(hobby=Person.hobby, n=fn.count())")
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
