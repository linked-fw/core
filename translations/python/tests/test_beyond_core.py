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
from linked import Expr, FieldSet

QUERIES: list[tuple[Callable[[], Any], str]] = [
    (
        lambda: Person.select(lambda p: {"d": p.friends.size() * 2 + 1}),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["+",["*",["count",{"@path":"friends"}],2],1],"customKey":"d"}]}',
    ),
    (
        lambda: Person.select(lambda p: p.name).where(
            lambda p: p.friends.size().equals(p.pets.size())
        ),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["name"],"where":["=",["count",{"@path":"friends"}],["count",{"@path":"pets"}]]}',
    ),
    (
        lambda: Metric.select(lambda p: p.count).where(lambda p: p.scores.size().gt(p.count)),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Metric","fields":["count"],"where":[">",["count",{"@path":"scores"}],{"@path":"count"}]}',
    ),
    (
        lambda: Person.select(lambda p: p.name.strlen() + p.friends.size()),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["+",["STRLEN",{"@path":"name"}],["count",{"@path":"friends"}]]}]}',
    ),
    (
        lambda: Person.select(lambda p: {"d": p.friends.size().default_to(0)}),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["COALESCE",["count",{"@path":"friends"}],0],"customKey":"d"}]}',
    ),
    (
        lambda: Person.select(lambda p: p.name).where(lambda p: p.friends.size().is_defined()),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["name"],"where":["BOUND",["count",{"@path":"friends"}]]}',
    ),
    (
        lambda: Person.select(lambda p: {"d": p.friends.size().max()}),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","op":"select","requires":["max"],"fields":[{"value":["max",["count",{"@path":"friends"}]],"customKey":"d"}]}',
    ),
    (
        lambda: Person.select(lambda p: {"l": Expr.concat(p.name, " ", p.hobby)}),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["CONCAT",{"@path":"name"}," ",{"@path":"hobby"}],"customKey":"l"}]}',
    ),
    (
        lambda: Person.select(lambda p: {"l": Expr.first_defined(p.name, p.hobby)}),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["COALESCE",{"@path":"name"},{"@path":"hobby"}],"customKey":"l"}]}',
    ),
    (
        lambda: Person.select(
            lambda p: {"l": Expr.if_then(p.hobby.is_defined(), p.hobby, p.friends.size())}
        ),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["IF",["BOUND",{"@path":"hobby"}],{"@path":"hobby"},["count",{"@path":"friends"}]],"customKey":"l"}]}',
    ),
    (
        lambda: Person.select(lambda p: {"l": Expr.first_defined(p.best_friend, entity.a)}),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["COALESCE",{"@path":"bestFriend"},{"@id":"linked://tmp/entities/a"}],"customKey":"l"}]}',
    ),
    (
        lambda: Person.select(lambda p: p.name).where(lambda p: p.name.one_of([p.hobby, "a"])),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["name"],"where":{"name":{"oneOf":[{"@path":"hobby"},"a"]}}}',
    ),
    (
        lambda: Person.select(lambda p: p.name).where(
            lambda p: p.best_friend.equals(p.best_friend.best_friend.id)
        ),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["name"],"where":{"bestFriend":{"@path":"bestFriend.bestFriend"}}}',
    ),
    (
        lambda: Person.select(lambda p: p.name.equals("a") == p.is_real_person),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"value":["=",["=",{"@path":"name"},"a"],{"@path":"isRealPerson"}]}]}',
    ),
    (
        lambda: (
            Article.select(lambda p: {"s": p.status, "m": p.word_count.max()})
            .group_by("s")
            .having("m", lambda m: m.is_defined())
        ),
        '{"v":"1.10","shape":"https://linked.cm/shape/field-notes/Article","op":"select","requires":["groupBy","max"],"fields":[{"status":{"customKey":"s"}},{"value":["max",{"@path":"wordCount"}],"customKey":"m"}],"groupBy":["s"],"having":["BOUND",["max",{"@path":"wordCount"}]]}',
    ),
    (
        lambda: Person.select(lambda p: p.friends.first_pet.as_(Dog).guard_dog_level),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":["friends.firstPet.as(Dog).guardDogLevel"]}',
    ),
    (
        lambda: Person.select(
            lambda p: (
                p.friends.where(lambda f: f.name.equals("a")).first_pet.as_(Dog).guard_dog_level
            )
        ),
        '{"v":"1.10","shape":"https://linked.cm/shape/core/Person","fields":[{"friends.firstPet.as(Dog).guardDogLevel":{"where":{"name":"a"},"whereIndex":0}}]}',
    ),
    (
        lambda: Article.select(lambda p: p.related.topics.as_(Topic).name),
        '{"v":"1.10","shape":"https://linked.cm/shape/field-notes/Article","fields":["related.topics.as(Topic).name"]}',
    ),
    (
        lambda: FieldSet.for_(Person, [{"friends": ["name", {"bestFriend": ["hobby"]}]}]),
        '{"shape":"https://linked.cm/shape/core/Person","fields":["friends.name","friends.bestFriend.hobby"]}',
    ),
    (
        lambda: Article.update(lambda p: {"word_count": p.sections.size()}).for_all(),
        '{"v":"1.10","op":"update","shape":"https://linked.cm/shape/field-notes/Article","mode":"forAll","data":{"wordCount":["count",{"@path":"sections"}]}}',
    ),
]


@pytest.mark.parametrize(("query", "expected"), QUERIES)
def test_json(query: Callable[[], Any], expected: str) -> None:
    assert query().to_json() == expected
