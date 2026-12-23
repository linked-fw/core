"""Queries that core's builder cannot write, or crashes on, but its reader takes.

Core read each of these with `fromJSON` and wrote the same JSON again, so a store that runs core
answers them.
"""

# ruff: noqa: E501

from collections.abc import Callable
from typing import Any

import pytest

from fixtures import entity
from fixtures.field_notes import Article, Topic
from fixtures.people import Dog, Metric, Person
from linked import FieldSet, context, fn

QUERIES: list[tuple[Callable[[], Any], str]] = [
    (
        lambda: Person.select(d=Person.friends.size() * 2 + 1),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["+",["*",["count",{"@path":"friends"}],2],1],"customKey":"d"}]}',
    ),
    (
        lambda: Person.select(Person.name).where(Person.friends.size() == Person.pets.size()),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["name"],"where":["=",["count",{"@path":"friends"}],["count",{"@path":"pets"}]]}',
    ),
    (
        lambda: Metric.select(Metric.count).where(Metric.scores.size() > Metric.count),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Metric","fields":["count"],"where":[">",["count",{"@path":"scores"}],{"@path":"count"}]}',
    ),
    (
        lambda: Person.select(Person.name.length() + Person.friends.size()),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["+",["STRLEN",{"@path":"name"}],["count",{"@path":"friends"}]]}]}',
    ),
    (
        lambda: Person.select(d=Person.friends.size().default(0)),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["COALESCE",["count",{"@path":"friends"}],0],"customKey":"d"}]}',
    ),
    (
        lambda: Person.select(Person.name).where(Person.friends.size().is_defined()),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["name"],"where":["BOUND",["count",{"@path":"friends"}]]}',
    ),
    (
        lambda: Person.select(d=Person.friends.size().max()),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","op":"select","requires":["max"],"fields":[{"value":["max",["count",{"@path":"friends"}]],"customKey":"d"}]}',
    ),
    (
        lambda: Person.select(l=fn.concat(Person.name, " ", Person.hobby)),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["CONCAT",{"@path":"name"}," ",{"@path":"hobby"}],"customKey":"l"}]}',
    ),
    (
        lambda: Person.select(l=fn.coalesce(Person.name, Person.hobby)),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["COALESCE",{"@path":"name"},{"@path":"hobby"}],"customKey":"l"}]}',
    ),
    (
        lambda: Person.select(
            l=fn.if_else(Person.hobby.is_defined(), Person.hobby, Person.friends.size())
        ),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["IF",["BOUND",{"@path":"hobby"}],{"@path":"hobby"},["count",{"@path":"friends"}]],"customKey":"l"}]}',
    ),
    (
        lambda: Person.select(l=fn.coalesce(Person.best_friend, entity.a)),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["COALESCE",{"@path":"bestFriend"},{"@id":"linked://tmp/entities/a"}],"customKey":"l"}]}',
    ),
    (
        lambda: Person.select(Person.name).where(Person.name.in_([Person.hobby, "a"])),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["name"],"where":{"name":{"oneOf":[{"@path":"hobby"},"a"]}}}',
    ),
    (
        lambda: Person.select(Person.name).where(
            Person.best_friend == Person.best_friend.best_friend.id
        ),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["name"],"where":{"bestFriend":{"@path":"bestFriend.bestFriend"}}}',
    ),
    (
        lambda: Person.select(Person.name).where(Person.friends == Person.best_friend.id),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["name"],"where":{"friends.some":{"":{"@path":"bestFriend"}}}}',
    ),
    (
        lambda: Person.select((Person.name == "a") == Person.is_real_person),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["=",["=",{"@path":"name"},"a"],{"@path":"isRealPerson"}]}]}',
    ),
    (
        lambda: (
            Article.select(s=Article.status, m=Article.word_count.max())
            .group_by("s")
            .having(Article.word_count.max().is_defined())
        ),
        '{"v":"1.10","shape":"https://linked.cm/shape/field-notes/Article","op":"select","requires":["groupBy","max"],"fields":[{"status":{"customKey":"s"}},{"value":["max",{"@path":"wordCount"}],"customKey":"m"}],"groupBy":["s"],"having":["BOUND",["max",{"@path":"wordCount"}]]}',
    ),
    (
        lambda: Person.select(Person.friends.first_pet.as_(Dog).guard_dog_level),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["friends.firstPet.as(Dog).guardDogLevel"]}',
    ),
    (
        lambda: Person.select(
            Person.friends.where(Person.name == "a").first_pet.as_(Dog).guard_dog_level
        ),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"friends.firstPet.as(Dog).guardDogLevel":{"where":{"name":"a"},"whereIndex":0}}]}',
    ),
    (
        lambda: Article.select(Article.related.topics.as_(Topic).name),
        '{"v":"1.10","shape":"https://linked.cm/shape/field-notes/Article","fields":["related.topics.as(Topic).name"]}',
    ),
    (
        lambda: FieldSet(Person, {"friends": ["name", {"bestFriend": ["hobby"]}]}),
        '{"shape":"https://linked.cm/shape/core/Person","fields":["friends.name","friends.bestFriend.hobby"]}',
    ),
    (
        lambda: Person.select(Person.name).where(Person.name == context("nobody")[Person.name]),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["name"],"where":{"name":{"@ctx":"nobody","@path":"name"}}}',
    ),
    (
        lambda: Article.update(word_count=Article.sections.size()).for_all(),
        '{"v":"1.10","op":"update","shape":"https://linked.cm/shape/field-notes/Article","mode":"forAll","data":{"wordCount":["count",{"@path":"sections"}]}}',
    ),
]


@pytest.mark.parametrize(("query", "expected"), QUERIES)
def test_json(query: Callable[[], Any], expected: str) -> None:
    assert query().to_json() == expected
