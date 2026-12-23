"""The types a type checker infers. `mypy --strict` finds nothing to say about this file."""

from __future__ import annotations

from datetime import datetime
from typing import Literal, assert_type

from linked import Many, Namespace, Node, One, Ordered, Shape, aio, change, fn, prop, sync_shapes
from linked.expressions import (
    BoolExpr,
    Condition,
    DateExpr,
    NodeExpr,
    NumExpr,
    Predicate,
    Quantifier,
    StrExpr,
)
from linked.mutations import Create, Update
from linked.select import Select, Tally

ex = Namespace("https://example.org/")


class Person(Shape, target_class=ex.Person):
    name: One[str] = prop(ex.name, required=True)
    age: One[int] = prop(ex.age)
    born: One[datetime] = prop(ex.born)
    member: One[bool] = prop(ex.member)
    best_friend: One[Person] = prop(ex.bestFriend)
    friends: Many[Person] = prop(ex.friend)
    pets: Many[Pet] = prop(ex.pet)
    status: One[Literal["draft", "done"]] = prop(ex.status)
    homepage: One[Node] = prop(ex.homepage)
    keywords: Ordered[str] = prop(ex.keyword)


class Pet(Shape, target_class=ex.Pet):
    owner: One[Person] = prop(ex.owner)


class Dog(Pet, target_class=ex.Dog):
    level: One[int] = prop(ex.level)


# Properties on the class are expressions of their type, relations read as the class they lead to.
assert_type(Person.name, StrExpr)
assert_type(Person.age, NumExpr)
assert_type(Person.status, StrExpr)
assert_type(Person.born, DateExpr)
assert_type(Person.member, BoolExpr)
assert_type(Person.id, NodeExpr)
assert_type(Person.best_friend, type[Person])
assert_type(Person.friends, type[Person])
assert_type(Person.best_friend.name, StrExpr)
assert_type(Person.friends.best_friend.age, NumExpr)
assert_type(Person.pets.as_(Dog).level, NumExpr)
assert_type(Person.friends.where(Person.name == "Moa"), type[Person])

# Expressions keep their type.
assert_type(Person.name.length() + 1, NumExpr)
assert_type(Person.name.upper(), StrExpr)
assert_type(Person.born.year, NumExpr)
assert_type(Person.friends.size(), NumExpr)
assert_type(fn.count(), NumExpr)
assert_type(Person.name == "Moa", Condition)
assert_type(Person.friends.any(lambda friend: friend.name == "Moa"), Quantifier)
condition: Predicate = Person.best_friend == Node("https://example.org/moa")

# Queries.
assert_type(Person.select(Person.name, title=Person.name), Select)
assert_type(Person.select().where(condition).count(), Tally)
assert_type(Person.friends.select(Person.name).order_by(Person.age).limit(3), Select)

# On an instance the attributes are values, and the constructor knows them.
moa = Person(name="Moa", age=8, friends=[Person(name="Jinx"), Node("https://example.org/p2")])
assert_type(moa.name, str | None)
assert_type(moa.id, str | None)
moa.age = 9
moa.age = None

assert_type(Person.create(name="Moa", best_friend=moa), Create)
assert_type(Person.update(friends=change(add=[moa]), age=Person.age + 1), Update)
Person.update(name=None).for_id("https://example.org/moa")
Person.create(keywords=["a", "b"], homepage=Node("https://example.org/"))

# `and_where` keeps the kind of query.
assert_type(Person.select(Person.name).where(Person.age > 1).and_where(Person.age < 9), Select)
assert_type(Person.update(age=1).where(Person.age > 1).and_where(Person.age < 9), Update)


# A dataset that answers at once, and one that is awaited.
class Store:
    def send(self, envelope: str, /) -> object: ...


class AsyncStore:
    async def send(self, envelope: str, /) -> object: ...


async def sync() -> None:
    assert_type(sync_shapes(Store()), list[str])
    assert_type(await aio.sync_shapes(AsyncStore()), list[str])
