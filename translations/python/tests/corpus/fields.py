"""Field sets and groups."""

from datetime import date

from fixtures import entity
from fixtures.field_notes import Article, Notice, Topic, field
from fixtures.people import Dog, Employee, Metric, Person, Pet
from linked import FieldSet, fn, shape_by_iri
from linked.grouping import GroupedSelect
from linked.select import Select

from . import cases, refused
from .select import PersonCard

PERSON = "https://linked.cm/shape/core/Person"

cases(
    "fieldset",
    {
        "labels": lambda: FieldSet(Person, "name", "friends"),
        "callback": lambda: FieldSet(Person, Person.name, Person.friends.name),
        "shape-iri": lambda: FieldSet(shape_by_iri(PERSON), "name"),
        "dotted": lambda: FieldSet(Person, "name", "friends.name", "bestFriend.friends.hobby"),
        "nested-object": lambda: FieldSet(Person, {"friends": ["name", "hobby"]}),
        "nested-fieldset": lambda: FieldSet(
            Person, {"bestFriend": FieldSet(Person, Person.name, Person.hobby)}
        ),
        "fieldset-in-list": lambda: FieldSet(Person, FieldSet(Person, Person.name), Person.hobby),
        "path-object": lambda: FieldSet(
            Person, FieldSet(Person, Person.best_friend.name).paths[0], Person.hobby
        ),
        "type": lambda: FieldSet(Person, Person.name, Person.types(), Person.best_friend.types()),
        "subselect": lambda: FieldSet(Person, friends=Person.friends.select(Person.name)),
        "computed": lambda: FieldSet(Person, len=Person.name.length()),
        "cast": lambda: FieldSet(Person, Person.pets.as_(Dog).guard_dog_level),
    },
)
refused(
    "fieldset",
    {
        "unknown-label": lambda: FieldSet(Person, "nope"),
        "unknown-nested": lambda: FieldSet(Person, "friends.nope"),
        "through-literal": lambda: FieldSet(Person, "name.length"),
        "unknown-shape": lambda: FieldSet(
            shape_by_iri("https://example.org/shape/Unknown"), "name"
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

cases(
    "fieldset.compose",
    {
        "add": lambda: FieldSet(Person, Person.name).add(
            Person.hobby, Person.name, Person.friends.name
        ),
        "remove": lambda: FieldSet(Person, Person.name, Person.hobby, Person.friends).remove(
            "hobby"
        ),
        "remove-nested": lambda: FieldSet(
            Person, Person.name, Person.friends.name, Person.hobby
        ).remove("name"),
        "pick": lambda: FieldSet(Person, Person.name, Person.hobby, Person.friends).pick(
            "friends", "name"
        ),
        "set": lambda: FieldSet(Person, Person.name, Person.hobby).set(Person.friends),
        "select": lambda: FieldSet(Person, Person.name, Person.hobby).set(Person.birth_date),
        "merge": lambda: FieldSet.merge(
            [
                FieldSet(Person, Person.name, Person.hobby),
                FieldSet(Person, Person.hobby, Person.friends.name),
                FieldSet(Person, Person.name),
            ]
        ),
        "merge-aggregate": lambda: FieldSet.merge(
            [FieldSet(Person, Person.friends), FieldSet(Person, Person.friends.size())]
        ),
        "in-select": lambda: Person.select(FieldSet(Person, Person.name).add(Person.hobby)).limit(
            3
        ),
        "empty": lambda: FieldSet(Person, Person.name).remove("name"),
    },
)
refused(
    "fieldset.compose",
    {
        "merge-none": lambda: FieldSet.merge([]),
        "merge-shapes": lambda: FieldSet.merge(
            [FieldSet(Person, Person.name), FieldSet(Topic, Topic.name)]
        ),
    },
)


def by_hobby() -> Select:
    return Person.select(hobby=Person.hobby, n=fn.count())


def last_birth() -> Select:
    return Person.select(hobby=Person.hobby, last=Person.birth_date.max())


def hobby_groups() -> GroupedSelect:
    return by_hobby().group_by("hobby")


cases(
    "group-by",
    {
        "count": lambda: Person.select(hobby=Person.hobby, n=fn.count()).group_by("hobby"),
        "two-keys": lambda: Person.select(
            hobby=Person.hobby, real=Person.is_real_person, n=fn.count()
        ).group_by("real", "hobby"),
        "key-only": lambda: Person.select(hobby=Person.hobby).group_by("hobby"),
        "relation-key": lambda: Person.select(friend=Person.best_friend, n=fn.count()).group_by(
            "friend"
        ),
        "nested-key": lambda: Person.select(hobby=Person.best_friend.hobby, n=fn.count()).group_by(
            "hobby"
        ),
        "set-key": lambda: Person.select(nick=Person.nick_names, n=fn.count()).group_by("nick"),
        "subject-key": lambda: Person.select(person=Person.id, n=Person.friends.size()).group_by(
            "person"
        ),
        "type-key": lambda: Person.select(kind=Person.types(), n=fn.count()).group_by("kind"),
        "cast-key": lambda: Person.select(
            level=Person.first_pet.as_(Dog).guard_dog_level, n=fn.count()
        ).group_by("level"),
        "count-distinct": lambda: Person.select(
            hobby=Person.hobby, names=Person.name.count_distinct()
        ).group_by("hobby"),
        "size": lambda: Person.select(hobby=Person.hobby, friends=Person.friends.size()).group_by(
            "hobby"
        ),
        "min-max": lambda: Person.select(
            hobby=Person.hobby, first=Person.birth_date.min(), last=Person.birth_date.max()
        ).group_by("hobby"),
        "max": lambda: last_birth().group_by("hobby"),
        "arithmetic": lambda: Person.select(hobby=Person.hobby, n=(fn.count() + 1) * 2).group_by(
            "hobby"
        ),
        "having": lambda: hobby_groups().having(fn.count() > 1),
        "having-key": lambda: hobby_groups().having(Person.hobby != "Chess"),
        "having-size": lambda: (
            Person.select(hobby=Person.hobby, f=Person.friends.size())
            .group_by("hobby")
            .having(Person.friends.size() >= 2)
        ),
        "having-two": lambda: hobby_groups().having(fn.count() > 1).having(Person.hobby == "Chess"),
        "having-or": lambda: hobby_groups().having((fn.count() > 10) | (fn.count() == 1)),
        "having-names": lambda: hobby_groups().having(
            (fn.count() > 1)
            & (fn.count() >= 2)
            & (fn.count() < 9)
            & (fn.count() <= 8)
            & (fn.count() != 5)
            & (fn.count() == 6)
            & (fn.count() < 7)
            & (fn.count() <= 7)
        ),
        "having-date": lambda: (
            Person.select(friend=Person.best_friend, last=Person.birth_date.max())
            .group_by("friend")
            .having(Person.birth_date.max() > date(2000, 1, 1))
        ),
        "order": lambda: hobby_groups().order_by("n", descending=True),
        "order-list": lambda: hobby_groups().order_by("n", "hobby"),
        "paging": lambda: hobby_groups().limit(10).offset(20),
        "where": lambda: by_hobby().where(Person.name.is_defined()).group_by("hobby"),
        "graphs": lambda: hobby_groups().from_graphs("urn:graph:a"),
        "subjects": lambda: by_hobby().for_ids([entity.p1, entity.p2]).group_by("hobby"),
        "everything": lambda: (
            by_hobby()
            .where(Person.name.is_defined())
            .exclude(Employee)
            .from_graphs("urn:graph:a")
            .group_by("hobby")
            .having(fn.count() > 1)
            .order_by("n", descending=True)
            .limit(10)
            .offset(5)
        ),
        "everything-max": lambda: (
            last_birth()
            .where(Person.name.is_defined())
            .group_by("hobby")
            .having(Person.birth_date.max() < date(2020, 1, 1))
            .order_by("last")
            .limit(10)
        ),
        "having-relation": lambda: (
            Person.select(friend=Person.best_friend, n=fn.count())
            .group_by("friend")
            .having(lambda group: group.friend == entity.p2)
        ),
        "having-set": lambda: (
            Person.select(friend=Person.friends, n=fn.count())
            .group_by("friend")
            .having(lambda group: group.friend == entity.p2)
        ),
        "having-literals": lambda: (
            Person.select(nick=Person.nick_names, n=fn.count())
            .group_by("nick")
            .having(lambda group: group.nick != "Sem")
        ),
        "having-type": lambda: (
            Person.select(kind=Person.types(), n=fn.count())
            .group_by("kind")
            .having(lambda group: group.kind == field.Person)
        ),
        "having-class-relation": lambda: (
            Article.select(topic=Article.topics, n=fn.count())
            .group_by("topic")
            .having(lambda group: group.topic == field.Birds)
        ),
        "having-subject": lambda: (
            Person.select(person=Person.id, n=Person.friends.size())
            .group_by("person")
            .having(lambda group: group.person == entity.p1)
        ),
        "having-cast": lambda: (
            Person.select(level=Person.first_pet.as_(Dog).guard_dog_level, n=fn.count())
            .group_by("level")
            .having(lambda group: group.level > 1)
        ),
        "having-literal-or-node": lambda: (
            Notice.select(about=Notice.about, n=fn.count())
            .group_by("about")
            .having(lambda group: group.about == "x")
        ),
    },
)

refused(
    "group-by.refusals",
    {
        "no-keys": lambda: by_hobby().group_by(),
        "unknown-key": lambda: by_hobby().group_by("nope"),
        "list-form": lambda: Person.select(Person.hobby).group_by("hobby"),
        "field-not-key": lambda: Person.select(
            hobby=Person.hobby, name=Person.name, n=fn.count()
        ).group_by("hobby"),
        "aggregate-key": lambda: by_hobby().group_by("hobby", "n"),
        "computed-key": lambda: Person.select(len=Person.name.length(), n=fn.count()).group_by(
            "len"
        ),
        "subselect-field": lambda: Person.select(
            hobby=Person.hobby, f=Person.friends.select(name=Person.name)
        ).group_by("hobby"),
        "filtered-field": lambda: Person.select(
            x=Person.friends.where(Person.name == "Moa").name, n=fn.count()
        ).group_by("x"),
        "mixed-aggregate": lambda: Metric.select(
            c=Metric.count, x=Metric.score.max() + Metric.rating.abs()
        ).group_by("c"),
        "after-for": lambda: by_hobby().for_id(entity.p1).group_by("hobby"),
        "after-one": lambda: by_hobby().one().group_by("hobby"),
        "after-order": lambda: by_hobby().order_by(Person.name).group_by("hobby"),
        "after-preload": lambda: (
            by_hobby().preload(Person.best_friend, PersonCard).group_by("hobby")
        ),
        "aggregate-where": lambda: by_hobby().where(Person.friends.size() > 1).group_by("hobby"),
        "order-unknown": lambda: hobby_groups().order_by("nope"),
        "having-unknown": lambda: hobby_groups().having(Person.friends.size() > 1),
        "having-not-a-condition": lambda: hobby_groups().having(True),  # type: ignore[arg-type]
    },
)
