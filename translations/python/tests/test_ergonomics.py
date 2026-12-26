"""What a developer meets while writing queries, beside the JSON."""

from __future__ import annotations

import json
from collections.abc import Callable
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from functools import partial
from typing import Any

import pytest

from fixtures import entity, node
from fixtures.people import Dog, Employee, Metric, Person, Pet
from linked import (
    UNSET,
    Expr,
    FieldSet,
    LinkedError,
    Node,
    QueryError,
    Shape,
    ValidationError,
    change,
    get_query_context,
    set_query_context,
    use_query_context,
)
from linked._json import dumps
from linked.expressions import (
    BoolExpr,
    Condition,
    DateExpr,
    NodeExpr,
    NumExpr,
    Predicate,
    StrExpr,
    TermExpr,
)
from stores import Stub

p, metric = node(Person), node(Metric)


def wire(query: Any) -> Any:
    return json.loads(query.to_json())


# --- conditions


def selected(condition: Predicate) -> str:
    return Person.select().where(lambda _: condition).to_json()


def test_and_or_not_in_python_are_refused_with_the_operators_to_use() -> None:
    # Type checkers see that these cannot work; here they must fail when run.
    first: Any = p.name.equals("Moa")
    second: Any = p.hobby.equals("Go")
    for write in (lambda: first and second, lambda: first or second, lambda: not first):
        with pytest.raises(QueryError, match=r"& \| ~"):
            write()


def test_a_chained_comparison_is_refused() -> None:
    with pytest.raises(QueryError, match=r"p\.age\.gt\(1\)\.and_"):
        1 < metric.count < 5  # noqa: B015


def test_a_condition_on_members_works_on_either_side() -> None:
    members, name = p.friends.some(lambda f: f.hobby.equals("Go")), (p.name.equals("Moa"))
    for one, other in ((members & name, name & members), (members | name, name | members)):
        assert selected(one) == selected(other)
    both = wire(
        Person.select().where(lambda p: name.and_(p.hobby.equals("Go")).and_(members.not_()))
    )["where"]
    assert both == {"and": [{"friends.none": {"hobby": "Go"}}, {"name": "Moa", "hobby": "Go"}]}


def test_quantifiers_have_no_truth_value() -> None:
    with pytest.raises(QueryError):
        bool(p.friends.some(lambda f: f.name.equals("Moa")))


def test_none_is_explicit() -> None:
    with pytest.raises(QueryError, match=r"\.is_not_defined\(\)"):
        p.name.equals(None)  # type: ignore[arg-type]
    with pytest.raises(QueryError, match=r"\.is_not_defined\(\)"):
        p.best_friend.equals(None)  # type: ignore[arg-type]


def test_a_forgotten_id_is_explained() -> None:
    with pytest.raises(QueryError, match=r"lambda p: p\.equals"):
        Person == entity.p1  # noqa: B015


def test_the_node_itself_is_its_id() -> None:
    assert Person.select(lambda p: p).to_json() == Person.select(lambda p: p.id).to_json()
    assert wire(Person.select(lambda p: [p.name, p]))["fields"] == ["name", ""]


def test_shape_classes_still_compare_as_classes() -> None:
    assert Person == Person
    assert Person != Employee
    assert {Person: 1}[Person] == 1


def test_expressions_work_in_sets_and_dicts() -> None:
    name = p.name
    assert {name: "x"}[name] == "x"
    assert len({name, p.hobby}) == 2


def test_reversed_comparison() -> None:
    assert wire(Metric.select().where(lambda p: 5 < p.count))["where"] == {"count": {">": 5}}  # noqa: SIM300


def test_no_comparison_is_turned_around() -> None:
    # Python asks the right side first when its class extends that of the left side.
    size = ["count", {"@path": "scores"}]
    for condition, operator in (
        (((metric.count + 1).gt(metric.scores.size())), ">"),
        (((metric.count + 1).lte(metric.scores.size())), "<="),
        (((metric.count**2).gte(metric.scores.size())), ">="),
    ):
        text = Metric.select().where(lambda p: condition).to_json()
        assert text.index('"count"') < text.index(json.dumps(size, separators=(",", ":")))
        assert f'"{operator}"' in text


def test_expression_classes_do_not_extend_each_other() -> None:
    kinds = [StrExpr, NumExpr, DateExpr, Condition, BoolExpr, TermExpr, NodeExpr]
    for kind in kinds:
        assert not any(issubclass(kind, other) for other in kinds if other is not kind)


def test_membership_with_in_is_refused() -> None:
    with pytest.raises(QueryError, match=r"\.contains\(\)"):
        "o" in p.name  # noqa: B015


def test_an_expression_cannot_be_looped_over() -> None:
    with pytest.raises(TypeError):
        list(p.name)  # type: ignore[call-overload]


# --- nested scopes


def test_operators_are_the_methods() -> None:
    by_method = p.friends.some(lambda f: f.name.equals("Moa"))
    by_operator = p.friends.some(lambda f: f.name == "Moa")
    assert selected(by_method) == selected(by_operator)


def test_a_condition_on_another_shape_is_refused() -> None:
    with pytest.raises(QueryError, match="Person has no property count"):
        p.friends.some(lambda f: f.count.gt(1))  # type: ignore[attr-defined]


def test_two_filters_on_one_relation_are_refused() -> None:
    friends = p.friends.where(lambda f: f.name.equals("Moa"))
    with pytest.raises(QueryError, match=r"one \.where\(\)"):
        friends.where(lambda m: m.hobby.equals("Go"))


def test_methods_of_relations_on_a_shape_say_what_to_write() -> None:
    with pytest.raises(QueryError, match=r"\.select\(\.\.\.\)\.where\(\.\.\.\)"):
        Person.where(lambda p: p.name.equals("Moa"))
    with pytest.raises(QueryError, match=r"\.select\(\)\.count\(\)"):
        Person.size()


def test_a_cast_is_to_a_sub_shape() -> None:
    assert wire(Person.select(lambda p: p.pets.as_(Dog).guard_dog_level))["fields"] == [
        "pets.as(Dog).guardDogLevel"
    ]


# --- queries do not change


def test_queries_are_immutable() -> None:
    base = Person.select(lambda p: p.name)
    before = base.to_json()
    base.where(lambda m: m.name.equals("Moa")).order_by(lambda m: m.name).limit(1).offset(2).for_(
        entity.p1
    )
    base.minus(Employee).from_("urn:graph:a").in_transaction("t")
    assert base.to_json() == before


def test_field_sets_are_immutable() -> None:
    base = FieldSet.for_(Person, lambda p: p.name)
    base.add(lambda p: p.hobby)
    base.remove(["name"])
    assert base.paths() == ("name",)


def test_a_field_set_never_loses_a_field_silently() -> None:
    def of(fields: Callable[[type[Person]], Any]) -> FieldSet:
        return FieldSet.for_(Person, fields)

    names = of(lambda p: [p.name, p.name.ucase()])
    assert names.add(lambda p: [p.name, p.name.ucase()]).to_json() == names.to_json()
    more = wire(names.add(lambda p: [p.name.strlen(), p.friends.size()]))
    assert len(more["fields"]) == 4

    # What is nested meets at every depth, each path at its own node.
    first = of(lambda p: p.friends.select(lambda f: [f.name, f.friends.select(lambda d: d.name)]))
    second = of(
        lambda p: p.friends.select(
            lambda f: [
                f.name.ucase(),
                f.friends.select(lambda d: [d.name, d.name + f.name + p.name]),
            ]
        )
    )
    both = second.add(first)
    computed = {
        "value": [
            "CONCAT",
            ["CONCAT", {"@path": "name"}, {"@path": "^.name"}],
            {"@path": "^.^.name"},
        ]
    }
    assert wire(first.add(second))["fields"] == [
        {
            "friends": [
                "name",
                {"friends": ["name", computed]},
                {"value": ["UCASE", {"@path": "name"}]},
            ]
        }
    ]
    assert wire(both)["fields"][0]["friends"][1:] == [{"friends": ["name", computed]}, "name"]
    assert Person.select(first.add(second)).to_json()

    # A path of a node around is not the one of the member with the same label.
    own = of(lambda p: p.friends.select(lambda f: f.name.ucase()))
    around = of(lambda p: p.friends.select(lambda f: p.name.ucase()))
    assert len(wire(own.add(around))["fields"][0]["friends"]) == 2

    some = of(lambda p: p.friends.select(lambda f: f.name).limit(2))
    for other in (first, of(lambda p: p.friends)):
        with pytest.raises(QueryError, match="with a limit, an offset or an order"):
            FieldSet.merge([some, other])
    with pytest.raises(QueryError, match="plain paths only"):
        FieldSet.for_(Person, [{"bestFriend": of(lambda p: p.friends.size())}])


def test_ids_are_written_as_given() -> None:
    node = Node("ex:p1")
    query = Person.create(id="ex:p1", best_friend=node, friends=[Person(id="ex:p2", name="Moa")])
    assert wire(query)["data"] == {
        "__id": "ex:p1",
        "bestFriend": {"@id": "ex:p1"},
        "friends": {"@list": [{"__id": "ex:p2", "name": "Moa"}]},
    }
    assert wire(Person.select().for_(node))["subject"] == "ex:p1"
    assert wire(Person.select().where(lambda p: p.best_friend.equals(node)))["where"] == {
        "bestFriend": {"@id": "ex:p1"}
    }


def test_later_changes_of_given_values_do_no_harm() -> None:
    friends = [entity.p2]
    update = Person.update(friends=friends).for_(entity.p1)
    before = update.to_json()
    friends.append(entity.p3)
    assert update.to_json() == before


# --- paging


@pytest.mark.parametrize("value", [-1, 1.5, True, "3"])
def test_paging_takes_whole_numbers(value: Any) -> None:
    with pytest.raises(QueryError, match="limit"):
        Person.select().limit(value)
    with pytest.raises(QueryError, match="offset"):
        Person.select().offset(value)


# --- values


def test_numbers_a_double_cannot_hold_are_refused_not_rounded() -> None:
    assert wire(Metric.select().where(lambda p: p.views.equals(2**53)))["where"] == {"views": 2**53}
    for value in (2**53 + 1, Decimal("0.12345678901234567890")):
        with pytest.raises(QueryError, match=r"more digits than .* carry .*round it first"):
            Metric.select().where(lambda p: p.views.equals(value))
    with pytest.raises(LinkedError, match="more digits"):
        Metric.create(views=2**53 + 1).to_json()
    third = Decimal(1) / 3
    with pytest.raises(LinkedError, match=r"more digits.*such as round\(value, 2\)"):
        Metric.create(score=third).to_json()
    assert '"score":0.33' in Metric.create(score=round(third, 2)).to_json()


def test_decimals_and_floats() -> None:
    query = Metric.select().where(lambda p: p.score.gt(Decimal("0.10")))
    assert query.to_json().endswith('"where":{"score":{">":0.1}}}')
    with pytest.raises(LinkedError):
        Metric.select().where(lambda p: p.score.gt(float("nan"))).to_json()


def test_dates() -> None:
    def written(value: date) -> Any:
        return wire(Person.select().where(lambda p: p.birth_date.equals(value)))["where"][
            "birthDate"
        ]

    assert written(date(2020, 1, 1)) == {"@date": "2020-01-01T00:00:00.000Z"}
    zone = timezone(timedelta(hours=2))
    assert written(datetime(2020, 1, 1, 2, tzinfo=zone)) == {"@date": "2020-01-01T00:00:00.000Z"}
    with pytest.raises(LinkedError, match="time zone"):
        written(datetime(2020, 1, 1))


# --- data


def test_none_and_unset_clear_and_leaving_out_does_nothing() -> None:
    for nothing in (None, UNSET):
        assert wire(Person.update(hobby=nothing).for_(entity.p1))["data"] == {
            "hobby": {"@unset": True}
        }
    assert wire(Person.update(name="Moa").for_(entity.p1))["data"] == {"name": "Moa"}


def test_an_instance_is_a_description_of_a_node() -> None:
    moa = Person(name="Moa")
    moa.hobby = "Go"
    assert (moa.name, moa.hobby, moa.id) == ("Moa", "Go", None)
    data = wire(Person.create(friends=[moa]))["data"]
    assert data == {"friends": {"@list": [{"name": "Moa", "hobby": "Go"}]}}


def test_every_problem_is_reported_at_once() -> None:
    with pytest.raises(ValidationError) as caught:
        Metric.create(
            count="many",  # type: ignore[arg-type]
            rating="high",  # type: ignore[arg-type]
        ).to_json()
    assert "Metric.count is a whole number" in str(caught.value)
    assert "Metric.rating is a number" in str(caught.value)


def test_a_boolean_is_not_a_number() -> None:
    with pytest.raises(ValidationError):
        Metric.create(count=True).to_json()


def test_relations_take_nodes_not_strings() -> None:
    with pytest.raises(ValidationError, match=r"Person\.best_friend"):
        Person.create(best_friend="https://example.org/p1").to_json()  # type: ignore[arg-type]


def test_a_nested_node_of_another_shape_is_refused() -> None:
    with pytest.raises(ValidationError, match="takes Pet, got Metric"):
        Person.create(first_pet=Metric(count=1)).to_json()  # type: ignore[arg-type]
    assert "firstPet" in Person.create(first_pet=Pet()).to_json()


def test_a_set_change_without_changes() -> None:
    with pytest.raises(LinkedError):
        Person.update(friends=change()).for_(entity.p1).to_json()


# --- running


class Recorder(Stub):
    def __init__(self) -> None:
        self.sent: list[str] = []

    def answer(self, wire: str) -> Any:
        self.sent.append(wire)
        return [[], True, {"id": "ex:moa", "name": "Moa"}, {"deleted": [], "count": 0}][
            len(self.sent) - 1
        ]


def test_a_dataset_gets_the_wire_json() -> None:
    store = Recorder()
    queries = [
        Person.select(lambda p: p.name),
        Person.exists(entity.p1),
        Person.create(name="Moa"),
        Shape.delete(entity.p1),
    ]
    results: list[Any] = [query.exec(store) for query in queries]
    rows, exists, moa, gone = results
    assert (rows, exists, moa.id, moa.name, gone.count) == ([], True, "ex:moa", "Moa", 0)
    assert store.sent == [query.to_json() for query in queries]


def test_a_context_is_resolved_when_the_query_becomes_json() -> None:
    query = Person.select(lambda p: p.name).for_(get_query_context("reader"))
    assert wire(query)["subject"] == {"@ctx": "reader"}
    try:
        set_query_context("reader", Node("https://example.org/me"))
        assert '"where":{"bestFriend":{"@ctx":"reader"}}' in (
            Person.select()
            .where(lambda p: p.best_friend.equals(get_query_context("reader")))
            .to_json()
        )
    finally:
        set_query_context("reader", None)


def test_representations_are_readable() -> None:
    assert repr(p.best_friend.name) == "<StrExpr bestFriend.name>"
    assert repr(Person(name="Moa")) == "Person(name='Moa')"
    assert repr(Expr.count()) == "<NumExpr ...>"


def test_conditions_add_up() -> None:
    moa, go = (p.name.equals("Moa")), (p.hobby.equals("Go"))
    members = p.friends.some(lambda f: f.name.equals("Jinx"))
    starts: tuple[Any, ...] = (
        Person.select(lambda p: p.name).where,
        Person.update(hobby="x").where,
        Person.delete_where,
    )
    for start in starts:

        def where(condition: Predicate, start: Any = start) -> Any:
            return start(lambda _: condition)

        assert where(moa).where(lambda _: go).to_json() == where(moa & go).to_json()
        assert (
            where(moa).where(lambda _: go).where(lambda _: moa).to_json()
            == where((moa & go) & moa).to_json()
        )
        # A condition on members comes first in the JSON, also when it is added.
        assert where(moa).where(lambda _: members).to_json() == where(members & moa).to_json()
        assert where(moa | go).where(lambda _: go).to_json() == where((moa | go) & go).to_json()


def test_an_empty_list_is_nobody() -> None:
    nobody = Person.select(lambda p: p.name).for_all([])
    store = Stub()  # it fails when anything is sent
    assert nobody.exec(store) == []
    assert nobody.one().exec(store) is None
    assert nobody.count().exec(store) == 0
    assert nobody.exists().exec(store) is False
    named = Person.select(lambda p: {"hobby": p.hobby}).for_all([])
    assert named.group_by("hobby").exec(store) == []
    assert '"subjects"' not in nobody.for_all().to_json()


def test_a_write_to_every_node_takes_no_list() -> None:
    for write in (Person.update(hobby="x").for_all, Person.delete_all):
        for nodes in ([], [entity.p1]):
            with pytest.raises(TypeError):
                write(nodes)  # type: ignore[call-arg]


def test_a_write_has_a_target_or_a_condition() -> None:
    moa, update = (p.name.equals("Moa")), Person.update(hobby="x")
    for query in (update.for_(entity.p1), Person.delete(entity.p1)):
        with pytest.raises(QueryError, match=r"p\.equals\(node\)\.and_"):
            query.where(lambda _: moa)
    for method in (
        update.where(lambda _: moa).for_all,
        lambda: update.where(lambda _: moa).for_(entity.p1),
    ):
        with pytest.raises(QueryError, match="would drop the condition"):
            method()
    one, upsert = update.for_(entity.p1), Person.upsert(hobby="x").for_(entity.p1)
    again: tuple[Any, ...] = (
        one.for_all,
        partial(one.for_, entity.p2),
        partial(upsert.for_, entity.p2),
    )
    for repeat in (*again, partial(update.for_all().for_, entity.p1), update.for_all().for_all):
        with pytest.raises(QueryError, match="would replace the nodes"):
            repeat()


def test_a_group_can_be_tested_by_the_value_of_a_key() -> None:
    groups = Person.select(lambda p: {"friend": p.friends, "kind": p.types(), "n": Expr.count()})
    grouped = groups.group_by("friend", "kind")
    friend = {"friends": {"@id": entity.p1.id}}
    assert wire(grouped.having("friend", lambda f: f.equals(entity.p1)))["having"] == friend
    assert wire(grouped.having("friend", lambda f: ~(f == entity.p1)))["having"] == {"not": friend}
    assert wire(grouped.having("kind", lambda kind: kind.equals(entity.p1)))["having"] == {
        "$type": {"@id": entity.p1.id}
    }
    with pytest.raises(QueryError, match="function"):
        grouped.having("friend", p.friends.equals(entity.p1))  # type: ignore[arg-type]
    with pytest.raises(QueryError, match="'m' is not a field"):
        grouped.having("m", lambda m: m.gt(1))


def test_a_context_is_read_when_core_reads_it() -> None:
    user = get_query_context("user")
    with use_query_context(user=entity.p1):
        one = Person.select().for_(user)
        update = Person.update(friends=change(remove=[user])).for_(user)
    assert user.node is None
    with pytest.raises(QueryError, match="nothing is set"):
        update.to_json()
    with use_query_context(user=entity.p2):
        assert wire(one)["subject"] == entity.p1.id
        assert wire(update)["targetId"] == entity.p1.id
        assert wire(update)["data"] == {"friends": {"@remove": [entity.p2.id]}}


def test_what_has_no_truth_value_says_so() -> None:
    for value in (Person.select(), p.friends, (p.name.equals("x")), get_query_context("user")):
        with pytest.raises(QueryError, match="no truth value"):
            bool(value)
    queries: tuple[Any, ...] = (Person.select(), p.friends, p.name, p.nick_names)
    for query in queries:
        with pytest.raises(TypeError):
            iter(query)


def test_a_built_query_does_not_change_with_its_input() -> None:
    names, nodes = ["a"], [entity.p1]
    queries = [
        Person.create(nick_names=names),
        Person.update(friends=change(add=nodes)).for_(entity.p1),
        Person.select().where(lambda p: p.best_friend.one_of(nodes)),
        Person.select().for_all(nodes),
    ]
    before = [query.to_json() for query in queries]
    names.append("b")
    nodes.append(entity.p2)
    assert [query.to_json() for query in queries] == before
    friend = Person(nick_names=(name for name in "ab"))
    assert '"a","b"' in Person.create(best_friend=friend).to_json()
    assert '"a","b"' in Person.create(best_friend=friend).to_json()


def test_mappings_and_bytes_are_no_values() -> None:
    values: tuple[Any, ...] = ({"name": "Jinx"}, b"Jinx")
    for value in values:
        with pytest.raises(QueryError, match="cannot be"):
            Person.create(nick_names=value).to_json()


def test_names_that_are_numbers_come_first_as_in_javascript() -> None:
    query = Person.select(lambda p: {"b": p.name, "10": p.name, "2": p.hobby, "01": p.id})
    names = [next(iter(field.values()))["customKey"] for field in wire(query)["fields"][:3]]
    assert names == ["2", "10", "b"]
    assert (
        dumps({"b": 1, "10": 2, "2": 3, "4294967295": 4}) == '{"2":3,"10":2,"b":1,"4294967295":4}'
    )
