"""The types a type checker infers. `mypy --strict` finds nothing to say about this file."""

from __future__ import annotations

from collections.abc import Sequence
from datetime import datetime
from typing import Literal, assert_type

from linked import (
    DeleteResult,
    Expr,
    FieldSet,
    LinkedStorage,
    Many,
    Node,
    One,
    Ordered,
    QueryExtension,
    RemoteDataset,
    Shape,
    Transaction,
    TypedLiteral,
    ValueType,
    change,
    create_name_space,
    literal_property,
    object_property,
    sync_shapes,
)
from linked.expressions import (
    BoolExpr,
    Condition,
    DateExpr,
    LiteralExpr,
    LiteralSet,
    NodeExpr,
    NumExpr,
    Predicate,
    Quantifier,
    StrExpr,
    TermExpr,
)
from linked.grouping import GroupedSelect
from linked.mutations import Create, Update
from linked.results import Row
from linked.select import AskQuery, CountQuery, Select, SelectOne

EX = create_name_space("https://example.org/")


class Person(Shape, target_class=EX("Person")):
    name: One[str] = literal_property(path=EX("name"), required=True)
    age: One[int] = literal_property(path=EX("age"))
    born: One[datetime] = literal_property(path=EX("born"))
    member: One[bool] = literal_property(path=EX("member"))
    best_friend: One[Person] = object_property(path=EX("bestFriend"))
    friends: Many[Person] = object_property(path=EX("friend"))
    pets: Many[Pet] = object_property(path=EX("pet"))
    status: One[Literal["draft", "done"]] = literal_property(path=EX("status"))
    homepage: One[Node] = object_property(path=EX("homepage"))
    keywords: Ordered[str] = literal_property(path=EX("keyword"))


class Pet(Shape, target_class=EX("Pet")):
    owner: One[Person] = object_property(path=EX("owner"))


class Dog(Pet, target_class=EX("Dog")):
    level: One[int] = literal_property(path=EX("level"))


def of_a_node(p: type[Person]) -> None:
    """The node in a function: properties are expressions of their type, and a relation has the
    properties of the shape it leads to."""
    assert_type(p.name, StrExpr)
    assert_type(p.age, NumExpr)
    assert_type(p.status, StrExpr)
    assert_type(p.born, DateExpr)
    assert_type(p.member, BoolExpr)
    assert_type(p.id, NodeExpr)
    assert_type(p.best_friend, type[Person])
    assert_type(p.friends, type[Person])
    assert_type(p.best_friend.name, StrExpr)
    assert_type(p.friends.best_friend.age, NumExpr)
    assert_type(p.pets.as_(Dog).level, NumExpr)
    assert_type(p.friends.where(lambda f: f.name.equals("Moa")), type[Person])

    # Expressions keep their type.
    assert_type((p.name.strlen() + 1), NumExpr)
    assert_type(p.name.ucase(), StrExpr)
    assert_type(p.born.year(), NumExpr)
    assert_type(p.friends.size(), NumExpr)
    assert_type(Expr.count(), NumExpr)
    assert_type((p.name.equals("Moa")), Condition)
    assert_type(p.friends.some(lambda friend: friend.name.equals("Moa")), Quantifier)
    assert_type(p.best_friend.equals(Node("https://example.org/moa")), Predicate)


# The parameter of a function is the node, wherever a function goes.
Person.select().where(lambda p: assert_type(p, type[Person]).name.equals("Moa"))
Person.select().minus(lambda p: assert_type(p, type[Person]).name)
Person.select().order_by(lambda p: assert_type(p, type[Person]).name, "DESC")
Person.select().preload(lambda p: assert_type(p, type[Person]).friends, Person.select())
Person.delete_where(lambda p: assert_type(p, type[Person]).name.equals("Moa"))
Person.select().where(
    lambda p: p.pets.some(lambda pet: assert_type(pet, type[Pet]).owner.is_defined())
)
Person.select().where(lambda p: p.pets.as_(Dog).every(lambda dog: dog.level.gt(1)))
FieldSet.for_(Person, lambda p: [p.name, p.friends.age])

# The function of a member uses the nodes around it, and a quantifier needs no function.
Person.select().where(lambda p: p.friends.some(lambda f: f.name.equals(p.best_friend.name)))
Person.select().where(lambda p: p.friends.some(lambda f: f.best_friend.equals(p)))
Person.select().where(lambda p: p.friends.where(lambda f: f.age.gt(p.age)).none())
Person.select().where(lambda p: p.friends.some(lambda f: f.member))
Person.select(lambda p: p.friends.select(lambda f: {"friend": f.name, "of": p.name}))

# The nodes of a shape that no relation reaches.
Person.select(
    lambda p: {
        "dogs": assert_type(Dog.match(lambda d: d.owner.equals(p)), type[Dog]).select(
            lambda d: d.level
        ),
        "all": Dog.match().size(),
    }
)
Person.select().where(lambda p: Dog.match(lambda d: d.owner.equals(p)).some())
Person.select(lambda p: [p.friends.shared_as("f"), p.best_friend.shared_as("f").name])
Person.select(lambda p: [p.name.shared_as("n"), p.friends.name.shared_with(p.name.shared_as("n"))])


# Values of a datatype of its own.
class LengthExpr(LiteralExpr):
    def metres(self) -> NumExpr:
        return NumExpr(units.call("metres", self))


class LengthSet(LiteralSet[LengthExpr]):
    def total(self) -> LengthExpr:
        return LengthExpr(units.call("total", self))


class Length(ValueType[LengthExpr, LengthSet], datatype=EX("length")):
    pass


units = QueryExtension(
    "units", functions={"metres": EX("metres")}, aggregates={"total": EX("total")}, values=[Length]
)


class Road(Shape, target_class=EX("Road")):
    length: One[Length] = literal_property(path=EX("roadLength"))
    parts: Many[Length] = literal_property(path=EX("part"))
    code: One[TypedLiteral] = literal_property(path=EX("code"), datatype=EX("roadCode"))


def of_a_road(r: type[Road]) -> None:
    assert_type(r.length, LengthExpr)
    assert_type(r.parts, LengthSet)
    assert_type(r.length.metres(), NumExpr)
    assert_type(r.parts.total().metres(), NumExpr)
    assert_type(r.code, TermExpr)


Road.create(length=Length("3 km"), parts=[Length("1 km")], code=TypedLiteral("A-1", EX("roadCode")))
Road.select(lambda r: r.length).where(lambda r: r.length.equals(Length("3 km")))
assert_type(Road().length, Length | None)
assert_type(Road().parts, Sequence[Length])
Road.upsert(lambda r: {"code": r.code}).for_(EX("road"))

# A query knows what it gives: the shape, or a row with the chosen names.
people = Person.select(lambda p: [p.name, p.friends.name])
assert_type(people, Select[Person, Person])
assert_type(people.for_(EX("moa")), SelectOne[Person, Person])
assert_type(people.one(), SelectOne[Person, Person])
assert_type(people.count(), CountQuery)
assert_type(people.exists(), AskQuery)
assert_type(Person.select(lambda p: {"name": p.name, "n": p.friends.size()}), Select[Person, Row])
assert_type(people.where(lambda p: p.age.gt(1)).limit(3), Select[Person, Person])
assert_type(
    Person.select(lambda p: {"status": p.status, "n": Expr.count()}).group_by("status"),
    GroupedSelect,
)

# On an instance the attributes are values, and the constructor knows them.
moa = Person(name="Moa", age=8, friends=[Person(name="Jinx"), Node("https://example.org/p2")])
assert_type(moa.name, str | None)
assert_type(moa.id, str | None)
moa.age = 9
moa.age = None

assert_type(Person.create(name="Moa", best_friend=moa), Create[Person])
assert_type(Person.update(friends=change(add=[moa])), Update[Person])
assert_type(
    Person.update(lambda p: {"age": p.age + 1}).where(lambda p: p.age.lt(9)), Update[Person]
)
Person.update(name=None).for_("https://example.org/moa")
Person.create(keywords=["a", "b"], homepage=Node("https://example.org/"))


# Running gives what the query says, at once or awaited.
STORE = RemoteDataset("https://data.example.org")


async def running() -> None:
    assert_type(people.exec(), list[Person])
    assert_type(await people, list[Person])
    assert_type(people.exec(STORE)[0].friends, Sequence[Person])
    assert_type(people.one().exec(), Person | None)
    assert_type(people.count().exec(), int)
    assert_type(await people.exists(), bool)
    assert_type(Person.create(name="Moa").exec(), Person)
    assert_type(Person.delete("https://example.org/moa").exec(), DeleteResult)
    with LinkedStorage.transaction() as tx:
        assert_type(Person.select(lambda p: {"name": p.name}).exec(tx), list[Row])
    async with LinkedStorage.transaction() as tx:
        assert_type(tx, Transaction)
    assert_type(sync_shapes(STORE), list[str])


# An instance goes where its node goes.
async def with_an_instance(moa: Person, tx: Transaction) -> None:
    Person.select().for_(moa)
    Person.select().where(lambda p: p.friends.equals(moa))
    Person.select().where(lambda p: p.best_friend.one_of([moa, EX("jinx")]))
    Person.exists(moa)
    Person.delete([moa, EX("jinx")])
    Shape.delete(moa)
    Person.update(friends=change(remove=[moa])).for_(moa)
    assert_type(await Person.create(name="Moa").exec_async(tx), Person)
    assert_type(await Person.update(name="Moa").for_(moa).exec_async(tx), Person | None)
