"""Field sets and groups."""

from datetime import date
from typing import Any

from fixtures import entity
from fixtures.field_notes import Article, Notice, Topic, field
from fixtures.people import Dog, Employee, Metric, Person, Pet
from linked import Expr, FieldSet, get_query_context, shape_by_iri
from linked.grouping import GroupedSelect
from linked.select import Select

from . import cases, refused
from .select import PersonCard

PERSON = "https://linked.cm/shape/core/Person"

cases(
    "fieldset",
    {
        "labels": lambda: FieldSet.for_(Person, ["name", "friends"]),
        "callback": lambda: FieldSet.for_(Person, lambda p: [p.name, p.friends.name]),
        "shape-iri": lambda: FieldSet.for_(shape_by_iri(PERSON), ["name"]),
        "dotted": lambda: FieldSet.for_(
            Person, ["name", "friends.name", "bestFriend.friends.hobby"]
        ),
        "nested-object": lambda: FieldSet.for_(Person, [{"friends": ["name", "hobby"]}]),
        "nested-fieldset": lambda: FieldSet.for_(
            Person, [{"bestFriend": FieldSet.for_(Person, lambda p: [p.name, p.hobby])}]
        ),
        "fieldset-in-list": lambda: FieldSet.for_(
            Person, lambda p: [FieldSet.for_(Person, lambda p: p.name), p.hobby]
        ),
        "path-object": lambda: FieldSet.for_(
            Person,
            [FieldSet.for_(Person, lambda p: p.best_friend.name).paths()[0], "hobby"],
        ),
        "type": lambda: FieldSet.for_(Person, lambda p: [p.name, p.types(), p.best_friend.types()]),
        "subselect": lambda: FieldSet.for_(
            Person, lambda p: {"friends": p.friends.select(lambda f: f.name)}
        ),
        "computed": lambda: FieldSet.for_(Person, lambda p: {"len": p.name.strlen()}),
        "cast": lambda: FieldSet.for_(Person, lambda p: p.pets.as_(Dog).guard_dog_level),
    },
)
refused(
    "fieldset",
    {
        "unknown-label": lambda: FieldSet.for_(Person, ["nope"]),
        "unknown-nested": lambda: FieldSet.for_(Person, ["friends.nope"]),
        "through-literal": lambda: FieldSet.for_(Person, ["name.length"]),
        "unknown-shape": lambda: FieldSet.for_(
            shape_by_iri("https://example.org/shape/Unknown"), ["name"]
        ),
    },
)

cases(
    "fieldset.all",
    {
        "all": lambda: FieldSet.all(Person),
        "subclass": lambda: FieldSet.all(Employee),
        "depth-one": lambda: FieldSet.all(Person, depth=1),
        "depth-two": lambda: FieldSet.all(Article, depth=2),
        "depth-self": lambda: FieldSet.all(Pet, depth=3),
    },
)
refused("fieldset.all", {"depth-zero": lambda: FieldSet.all(Person, depth=0)})


def moa_among(friends: Any) -> Any:
    return friends.where(lambda f: f.name.equals("Moa"))


cases(
    "fieldset.compose",
    {
        "add": lambda: FieldSet.for_(Person, lambda p: p.name).add(
            lambda p: [p.hobby, p.name, p.friends.name]
        ),
        "remove": lambda: FieldSet.for_(Person, lambda p: [p.name, p.hobby, p.friends]).remove(
            ["hobby"]
        ),
        "remove-nested": lambda: FieldSet.for_(
            Person, lambda p: [p.name, p.friends.name, p.hobby]
        ).remove(["name"]),
        "pick": lambda: FieldSet.for_(Person, lambda p: [p.name, p.hobby, p.friends]).pick(
            ["friends", "name"]
        ),
        "set": lambda: FieldSet.for_(Person, lambda p: [p.name, p.hobby]).set(lambda p: p.friends),
        "select": lambda: FieldSet.for_(Person, lambda p: [p.name, p.hobby]).set(
            lambda p: p.birth_date
        ),
        "merge": lambda: FieldSet.merge(
            [
                FieldSet.for_(Person, lambda p: [p.name, p.hobby]),
                FieldSet.for_(Person, lambda p: [p.hobby, p.friends.name]),
                FieldSet.for_(Person, lambda p: p.name),
            ]
        ),
        "merge-aggregate": lambda: FieldSet.merge(
            [
                FieldSet.for_(Person, lambda p: p.friends),
                FieldSet.for_(Person, lambda p: p.friends.size()),
            ]
        ),
        "merge-computed": lambda: FieldSet.merge(
            [
                FieldSet.for_(Person, lambda p: {"upper": p.name.ucase()}),
                FieldSet.for_(Person, lambda p: {"lower": p.name.lcase()}),
            ]
        ),
        "merge-computed-same": lambda: FieldSet.merge(
            [FieldSet.for_(Person, lambda p: {"upper": p.name.ucase()}) for _ in range(2)]
        ),
        "merge-filtered": lambda: FieldSet.merge(
            [
                FieldSet.for_(Person, lambda p: moa_among(p.friends).name),
                FieldSet.for_(Person, lambda p: p.friends.name),
            ]
        ),
        "merge-named": lambda: FieldSet.merge(
            [
                FieldSet.for_(Person, lambda p: {"title": p.name}),
                FieldSet.for_(Person, lambda p: p.name),
            ]
        ),
        "merge-nested": lambda: FieldSet.merge(
            [
                FieldSet.for_(Person, lambda p: p.friends.select(lambda f: f.name)),
                FieldSet.for_(Person, lambda p: p.friends.select(lambda f: [f.name, f.hobby])),
            ]
        ),
        "add-computed": lambda: FieldSet.for_(Person, lambda p: {"upper": p.name.ucase()}).add(
            lambda p: {"lower": p.name.lcase()}
        ),
        "add-filtered": lambda: FieldSet.for_(Person, lambda p: p.friends.name).add(
            lambda p: moa_among(p.friends).name
        ),
        "in-select": lambda: Person.select(
            FieldSet.for_(Person, lambda p: p.name).add(lambda p: p.hobby)
        ).limit(3),
        "empty": lambda: FieldSet.for_(Person, lambda p: p.name).remove(["name"]),
    },
)
refused(
    "fieldset.compose",
    {
        "merge-none": lambda: FieldSet.merge([]),
        "merge-shapes": lambda: FieldSet.merge(
            [FieldSet.for_(Person, lambda p: p.name), FieldSet.for_(Topic, lambda p: p.name)]
        ),
    },
)


def by_hobby() -> Select[Any, Any]:
    return Person.select(lambda p: {"hobby": p.hobby, "n": Expr.count()})


def by_real() -> GroupedSelect:
    return Person.select(lambda p: {"real": p.is_real_person, "last": p.birth_date.max()}).group_by(
        "real"
    )


def last_birth() -> Select[Any, Any]:
    return Person.select(lambda p: {"hobby": p.hobby, "last": p.birth_date.max()})


def hobby_groups() -> GroupedSelect:
    return by_hobby().group_by("hobby")


cases(
    "group-by",
    {
        "nobody": lambda: (
            Person.select(lambda p: {"hobby": p.hobby, "n": Expr.count()})
            .for_all([])
            .group_by("hobby")
        ),
        "count": lambda: Person.select(lambda p: {"hobby": p.hobby, "n": Expr.count()}).group_by(
            "hobby"
        ),
        "missing-values": lambda: Person.select(
            lambda p: {
                "real": p.is_real_person,
                "n": Expr.count(),
                "first": p.birth_date.min(),
                "last": p.birth_date.max(),
                "hobbies": p.hobby.count_distinct(),
                "nicks": p.nick_names.size(),
            }
        ).group_by("real"),
        "two-paths": lambda: Person.select(
            lambda p: {
                "kind": p.types(),
                "n": Expr.count(),
                "friends": p.friends.size(),
                "nicks": p.nick_names.size(),
                "hobbies": p.hobby.count_distinct(),
                "last": p.birth_date.max(),
            }
        ).group_by("kind"),
        "having-missing": lambda: by_real().having("last", lambda last: last.gt(date(1980, 1, 1))),
        "having-missing-not": lambda: by_real().having(
            "last", lambda last: last.gt(date(1987, 1, 1)).not_()
        ),
        "order-missing": lambda: by_real().order_by("last"),
        "order-missing-descending": lambda: by_real().order_by("last", "DESC"),
        "two-keys": lambda: Person.select(
            lambda p: {"hobby": p.hobby, "real": p.is_real_person, "n": Expr.count()}
        ).group_by("real", "hobby"),
        "key-only": lambda: Person.select(lambda p: {"hobby": p.hobby}).group_by("hobby"),
        "relation-key": lambda: Person.select(
            lambda p: {"friend": p.best_friend, "n": Expr.count()}
        ).group_by("friend"),
        "nested-key": lambda: Person.select(
            lambda p: {"hobby": p.best_friend.hobby, "n": Expr.count()}
        ).group_by("hobby"),
        "set-key": lambda: Person.select(
            lambda p: {"nick": p.nick_names, "n": Expr.count()}
        ).group_by("nick"),
        "subject-key": lambda: Person.select(
            lambda p: {"person": p.id, "n": p.friends.size()}
        ).group_by("person"),
        "type-key": lambda: Person.select(
            lambda p: {"kind": p.types(), "n": Expr.count()}
        ).group_by("kind"),
        "cast-key": lambda: Person.select(
            lambda p: {"level": p.first_pet.as_(Dog).guard_dog_level, "n": Expr.count()}
        ).group_by("level"),
        "count-distinct": lambda: Person.select(
            lambda p: {"hobby": p.hobby, "names": p.name.count_distinct()}
        ).group_by("hobby"),
        "size": lambda: Person.select(
            lambda p: {"hobby": p.hobby, "friends": p.friends.size()}
        ).group_by("hobby"),
        "min-max": lambda: Person.select(
            lambda p: {"hobby": p.hobby, "first": p.birth_date.min(), "last": p.birth_date.max()}
        ).group_by("hobby"),
        "max": lambda: last_birth().group_by("hobby"),
        "arithmetic": lambda: Person.select(
            lambda p: {"hobby": p.hobby, "n": (Expr.count() + 1) * 2}
        ).group_by("hobby"),
        "having": lambda: hobby_groups().having("n", lambda n: n.gt(1)),
        "having-key": lambda: hobby_groups().having("hobby", lambda h: h.not_equals("Chess")),
        "having-size": lambda: (
            Person.select(lambda p: {"hobby": p.hobby, "f": p.friends.size()})
            .group_by("hobby")
            .having("f", lambda f: f.gte(2))
        ),
        "having-two": lambda: (
            hobby_groups()
            .having("n", lambda n: n.gt(1))
            .having("hobby", lambda h: h.equals("Chess"))
        ),
        "having-or": lambda: hobby_groups().having("n", lambda n: n.gt(10).or_(n.equals(1))),
        "having-names": lambda: hobby_groups().having(
            "n",
            lambda n: (
                n.gt(1)
                .and_(n.gte(2))
                .and_(n.lt(9))
                .and_(n.lte(8))
                .and_(n.not_equals(5))
                .and_(n.equals(6))
                .and_(n.lt(7))
                .and_(n.lte(7))
            ),
        ),
        "having-date": lambda: (
            Person.select(lambda p: {"friend": p.best_friend, "last": p.birth_date.max()})
            .group_by("friend")
            .having("last", lambda last: last.gt(date(2000, 1, 1)))
        ),
        "order": lambda: hobby_groups().order_by("n", "DESC"),
        "order-list": lambda: hobby_groups().order_by(["n", "hobby"]),
        "paging": lambda: hobby_groups().limit(10).offset(20),
        "where": lambda: by_hobby().where(lambda p: p.name.is_defined()).group_by("hobby"),
        "graphs": lambda: hobby_groups().from_("urn:graph:a"),
        "subjects": lambda: by_hobby().for_all([entity.p1, entity.p2]).group_by("hobby"),
        "everything": lambda: (
            by_hobby()
            .where(lambda p: p.name.is_defined())
            .minus(Employee)
            .from_("urn:graph:a")
            .group_by("hobby")
            .having("n", lambda n: n.gt(1))
            .order_by("n", "DESC")
            .limit(10)
            .offset(5)
        ),
        "everything-max": lambda: (
            last_birth()
            .where(lambda p: p.name.is_defined())
            .group_by("hobby")
            .having("last", lambda last: last.lt(date(2020, 1, 1)))
            .order_by("last")
            .limit(10)
        ),
        "having-relation": lambda: (
            Person.select(lambda p: {"friend": p.best_friend, "n": Expr.count()})
            .group_by("friend")
            .having("friend", lambda friend: friend.equals(entity.p2))
        ),
        "having-set": lambda: (
            Person.select(lambda p: {"friend": p.friends, "n": Expr.count()})
            .group_by("friend")
            .having("friend", lambda friend: friend.equals(entity.p2))
        ),
        "having-literals": lambda: (
            Person.select(lambda p: {"nick": p.nick_names, "n": Expr.count()})
            .group_by("nick")
            .having("nick", lambda nick: nick.not_equals("Sem"))
        ),
        "having-type": lambda: (
            Person.select(lambda p: {"kind": p.types(), "n": Expr.count()})
            .group_by("kind")
            .having("kind", lambda kind: kind.equals(field.Person))
        ),
        "having-class-relation": lambda: (
            Article.select(lambda p: {"topic": p.topics, "n": Expr.count()})
            .group_by("topic")
            .having("topic", lambda topic: topic.equals(field.Birds))
        ),
        "having-subject": lambda: (
            Person.select(lambda p: {"person": p.id, "n": p.friends.size()})
            .group_by("person")
            .having("person", lambda person: person.equals(entity.p1))
        ),
        "having-cast": lambda: (
            Person.select(
                lambda p: {"level": p.first_pet.as_(Dog).guard_dog_level, "n": Expr.count()}
            )
            .group_by("level")
            .having("level", lambda level: level.gt(1))
        ),
        "having-literal-or-node": lambda: (
            Notice.select(lambda p: {"about": p.about, "n": Expr.count()})
            .group_by("about")
            .having("about", lambda about: about.equals("x"))
        ),
        "context": lambda: (
            Person.select(lambda p: {"hobby": p.hobby, "n": Expr.count()})
            .where(lambda p: p.best_friend.equals(get_query_context("user")))
            .group_by("hobby")
        ),
    },
)

refused(
    "group-by.refusals",
    {
        "no-keys": lambda: by_hobby().group_by(),
        "unknown-key": lambda: by_hobby().group_by("nope"),
        "list-form": lambda: Person.select(lambda p: p.hobby).group_by("hobby"),
        "field-not-key": lambda: Person.select(
            lambda p: {"hobby": p.hobby, "name": p.name, "n": Expr.count()}
        ).group_by("hobby"),
        "aggregate-key": lambda: by_hobby().group_by("hobby", "n"),
        "computed-key": lambda: Person.select(
            lambda p: {"len": p.name.strlen(), "n": Expr.count()}
        ).group_by("len"),
        "subselect-field": lambda: Person.select(
            lambda p: {"hobby": p.hobby, "f": p.friends.select(lambda f: {"name": f.name})}
        ).group_by("hobby"),
        "filtered-field": lambda: Person.select(
            lambda p: {"x": p.friends.where(lambda f: f.name.equals("Moa")).name, "n": Expr.count()}
        ).group_by("x"),
        "mixed-aggregate": lambda: Metric.select(
            lambda p: {"c": p.count, "x": p.score.max() + p.rating.abs()}
        ).group_by("c"),
        "after-for": lambda: by_hobby().for_(entity.p1).group_by("hobby"),
        "after-one": lambda: by_hobby().one().group_by("hobby"),
        "after-order": lambda: by_hobby().order_by(lambda p: p.name).group_by("hobby"),
        "after-preload": lambda: (
            by_hobby().preload(lambda p: p.best_friend, PersonCard).group_by("hobby")
        ),
        "aggregate-where": lambda: (
            by_hobby().where(lambda p: p.friends.size().gt(1)).group_by("hobby")
        ),
        "order-unknown": lambda: hobby_groups().order_by("nope"),
        "having-unknown": lambda: hobby_groups().having("f", lambda f: f.gt(1)),
        "having-not-a-condition": lambda: hobby_groups().having("n", True),  # type: ignore[arg-type]
    },
)
