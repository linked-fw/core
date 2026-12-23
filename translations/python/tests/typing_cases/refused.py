"""Mistakes a type checker finds. Each line with one says which error mypy gives for it."""

from __future__ import annotations

from accepted import Dog, Person, Pet, ex

from linked import One, Shape, change, prop
from linked.mutations import Upsert

node = ex.moa

# Properties
Person.nme  # E: attr-defined
Person.friends.nme  # E: attr-defined
Person.pets.level  # E: attr-defined
Person.name.year  # E: attr-defined
Person.age.upper()  # E: attr-defined
Person.name.name  # E: attr-defined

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
Person.name + 1  # E: operator
Person.age + "1"  # E: operator
Person.select().where(Person.name)  # E: arg-type
Person.select().where(True)  # E: arg-type
Person.friends.any(Person.age)  # E: arg-type
Person.keywords.upper()  # E: attr-defined
Person.select().where(Person.name == "Moa").having(Person.age > 1)  # E: attr-defined

# Queries of the contract that cannot be written (`not_expressible` in the corpus)
Person.create("Moa")  # E: call-arg
Person.create(name="Moa").into("urn:graph:a")  # E: attr-defined
Person.create(best_friend={"name": "Moa"})  # E: arg-type
Person.update(name="Moa").into("urn:graph:a")  # E: attr-defined
Person.update(friends=change(add=[node], other=[node]))  # E: call-arg
Person.upsert(name="Moa").for_all()  # E: attr-defined
Person.upsert(name="Moa").where(Person.age > 1)  # E: attr-defined
Person.delete(node).into("urn:graph:a")  # E: attr-defined


# Declarations
class Wrong(Shape):
    count: One[int] = prop(ex.count, maximum=3)  # E: call-arg


upsert: Upsert = Person.create(name="Moa")  # E: assignment
