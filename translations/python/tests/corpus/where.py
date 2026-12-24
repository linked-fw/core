"""Conditions."""

from datetime import UTC, date, datetime

from fixtures import entity
from fixtures.field_notes import Article, Notice, PressReleaseShape, Topic, field
from fixtures.path_node import PathNode
from fixtures.people import Dog, Employee, Metric, Person, Pet
from linked import Shape
from linked.expressions import Predicate
from linked.select import Select

from . import cases, refused, turned_around


def people(condition: Predicate) -> Select:
    return Person.select(Person.name).where(condition)


def metrics(condition: Predicate) -> Select:
    return Metric.select(Metric.count).where(condition)


def notices(condition: Predicate) -> Select:
    return Notice.select(Notice.digits).where(condition)


cases(
    "where.compare",
    {
        "neq": lambda: metrics(Metric.count != 1),
        "not-equals": lambda: metrics(Metric.count != 1),
        "neq-string": lambda: people(Person.name != "Alice"),
        "neq-boolean": lambda: people(Person.is_real_person != True),  # noqa: E712
        "gt": lambda: metrics(Metric.count > 1),
        "greater-than": lambda: metrics(Metric.count > 1),
        "gte": lambda: metrics(Metric.count >= 1),
        "greater-than-or-equal": lambda: metrics(Metric.count >= 1),
        "lt": lambda: metrics(Metric.count < 1),
        "less-than": lambda: metrics(Metric.count < 1),
        "lte": lambda: metrics(Metric.count <= 1),
        "less-than-or-equal": lambda: metrics(Metric.count <= 1),
        "date": lambda: people(Person.birth_date > date(2000, 1, 1)),
        "date-gte": lambda: people(Person.birth_date >= date(2000, 1, 1)),
        "string": lambda: people(Person.name < "M"),
        "string-lte": lambda: people(Person.name <= "M"),
        "string-gt": lambda: people(Person.name > "M"),
        "string-gte": lambda: people(Person.name >= "M"),
        "path": lambda: metrics(Metric.score > Metric.rating),
        "nested": lambda: people(Person.best_friend.birth_date <= date(2000, 1, 1)),
        "range": lambda: metrics((Metric.count >= 1) & (Metric.count < 10)),
    },
)

cases(
    "where.equals",
    {
        "string": lambda: people(Person.name == "Semmy"),
        "integer": lambda: metrics(Metric.count == 42),
        "decimal": lambda: Metric.select(Metric.score).where(Metric.score == 1.5),
        "boolean": lambda: people(Person.is_real_person.is_(True)),
        "boolean-false": lambda: people(Person.is_real_person.is_(False)),
        "date-time": lambda: people(
            Person.birth_date == datetime(1990, 5, 17, 8, 30, 15, 250_000, tzinfo=UTC)
        ),
        "date": lambda: metrics(Metric.joined_on == date(2020, 6, 15)),
        "node": lambda: people(Person.best_friend == entity.p3),
        "subject": lambda: people(Person.id == entity.p1),
        "nested": lambda: people(Person.best_friend.name == "Moa"),
        "nested-node": lambda: people(Person.best_friend.best_friend == entity.p3),
        "empty-string": lambda: people(Person.name == ""),
        "path": lambda: people(Person.name == Person.hobby),
        "path-nested": lambda: people(Person.name == Person.best_friend.name),
        "eq": lambda: metrics(Metric.count == 42),
        "complex-path": lambda: PathNode.select(PathNode.friend_name).where(
            PathNode.friend_name == "Bea"
        ),
        "cast": lambda: people(Person.first_pet.as_(Dog).guard_dog_level == 3),
        "literal-by-node-kind": lambda: notices(Notice.subtitle == "x"),
        "literal-by-node-kind-number": lambda: notices(Notice.subtitle == 3),
        "literal-by-node-kind-set": lambda: notices(Notice.remarks == "x"),
        "date-with-time": lambda: metrics(
            Metric.joined_on == datetime(2024, 12, 31, 14, 30, tzinfo=UTC)
        ),
    },
)
refused(
    "where.equals",
    {"node-invalid": lambda: people(Person.best_friend == "p3")},  # type: ignore[arg-type]
)

cases(
    "where.logic",
    {
        "and": lambda: people((Person.name == "Moa") & (Person.hobby == "Jogging")),
        "and-operators": lambda: metrics((Metric.count > 1) & (Metric.rating <= 4.5)),
        "and-same-key": lambda: people((Person.name == "Moa") & (Person.name != "Jinx")),
        "and-three": lambda: people(
            (Person.name == "Moa") & (Person.hobby == "Go") & Person.is_real_person.is_(True)
        ),
        "and-four": lambda: people(
            (Person.name == "Moa")
            & (Person.hobby == "Go")
            & Person.is_real_person.is_(True)
            & (Person.best_friend == entity.p1)
        ),
        "and-right-nested": lambda: people(
            (Person.name == "Moa") & ((Person.hobby == "Go") & Person.is_real_person.is_(True))
        ),
        "and-pairs": lambda: people(
            ((Person.name == "Moa") & (Person.hobby == "Go"))
            & ((Person.best_friend.name == "Jinx") & Person.is_real_person.is_(True))
        ),
        "or": lambda: people((Person.name == "Moa") | (Person.hobby == "Jogging")),
        "or-three": lambda: people(
            (Person.name == "Moa") | (Person.name == "Jinx") | (Person.name == "Quinn")
        ),
        "or-then-and": lambda: people(
            ((Person.name == "Jinx") | (Person.hobby == "Go")) & Person.is_real_person.is_(True)
        ),
        "or-of-ands": lambda: people(
            (Person.name == "Jinx") & (Person.hobby == "Go")
            | (Person.name == "Moa") & (Person.hobby == "Chess")
        ),
        "not": lambda: people(~(Person.name == "Moa")),
        "not-function": lambda: people(~(Person.name == "Moa")),
        "not-and": lambda: people(~((Person.name == "Moa") & (Person.hobby == "Go"))),
        "not-or": lambda: people(~((Person.name == "Moa") | (Person.hobby == "Go"))),
        "not-inside-and": lambda: people((Person.name == "Moa") & ~(Person.hobby == "Go")),
        "or-inside-and": lambda: people(
            (Person.name == "Moa") & ((Person.hobby == "Go") | (Person.hobby == "Chess"))
        ),
        "double-not": lambda: people(~~(Person.name == "Moa")),
        "boolean-property": lambda: people(Person.is_real_person & (Person.name == "Moa")),
        "boolean-property-not": lambda: people(~Person.is_real_person),
        "boolean-property-or": lambda: people(Person.is_real_person | (Person.name == "Moa")),
    },
)

cases(
    "where.one-of",
    {
        "strings": lambda: people(Person.hobby.in_(["Chess", "Go"])),
        "node-paths": lambda: people(Person.best_friend.in_([Person.first_pet, Person.id])),
        "not-strings": lambda: people(Person.hobby.not_in(["Golf"])),
        "numbers": lambda: metrics(Metric.count.in_([1, 2, 3.5])),
        "dates": lambda: people(Person.birth_date.in_([date(2000, 1, 1), date(2001, 1, 1)])),
        "nodes": lambda: people(Person.best_friend.in_([entity.p1, entity.p2])),
        "not-nodes": lambda: people(Person.best_friend.not_in([entity.p1])),
        "subject": lambda: people(Person.id.in_([entity.p1, entity.p2])),
        "subject-not": lambda: people(Person.id.not_in([entity.p1])),
        "computed-members": lambda: people(Person.name.in_([Person.hobby.to_str(), "Moa"])),
        "empty": lambda: people(Person.hobby.in_([])),
        "computed": lambda: people(Person.name.lower().in_(["moa", "jinx"])),
        "computed-not": lambda: people(Person.name.lower().not_in(["moa"])),
        "negated": lambda: people(~Person.hobby.in_(["Chess"])),
        "nodes-and-literals": lambda: notices(Notice.about.in_(["x", field.About])),
    },
)

cases(
    "where.existence",
    {
        "defined": lambda: people(Person.hobby.is_defined()),
        "not-defined": lambda: people(Person.hobby.is_missing()),
        "relation": lambda: people(Person.best_friend.is_defined()),
        "relation-not": lambda: people(Person.best_friend.is_missing()),
        "nested": lambda: people(Person.best_friend.hobby.is_defined()),
        "and": lambda: people(Person.hobby.is_defined() & (Person.name == "Moa")),
        "or": lambda: people(Person.hobby.is_missing() | (Person.hobby == "Chess")),
    },
)

cases(
    "where.size",
    {
        "equals": lambda: people(Person.friends.size() == 2),
        "eq": lambda: people(Person.friends.size() == 2),
        "neq": lambda: people(Person.friends.size() != 2),
        "not-equals": lambda: people(Person.friends.size() != 2),
        "gt": lambda: people(Person.friends.size() > 2),
        "greater-than": lambda: people(Person.friends.size() > 2),
        "gte": lambda: people(Person.friends.size() >= 2),
        "greater-than-or-equal": lambda: people(Person.friends.size() >= 2),
        "lt": lambda: people(Person.friends.size() < 2),
        "less-than": lambda: people(Person.friends.size() < 2),
        "lte": lambda: people(Person.friends.size() <= 2),
        "less-than-or-equal": lambda: people(Person.friends.size() <= 2),
        "literal": lambda: people(Person.nick_names.size() > 0),
        "nested": lambda: people(Person.best_friend.friends.size() > 1),
        "in-quantifier": lambda: people(Person.friends.any(Person.friends.size() > 1)),
        "and": lambda: people((Person.friends.size() > 1) & (Person.name == "Moa")),
    },
)

cases(
    "where.quantifiers",
    {
        "some": lambda: people(Person.friends.any(Person.name == "Moa")),
        "untyped-relation": lambda: Article.select(Article.title).where(
            Article.sources.any(Shape.label == "Archive")  # type: ignore[attr-defined]
        ),
        "untyped-relation-none": lambda: Article.select(Article.title).where(
            Article.sources.none(Shape.label == "Archive")  # type: ignore[attr-defined]
        ),
        "every": lambda: people(Person.friends.all(Person.name == "Moa")),
        "none": lambda: people(Person.friends.none(Person.hobby == "Chess")),
        "some-and": lambda: people(
            Person.friends.any((Person.name == "Moa") & (Person.hobby == "Go"))
        ),
        "every-or": lambda: people(
            Person.friends.all((Person.name == "Moa") | (Person.name == "Jinx"))
        ),
        "nested-path": lambda: people(Person.best_friend.friends.any(Person.name == "Moa")),
        "set-of-set": lambda: people(Person.friends.friends.any(Person.name == "Moa")),
        "member-path": lambda: people(Person.friends.any(Person.best_friend.name == "Moa")),
        "member-itself": lambda: people(Person.friends.any(Person.id == entity.p2)),
        "member-one-of": lambda: people(Person.friends.any(Person.id.in_([entity.p2, entity.p3]))),
        "member-defined": lambda: people(Person.friends.all(Person.hobby.is_defined())),
        "comparison": lambda: people(Person.friends.any(Person.birth_date < date(2000, 1, 1))),
        "outer-path": lambda: people(Person.friends.any(Person.name == Person.best_friend.name)),
        "two-of-the-member": lambda: people(
            Person.friends.any((Person.name == "Moa") & (Person.name == Person.hobby))
        ),
        "some-not": lambda: people(~Person.friends.any(Person.hobby == "Chess")),
        "none-not": lambda: people(~Person.friends.none(Person.hobby == "Chess")),
        "every-not": lambda: people(~Person.friends.all(Person.hobby == "Chess")),
        "some-of-not": lambda: people(Person.friends.any(~(Person.hobby == "Chess"))),
        "none-of-not": lambda: people(Person.friends.none(~(Person.hobby == "Chess"))),
        "every-of-not": lambda: people(Person.friends.all(~(Person.hobby == "Chess"))),
        "in-expression": lambda: people(Person.friends.any(Person.name.length() > 3)),
    },
)
refused(
    "where.quantifiers",
    {"not-a-condition": lambda: people(Person.friends.any(Person.name))},  # type: ignore[arg-type]
)

cases(
    "where.quantifier-logic",
    {
        "and-condition": lambda: people(
            Person.friends.any(Person.name == "Jinx") & (Person.name == "Semmy")
        ),
        "or-condition": lambda: people(
            Person.friends.any(Person.name == "Jinx") | (Person.name == "Semmy")
        ),
        "and-quantifier": lambda: people(
            Person.friends.any(Person.name == "Jinx") & Person.pets.none(Pet.id.is_blank())
        ),
        "and-same-relation": lambda: people(
            Person.friends.any(Person.name == "Jinx") & Person.friends.any(Person.name == "Moa")
        ),
        "or-quantifier": lambda: people(
            Person.friends.any(Person.name == "Jinx") | Person.friends.all(Person.name == "Moa")
        ),
        "chain-and": lambda: people(
            Person.friends.any(Person.name == "Jinx")
            & (Person.name == "Semmy")
            & (Person.hobby == "Go")
        ),
        "chain-mixed": lambda: people(
            (
                Person.friends.any(Person.name == "Jinx") & (Person.name == "Semmy")
                | (Person.hobby == "Go")
            )
            & Person.pets.any(Pet.id.is_iri())
        ),
        "and-pair": lambda: people(
            Person.friends.any(Person.name == "Jinx")
            & ((Person.name == "Semmy") & (Person.hobby == "Go"))
        ),
        "and-chain": lambda: people(
            Person.friends.any(Person.name == "Jinx")
            & (Person.pets.any(Pet.id.is_iri()) | (Person.name == "Semmy"))
        ),
        "and-computed": lambda: people(
            Person.friends.any(Person.name == "Jinx") & (Person.name.length() > 3)
        ),
        "not-and": lambda: people(
            ~(Person.friends.any(Person.name == "Jinx") & (Person.name == "Semmy"))
        ),
        "not-or": lambda: people(
            ~(Person.friends.none(Person.name == "Jinx") | (Person.name == "Semmy"))
        ),
        "not-chain-quantifiers": lambda: people(
            ~(Person.friends.any(Person.name == "Jinx") & Person.pets.all(Pet.id.is_iri()))
        ),
        "not-unwraps": lambda: people(
            ~(Person.friends.any(Person.name == "Jinx") & ~(Person.name == "Semmy"))
        ),
        "not-chain-three": lambda: people(
            ~(
                Person.friends.any(Person.name == "Jinx") & (Person.name == "Semmy")
                | (Person.hobby == "Go")
            )
        ),
        "not-twice": lambda: people(
            ~~(Person.friends.any(Person.name == "Jinx") & (Person.name == "Semmy"))
        ),
    },
)
turned_around(
    "where.quantifier-logic",
    {
        "condition-first": (
            "and-condition",
            lambda: people((Person.name == "Semmy") & Person.friends.any(Person.name == "Jinx")),
        ),
        "condition-first-or": (
            "or-condition",
            lambda: people((Person.name == "Semmy") | Person.friends.any(Person.name == "Jinx")),
        ),
    },
)

cases(
    "where.quantifier-nesting",
    {
        "some-some": lambda: people(Person.friends.any(Person.friends.any(Person.name == "Moa"))),
        "some-none": lambda: people(Person.friends.any(Person.friends.none(Person.name == "Moa"))),
        "some-every": lambda: people(Person.friends.any(Person.friends.all(Person.name == "Moa"))),
        "every-some": lambda: people(Person.friends.all(Person.friends.any(Person.name == "Moa"))),
        "every-none": lambda: people(Person.friends.all(Person.friends.none(Person.name == "Moa"))),
        "every-every": lambda: people(Person.friends.all(Person.friends.all(Person.name == "Moa"))),
        "none-some": lambda: people(Person.friends.none(Person.friends.any(Person.name == "Moa"))),
        "none-none": lambda: people(Person.friends.none(Person.friends.none(Person.name == "Moa"))),
        "none-every": lambda: people(Person.friends.none(Person.friends.all(Person.name == "Moa"))),
        "three": lambda: people(
            Person.friends.any(Person.friends.any(Person.pets.any(Pet.id.is_iri())))
        ),
        "chain-inside": lambda: people(
            Person.friends.any(Person.friends.any(Person.name == "Moa") & (Person.name == "Jinx"))
        ),
        "chain-inside-every": lambda: people(
            Person.friends.all(Person.friends.any(Person.name == "Moa") | (Person.name == "Jinx"))
        ),
        "chain-inside-none": lambda: people(
            Person.friends.none(Person.friends.any(Person.name == "Moa") & (Person.name == "Jinx"))
        ),
    },
)

cases(
    "where.implicit-some",
    {
        "untyped-relation": lambda: Article.select(Article.title).where(
            Article.sources == field.Archive
        ),
        "literal-set": lambda: people(Person.nick_names == "Sem"),
        "through-relation": lambda: people(Person.friends.name == "Moa"),
        "through-two": lambda: people(Person.friends.friends.name == "Moa"),
        "relation-set": lambda: people(Person.friends == entity.p2),
        "relation-set-not": lambda: people(Person.friends != entity.p2),
        "nested-relation-set": lambda: people(Person.best_friend.friends == entity.p2),
    },
)

cases(
    "where.special-labels",
    {
        "type": lambda: people(Person.label == "Moa"),
        "type-property": lambda: people(Person.type == field.Topic),
        "count-property": lambda: metrics((Metric.count > 1) & (Metric.score > 1)),
    },
)

cases(
    "where.terms",
    {
        "subject-iri": lambda: people(Person.id.is_iri()),
        "subject-blank": lambda: people(Person.id.is_blank()),
        "relation-iri": lambda: people(Person.best_friend.id.is_iri()),
        "relation-blank": lambda: people(Person.best_friend.id.is_blank()),
        "not": lambda: people(~Person.id.is_iri()),
        "string-of-node": lambda: people(Person.id.to_str().startswith("https://")),
        "string-of-relation": lambda: people(Person.best_friend.id.to_str().contains("p2")),
    },
)

cases(
    "where.cast",
    {
        "path": lambda: people(Person.pets.as_(Dog).guard_dog_level == 2),
        "quantifier": lambda: people(Person.pets.as_(Dog).any(Dog.guard_dog_level > 2)),
        "quantifier-every": lambda: people(Person.pets.as_(Dog).all(Dog.guard_dog_level == 2)),
        "quantifier-none": lambda: people(Person.pets.as_(Dog).none(Dog.guard_dog_level == 2)),
        "same-shape": lambda: people(Person.pets.as_(Pet).any(Pet.id.is_iri())),
        "nested-quantifier": lambda: people(
            Person.friends.any(Person.pets.as_(Dog).any(Dog.guard_dog_level > 2))
        ),
        "inside-quantifier": lambda: people(
            Person.friends.any(Person.first_pet.as_(Dog).guard_dog_level > 2)
        ),
        "employee": lambda: Person.select(
            Person.friends.as_(Employee).where(Employee.department == "Sales").name
        ),
        "merged": lambda: people(
            (Person.first_pet.as_(Dog).guard_dog_level > 2) & (Person.name == "Moa")
        ),
        "two-segments": lambda: people(
            Person.best_friend.as_(Employee).first_pet.as_(Dog).guard_dog_level > 2
        ),
        "unshaped-relation": lambda: Article.select(Article.title).where(
            Article.license.as_(Topic).name == "CC0"
        ),
        "computed": lambda: people(Person.first_pet.as_(Dog).guard_dog_level + 1 > 2),
        "declaring-shape": lambda: notices(Notice.entries.as_(PressReleaseShape).status == "draft"),
        "quantifier-target": lambda: notices(
            Notice.entries.as_(PressReleaseShape).any(PressReleaseShape.status == "draft")
        ),
    },
)
