"""Running queries, and the nodes that come back."""

from __future__ import annotations

import json
import threading
from collections.abc import Iterator
from typing import Any

import pytest

from fixtures import entity
from fixtures.people import Dog, Employee, Metric, Person
from linked import (
    DatasetError,
    LinkedStorage,
    QueryError,
    UnknownPropertyError,
    get_query_context,
)
from stores import Stub, routing


class Answering(Stub):
    def __init__(self, answer: Any = None) -> None:
        self.given = answer
        self.sent: list[str] = []

    def answer(self, wire: str) -> Any:
        self.sent.append(wire)
        return self.given


@pytest.fixture(autouse=True)
def nothing_is_set() -> Iterator[None]:
    with routing():
        yield


def read(query: Any, answer: Any) -> Any:
    return query.exec(Answering(answer))


def test_a_node_that_was_read() -> None:
    query = Person.select(lambda p: [p.name, p.best_friend.name, p.friends.size()])
    friend = {"id": "ex:jinx", "name": "Jinx"}
    (moa,) = read(query, [{"id": "ex:moa", "name": "Moa", "bestFriend": friend, "friends": 2}])
    assert isinstance(moa, Person)
    assert isinstance(moa.best_friend, Person)
    assert moa.best_friend.name == "Jinx"
    assert moa["friends"] == 2
    assert repr(moa.best_friend) == "Person(id='ex:jinx', name='Jinx')"
    # `None` is no value; what was not asked for is something else.
    with pytest.raises(UnknownPropertyError, match=r"hobby was not read .*p\.hobby"):
        _ = moa.hobby
    with pytest.raises(UnknownPropertyError, match="friends was not read"):
        _ = moa.friends
    with pytest.raises(KeyError):
        moa["hobby"]


def test_a_cast_gives_the_other_shape() -> None:
    query = Person.select(lambda p: p.pets.as_(Dog).select(lambda dog: dog.guard_dog_level))
    (moa,) = read(query, [{"id": "ex:moa", "pets": [{"id": "ex:rex", "guardDogLevel": 3}]}])
    (dog,) = moa.pets
    assert isinstance(dog, Dog)
    assert dog.guard_dog_level == 3


def test_groups_of_the_node_itself() -> None:
    query = Person.select(lambda p: {"person": p.id, "n": p.friends.size()}).group_by("person")
    (row,) = read(query, [{"person": {"id": "ex:moa"}, "n": 2}])
    assert isinstance(row["person"], Person)
    assert (row["person"].id, row["n"]) == ("ex:moa", 2)


def test_named_fields_are_a_dict() -> None:
    query = Person.select(lambda p: {"title": p.name, "friend": p.best_friend})
    answer = {"id": "ex:moa", "title": "Moa", "friend": {"id": "ex:jinx"}}
    (row,) = read(query.limit(1), [answer])
    assert row["title"] == "Moa"
    assert row["friend"].id == "ex:jinx"
    assert read(query.one(), answer)["id"] == "ex:moa"
    (moa,) = read(query.select(lambda p: [p.name]), [{"id": "ex:moa", "name": "Moa"}])
    assert moa.name == "Moa"


def test_a_node_that_was_read_is_written_as_a_reference() -> None:
    (moa,) = read(Person.select(lambda p: p.name), [{"id": "ex:moa", "name": "Moa"}])
    query = Person.update(best_friend=moa, friends=[moa]).for_(entity.p1)
    data = json.loads(query.to_json())["data"]
    assert data == {"bestFriend": {"@id": "ex:moa"}, "friends": {"@list": [{"@id": "ex:moa"}]}}


def test_a_bulk_update_is_not_one_node() -> None:
    assert read(Person.update(hobby="Go").for_all(), {"id": "", "hobby": "Go"}) is None
    assert read(Person.update(hobby="Go").where(lambda p: p.hobby.equals("Go")), {"id": ""}) is None


# --- where queries go


def test_without_a_dataset() -> None:
    with pytest.raises(DatasetError, match="set_default_dataset"):
        Person.select().exec()
    with pytest.raises(QueryError, match=r"extends linked\.Dataset"):
        Person.select().exec(object())  # type: ignore[arg-type]


def test_a_shape_goes_where_the_nearest_shape_goes() -> None:
    main, people, staff = Answering([]), Answering([]), Answering([])
    LinkedStorage.set_default_dataset(main)
    LinkedStorage.set_dataset_for_shapes(people, [Person])
    Employee.select().exec()
    LinkedStorage.set_dataset_for_shapes(staff, [Employee.__iri__])
    Employee.select().exec()
    LinkedStorage.unset_dataset_for_shape(Employee)
    Employee.select().exec()
    Metric.select().exec()
    assert [len(store.sent) for store in (main, people, staff)] == [1, 2, 1]
    assert LinkedStorage.get_datasets() == (main, people)


def test_the_datasets_are_those_of_every_thread() -> None:
    store = Answering([])
    LinkedStorage.set_default_dataset(store)
    thread = threading.Thread(target=Person.select().exec)
    thread.start()
    thread.join()
    assert len(store.sent) == 1


def test_a_name_is_for_the_store_to_look_up() -> None:
    store = Answering([])
    Person.select().where(lambda p: p.best_friend.equals(get_query_context("reader"))).exec(store)
    assert '{"@ctx":"reader"}' in store.sent[0]


def test_a_wrong_query_is_refused_before_a_dataset_is_looked_for() -> None:
    with pytest.raises(QueryError):
        Person.update(name="Moa").exec()
