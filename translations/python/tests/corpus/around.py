"""The nodes around a condition or nested select, filters before a quantifier, and `match`."""

from typing import Any

from fixtures import entity
from fixtures.people import Dog, Person
from linked.expressions import Predicate

from . import cases, refused
from .where import chess_friends, people

# --- paths of the nodes around


def moa_far_inside(person: type[Person]) -> Predicate:
    moa = person.name.equals("Moa")
    return person.friends.some(
        lambda f: f.friends.some(lambda g: g.hobby.equals("Chess").and_(moa))
    )


cases(
    "where.outer",
    {
        "node": lambda: people(lambda p: p.friends.some(lambda f: f.best_friend.equals(p))),
        "node-is-member": lambda: people(lambda p: p.friends.some(lambda f: f.equals(p))),
        "node-on-the-left": lambda: people(lambda p: p.friends.some(lambda f: p.equals(f))),
        "left": lambda: people(lambda p: p.friends.some(lambda f: p.name.equals(f.name))),
        "one-of": lambda: people(lambda p: p.friends.some(lambda f: f.one_of([p, p.best_friend]))),
        "not-equals": lambda: people(lambda p: p.friends.some(lambda f: f.name != p.name)),
        "operators": lambda: people(
            lambda p: p.friends.some(
                lambda f: (f.birth_date < p.birth_date) & (f.name != p.name),
            )
        ),
        "quantifier": lambda: people(
            lambda p: p.friends.some(lambda f: p.friends.some(lambda g: g.name.equals(f.hobby)))
        ),
        "two-out": lambda: people(
            lambda p: p.friends.some(
                lambda f: f.friends.some(
                    lambda g: g.name.equals(p.name).and_(g.hobby.equals(f.hobby))
                )
            )
        ),
        "size": lambda: people(
            lambda p: p.friends.some(lambda f: f.friends.size() > p.friends.size())
        ),
        "size-left": lambda: people(lambda p: p.friends.some(lambda f: p.friends.size() > 1)),
        "computed": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.strlen() > p.name.strlen())
        ),
        "cast": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.strlen().gt(p.pets.as_(Dog).guard_dog_level))
        ),
        "boolean": lambda: people(
            lambda p: p.friends.some(lambda f: p.is_real_person.and_(f.name.equals("Moa")))
        ),
        "every": lambda: people(lambda p: p.friends.every(lambda f: f.hobby.equals(p.hobby))),
        "filtered": lambda: people(
            lambda p: p.friends.where(lambda f: f.hobby.equals(p.hobby)).some(
                lambda f: f.name != p.name
            )
        ),
        "implicit-some": lambda: people(lambda p: p.friends.equals(p.best_friend)),
        "minus": lambda: Person.select(lambda p: p.name).minus(
            lambda p: p.friends.some(lambda f: f.name.equals(p.name))
        ),
        "sort-filter": lambda: Person.select(lambda p: p.name).order_by(
            lambda p: p.friends.where(lambda f: f.hobby.equals(p.hobby)).name
        ),
        "count": lambda: people(lambda p: p.friends.some(lambda f: f.name.equals(p.name))).count(),
        "update": lambda: Person.update(hobby="Go").where(
            lambda p: p.friends.some(lambda f: f.name.equals(p.name))
        ),
        "delete": lambda: Person.delete_where(
            lambda p: p.friends.some(lambda f: f.name.equals(p.name))
        ),
    },
)


def of_another_query() -> Any:
    seen: list[type[Person]] = []

    def is_moa(person: type[Person]) -> Predicate:
        seen.append(person)
        return person.name.equals("Moa")

    people(is_moa)
    return people(lambda p: p.friends.some(lambda f: f.name.equals(seen[0].name)))


refused("where.outer", {"other-query": of_another_query})

cases(
    "where.logic",
    {
        "boolean-property-outer": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Moa").and_(p.is_real_person))
        ),
    },
)
cases(
    "where.node-path",
    {
        "path": lambda: people(lambda p: p.best_friend.equals(p.first_pet)),
        "subject": lambda: people(lambda p: p.best_friend.equals(p)),
        "subject-left": lambda: people(lambda p: p.equals(p.best_friend)),
    },
)
cases(
    "where.quantifiers",
    {
        "outer-path": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals(p.best_friend.name))
        ),
        "outer-prebuilt": lambda: people(moa_far_inside),
        "outer-alone": lambda: people(lambda p: p.friends.every(lambda f: p.name.equals("Moa"))),
    },
)
cases(
    "select.inline-filter",
    {
        "outer-path": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.name.equals(p.name)).name
        ),
        "outer-subselect": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.hobby.equals(p.hobby)).select(lambda f: [f.name])
        ),
        "outer-nested": lambda: Person.select(
            lambda p: p.friends.select(
                lambda f: [
                    f.friends.where(lambda g: g.name.equals(p.name).or_(g.name.equals(f.name))).name
                ]
            )
        ),
        "outer-count": lambda: Person.select(
            lambda p: {"n": p.friends.where(lambda f: f.hobby.equals(p.hobby)).size()}
        ),
    },
)
cases(
    "select.subselect",
    {
        "outer-path": lambda: Person.select(lambda p: p.friends.select(lambda f: [f.name, p.name])),
        "outer-computed": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"both": f.name + p.name})
        ),
        "outer-named": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"name": f.name, "of": p.name})
        ),
        "outer-through": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"mate": p.best_friend.name})
        ),
        "outer-two": lambda: Person.select(
            lambda p: p.friends.select(
                lambda f: f.friends.select(lambda g: {"a": p.name, "b": f.name, "c": g.name})
            )
        ),
    },
)

# --- a filter before a later quantifier

cases(
    "where.quantifiers",
    {
        "filtered-earlier": lambda: people(
            lambda p: chess_friends(p).friends.some(lambda f: f.name.equals("Moa"))
        ),
    },
)
cases(
    "where.quantifier-bare",
    {
        "earlier-none": lambda: people(
            lambda p: chess_friends(p).friends.none(lambda f: f.name.equals("Moa"))
        ),
        "earlier-every": lambda: people(
            lambda p: chess_friends(p).friends.every(lambda f: f.name.equals("Moa"))
        ),
        "earlier-equals": lambda: people(lambda p: chess_friends(p).friends.equals(entity.p2)),
        "earlier-far": lambda: people(
            lambda p: chess_friends(p).best_friend.friends.some(lambda f: f.name.equals("Moa"))
        ),
        "earlier-outer": lambda: people(
            lambda p: p.friends.where(lambda f: f.hobby != p.hobby).friends.some(
                lambda g: g.name != p.name
            )
        ),
    },
)
refused(
    "where.quantifier-bare",
    {"earlier-size": lambda: people(lambda p: chess_friends(p).friends.size() > 1)},
)
