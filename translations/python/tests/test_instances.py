"""Instances of shapes: as nodes in a query, checked as data, and as results of a write."""

from __future__ import annotations

from collections.abc import Callable
from datetime import datetime
from decimal import Decimal
from typing import Any

import pytest

from fixtures import entity
from fixtures.people import Dog, Metric, Person, Pet
from linked import (
    Changed,
    Many,
    Node,
    One,
    Ordered,
    QueryError,
    Shape,
    UnknownPropertyError,
    ValidationError,
    change,
    create_name_space,
    get_query_context,
    literal_property,
    object_property,
    use_query_context,
)
from stores import Stub

ns = create_name_space("https://example.org/instances/")


class Answering(Stub):
    def __init__(self, given: Any) -> None:
        self.given = given

    def answer(self, wire: str) -> Any:
        return self.given


class Book(Shape, package="instances", target_class=ns("Book")):
    title: One[str] = literal_property(path=ns("title"))
    tags: Many[str] = literal_property(path=ns("tag"))
    chapters: Ordered[str] = literal_property(path=ns("chapter"))
    code: One[str] = literal_property(path=ns("code"), min_length=3, pattern="^[A-Z]+$")
    pages: One[int] = literal_property(path=ns("pages"), max_inclusive=10)


moa = Person.create(name="Moa").exec(Answering({"id": "ex:moa", "name": "Moa"}))
node = Node("ex:moa")


@pytest.mark.parametrize(
    "query",
    [
        lambda n: Person.select(lambda p: p.name).for_(n),
        lambda n: Person.select(lambda p: p.name).for_all([n]),
        lambda n: Person.exists(n),
        lambda n: Shape.exists(n),
        lambda n: Person.delete(n),
        lambda n: Person.delete([n, entity.p2]),
        lambda n: Shape.delete(n),
        lambda n: Person.create(name="Moa").with_id(n),
        lambda n: Person.update(name="Moa").for_(n),
        lambda n: Person.update(best_friend=n, friends=change(add=[n], remove=[n])).for_(n),
        lambda n: Person.select().where(lambda p: p.friends.equals(n)),
        lambda n: Person.select().where(lambda p: p.best_friend == n),
        lambda n: Person.select().where(lambda p: p.best_friend.not_equals(n)),
        lambda n: Person.select().where(lambda p: p.best_friend.one_of([n])),
        lambda n: Person.select().where(lambda p: p.id.equals(n)),
    ],
)
def test_an_instance_goes_where_its_node_goes(query: Callable[[Any], Any]) -> None:
    assert query(moa).to_json() == query(node).to_json()


def test_an_instance_in_a_context() -> None:
    with use_query_context(user=moa):
        assert get_query_context("user").node == node


def test_errors_show_no_values_of_an_instance() -> None:
    secret = Person(name="s3cret")
    named = Person(id="ex:moa", name="s3cret")
    for wrong, message in (
        (lambda: Person.select().for_(secret), "this Person has no id"),
        (lambda: Person.delete(secret), "this Person has no id"),
        (lambda: Person.select().where(lambda p: p.best_friend.equals(secret)), "has no id"),
        (lambda: Person.create(name=named), r"Person\.name"),  # type: ignore[arg-type]
        (lambda: Person.create(name=[named, None]), "takes at most 1"),  # type: ignore[arg-type]
        (lambda: Person.create(friends=[named, [named]]), r"Person\(id='ex:moa'\)"),  # type: ignore[list-item]
        (lambda: Person.select(lambda p: named), r"Person\(id='ex:moa'\)"),  # type: ignore[arg-type, return-value]
    ):
        with pytest.raises((QueryError, ValidationError), match=message) as raised:
            wrong().to_json()
        assert "s3cret" not in str(raised.value)


@pytest.mark.parametrize(
    "book",
    [
        lambda: Book(title=3),  # type: ignore[arg-type]
        lambda: Book(title=datetime(2024, 1, 1)),  # type: ignore[arg-type]
        lambda: Book(tags=["a", 3]),  # type: ignore[list-item]
        lambda: Book(chapters=["a", 3]),  # type: ignore[list-item]
    ],
)
def test_the_declared_type_of_a_value(book: Callable[[], Book]) -> None:
    with pytest.raises(ValidationError, match=r"is text, got (3|datetime)"):
        Book.create(**book()._values).to_json()


def test_every_problem_is_told() -> None:
    with pytest.raises(ValidationError) as raised:
        Book.create(title=3, code="ab", pages=11, tags=[None]).to_json()  # type: ignore[arg-type]
    assert raised.value.problems == (
        "Book.title is text, got 3",
        "Book.code must have at least 3 character(s), got 2",
        "Book.code must match /^[A-Z]+$/, got 'ab'",
        "Book.pages must be at most 10, got 11",
        "Book.tags cannot have None among its values",
    )
    with pytest.raises(ValidationError, match=r"at most 10, got 11\.5"):
        Book.create(pages=Decimal("11.5")).to_json()  # type: ignore[arg-type]


def test_an_update_of_many_nodes_gives_no_node() -> None:
    answer = Answering({"id": ""})
    assert Person.update(name="Moa").for_all().exec(answer) is None
    assert Person.update(name="Moa").where(lambda p: p.hobby.equals("Go")).exec(answer) is None


def test_a_relation_after_a_change_is_not_known() -> None:
    query = Person.update(name="Moa", friends=change(add=[moa])).for_(entity.p1)
    friends = {"added": [{"id": moa.id}], "removed": []}
    found = query.exec(Answering({"id": str(entity.p1), "name": "Moa", "friends": friends}))
    assert found is not None
    assert found.name == "Moa"
    with pytest.raises(UnknownPropertyError, match="what friends holds now is not known"):
        _ = found.friends
    changed = found["friends"]
    assert isinstance(changed, Changed)
    assert ([friend.id for friend in changed.added], changed.removed) == ([moa.id], ())
    cleared = Person.update(friends=None).for_(entity.p1)
    empty = cleared.exec(Answering({"id": str(entity.p1), "friends": None}))
    assert empty is not None
    assert empty.friends == []


class Kennel(Shape, package="instances", target_class=ns("Kennel")):
    guard: One[Dog] = object_property(path=ns("guard"))
    pets: Many[Pet] = object_property(path=ns("pet"))


def test_a_node_that_was_read_as_another_shape() -> None:
    rex = Dog.create(guard_dog_level=1).exec(Answering({"id": "ex:rex", "guardDogLevel": 1}))
    wrong: tuple[Any, ...] = (rex, [rex], change(add=[rex]))
    for value in wrong:
        with pytest.raises(ValidationError, match=r"takes Person, got Dog; .* Node\('ex:rex'\)"):
            Person.update(friends=value).for_(entity.p1).to_json()
    # What was read as a pet may be a dog, and a dog is a pet.
    pet = Pet.create(best_friend=rex).exec(Answering({"id": "ex:rex", "bestFriend": {"id": "x"}}))
    for dog in (rex, pet, Node("ex:rex")):
        assert '"guard":{"@id":"ex:rex"}' in Kennel.create(guard=dog).to_json()  # type: ignore[arg-type]
        assert '"pets":{"@list":[{"@id":"ex:rex"}]}' in Kennel.create(pets=[dog]).to_json()


def test_repr_has_the_names_of_the_code() -> None:
    assert repr(Person(is_real_person=True)) == "Person(is_real_person=True)"
    assert repr(Metric(id="ex:m", count=1)) == "Metric(id='ex:m', count=1)"
