"""Mistakes a type checker finds. Each line with one says which error mypy gives for it."""

from __future__ import annotations

from accepted import EX, Dog, Person, Pet, Road

from linked import One, Shape, TypedLiteral, change, literal_property
from linked.mutations import Upsert

node = EX("moa")

# Properties
Person.select(lambda p: p.nme)  # E: attr-defined
Person.select(lambda p: p.friends.nme)  # E: attr-defined
Person.select(lambda p: p.pets.level)  # E: attr-defined
Person.select(lambda p: p.name.year())  # E: attr-defined
Person.select(lambda p: p.age.ucase())  # E: attr-defined
Person.select(lambda p: p.name.name)  # E: attr-defined

# Values of the wrong type
Person.create(nme="Moa")  # E: call-arg
Person.create(name=1)  # E: arg-type
Person.create(age="8")  # E: arg-type
Person.create(status="lost")  # E: arg-type
Person.create(best_friend="moa")  # E: arg-type
Person.create(best_friend=Pet())  # E: arg-type
Person.create(friends=[Dog()])  # E: list-item
Person("Moa")  # E: call-arg

# Expressions
Person.select(lambda p: p.name + 1)  # E: operator
Person.select(lambda p: p.age + "1")  # E: operator
Person.select().where(lambda p: p.name)  # E: arg-type
Person.select().where(lambda p: True)  # E: arg-type
Person.select().where(lambda p: p.friends.some(lambda f: f.age))  # E: arg-type
Person.select(lambda p: p.keywords.ucase())  # E: attr-defined
Person.select().having("n", lambda n: n.gt(1))  # E: attr-defined

# The nodes around a member, and values of a datatype of its own
Person.select().where(lambda p: p.friends.some(lambda f: f.name.equals(p.nme)))  # E: attr-defined
Person.select().where(lambda p: p.friends.some(lambda f: p.friends))  # E: arg-type
Person.select().where(lambda p: p.friends.every())  # E: call-arg
Person.select(lambda p: Dog.match(lambda d: d.nme.equals("Rex")))  # E: attr-defined
Person.select().where(lambda p: Dog.match(lambda d: d.level))  # E: arg-type
Road.create(length="3 km")  # E: arg-type
Road.create(length=TypedLiteral("3 km", EX("length")))  # E: arg-type
Road.select(lambda r: r.length.yards())  # E: attr-defined
Road.select(lambda r: r.parts.metres())  # E: attr-defined

# Queries of the contract that cannot be written (`not_expressible` in the corpus)
Person.create("Moa")  # E: call-arg
Person.create(name="Moa").into("urn:graph:a")  # E: attr-defined
Person.create(best_friend={"name": "Moa"})  # E: arg-type
Person.update(name="Moa").into("urn:graph:a")  # E: attr-defined
Person.update(friends=change(add=[node], other=[node]))  # E: call-arg
Person.upsert(lambda p: {"age": p.age.plus(1)})  # E: call-arg
Person.upsert(name="Moa").for_all()  # E: attr-defined
Person.upsert(name="Moa").where(lambda p: p.age.gt(1))  # E: attr-defined
Person.delete(node).into("urn:graph:a")  # E: attr-defined


# Declarations
class Wrong(Shape):
    count: One[int] = literal_property(path=EX("count"), maximum=3)  # E: call-arg


upsert: Upsert[Person] = Person.create(name="Moa")  # E: assignment
