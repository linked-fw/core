"""Computed values."""

from typing import Any

from fixtures import entity
from fixtures.field_notes import Article
from fixtures.people import Dog, Metric, Person
from linked import fn
from linked.expressions import Predicate
from linked.select import Select

from . import cases, refused


def people(condition: Predicate) -> Select:
    return Person.select(Person.name).where(condition)


def person(**fields: Any) -> Select:
    return Person.select(**fields)


def metric(**fields: Any) -> Select:
    return Metric.select(**fields)


cases(
    "expr.aggregates",
    {
        "count-distinct": lambda: person(x=Person.hobby.count_distinct()),
        "count-distinct-relation": lambda: person(x=Person.best_friend.id.count_distinct()),
        "min": lambda: person(first=Person.nick_names.min()),
        "max": lambda: metric(best=Metric.scores.max()),
        "min-max": lambda: metric(low=Metric.scores.min(), high=Metric.scores.max()),
        "min-single": lambda: metric(x=Metric.score.min()),
        "subselect": lambda: Person.select(Person.friends.select(first=Person.nick_names.min())),
        "where": lambda: Metric.select(Metric.count).where(Metric.scores.max() > 10),
        "arithmetic": lambda: metric(spread=(Metric.scores.max() - Metric.scores.min()).round()),
        "arithmetic-all": lambda: metric(
            a=Metric.scores.max() + 1,
            b=Metric.scores.max() * 2,
            c=Metric.scores.max() / 2,
            d=Metric.scores.max().abs(),
            e=Metric.scores.max().ceil(),
            f=Metric.scores.max().floor(),
        ),
    },
)

cases(
    "expr.arithmetic",
    {
        "plus": lambda: metric(x=Metric.count + 1),
        "minus": lambda: metric(x=Metric.count - 1),
        "times": lambda: metric(x=Metric.count * 2.5),
        "divide": lambda: metric(x=Metric.count / 4),
        "abs": lambda: metric(x=abs(Metric.score)),
        "round": lambda: metric(x=Metric.score.round()),
        "ceil": lambda: metric(x=Metric.score.ceil()),
        "floor": lambda: metric(x=Metric.score.floor()),
        "power": lambda: metric(x=Metric.count**3),
        "power-one": lambda: metric(x=Metric.count**1),
        "power-of-computed": lambda: metric(x=(Metric.count + 1) ** 2),
        "chain": lambda: metric(x=(Metric.count + 10) * 2 - 1),
        "other-property": lambda: metric(x=Metric.score * Metric.rating),
        "nested-argument": lambda: metric(x=Metric.score * (Metric.rating + 1)),
        "nested-path": lambda: Article.select(x=Article.word_count + Article.author.name.length()),
    },
)
refused(
    "expr.arithmetic",
    {
        "power-zero": lambda: metric(x=Metric.count**0),
        "power-fraction": lambda: metric(x=Metric.count**1.5),  # type: ignore[operator]
        "power-large": lambda: metric(x=Metric.count**21),
    },
)

cases(
    "expr.compare",
    {
        "equals": lambda: person(isMoa=Person.name == "Moa"),
        "node-equals": lambda: person(isBest=Person.best_friend == entity.p3),
        "neq": lambda: metric(x=Metric.count != 1),
        "gt": lambda: metric(x=Metric.count > 1),
        "gte": lambda: metric(x=Metric.count >= 1),
        "lt": lambda: metric(x=Metric.count < 1),
        "lte": lambda: metric(x=Metric.count <= 1),
        "one-of": lambda: person(x=Person.hobby.in_(["Chess", "Go"])),
        "not-one-of": lambda: person(x=Person.hobby.not_in(["Chess"])),
        "and-or-not": lambda: person(
            x=~((Person.name == "Moa") & ((Person.hobby == "Go") | Person.is_real_person.is_(True)))
        ),
        "boolean-logic": lambda: person(
            x=Person.is_real_person & (Person.name == "Moa"), y=~Person.is_real_person
        ),
    },
)

cases(
    "expr.date",
    {
        "year": lambda: person(x=Person.birth_date.year),
        "month": lambda: person(x=Person.birth_date.month),
        "day": lambda: person(x=Person.birth_date.day),
        "hours": lambda: person(x=Person.birth_date.hour),
        "minutes": lambda: person(x=Person.birth_date.minute),
        "seconds": lambda: person(x=Person.birth_date.second),
        "timezone": lambda: person(x=Person.birth_date.timezone),
        "tz": lambda: person(x=Person.birth_date.tz),
        "date-property": lambda: metric(x=Metric.joined_on.year),
        "where": lambda: people(Person.birth_date.year >= 2000),
    },
)

cases(
    "expr.fields",
    {
        "unnamed": lambda: Person.select(Person.name.length()),
        "unnamed-list": lambda: Person.select(
            Person.name, Person.name.length(), Person.hobby.upper()
        ),
        "named": lambda: person(name=Person.name, len=Person.name.length()),
        "nested-path": lambda: person(x=Person.best_friend.name.upper()),
        "subselect": lambda: Person.select(
            Person.friends.select(name=Person.name, len=Person.name.length())
        ),
        "subselect-list": lambda: Person.select(
            Person.friends.select(Person.name, Person.name.length())
        ),
        "subselect-deep": lambda: Person.select(
            Person.friends.select(Person.best_friend.select(x=Person.name + "!"))
        ),
        "cast": lambda: person(x=Person.first_pet.as_(Dog).guard_dog_level + 1),
        "sort-cast": lambda: Person.select(Person.name).order_by(
            Person.first_pet.as_(Dog).guard_dog_level + 1
        ),
    },
)

cases(
    "expr.functions",
    {
        "now": lambda: person(name=Person.name, at=fn.now()),
        "now-where": lambda: people(Person.birth_date < fn.now()),
        "concat": lambda: person(
            x=fn.concat(Person.name.to_str(), " & ", Person.best_friend.name.upper())
        ),
        "first-defined": lambda: person(
            x=fn.coalesce(Person.hobby.to_str(), Person.name.to_str(), "Unknown")
        ),
        "if-then": lambda: person(x=fn.if_else(Person.name == "Moa", "yes", "no")),
        "if-then-nested": lambda: metric(
            x=fn.if_else(Metric.count > 10, Metric.count - 10, fn.if_else(Metric.count > 5, 1, 0))
        ),
        "if-then-where": lambda: people(
            fn.if_else(Person.name == "Quinn", "quinn", Person.hobby.to_str()) == "quinn"
        ),
        "not": lambda: person(x=~(Person.name == "Moa")),
        "count": lambda: person(n=fn.count()),
    },
)
refused(
    "expr.functions",
    {
        "concat-one": lambda: person(x=fn.concat(Person.name.to_str())),
        "first-defined-one": lambda: person(x=fn.coalesce(Person.name.to_str())),
    },
)

cases(
    "expr.hash",
    {
        "md5": lambda: person(x=Person.name.md5()),
        "sha256": lambda: person(x=Person.name.sha256()),
        "sha512": lambda: person(x=Person.name.sha512()),
    },
)

cases(
    "expr.null",
    {
        "defined": lambda: person(x=Person.hobby.is_defined()),
        "not-defined": lambda: person(x=Person.hobby.is_missing()),
        "relation-defined": lambda: person(
            x=Person.best_friend.is_defined(), y=Person.best_friend.is_missing()
        ),
        "default": lambda: person(x=Person.hobby.default("none")),
        "default-path": lambda: person(x=Person.hobby.default(Person.name)),
        "default-where": lambda: people(Person.hobby.default("none") == "none"),
    },
)

cases(
    "expr.string",
    {
        "concat": lambda: person(x=Person.name + " says hello"),
        "concat-many": lambda: person(x=Person.name.concat(" (", Person.hobby, ")")),
        "contains": lambda: people(Person.name.contains("em")),
        "starts-with": lambda: people(Person.name.startswith("S")),
        "ends-with": lambda: people(Person.name.endswith("y")),
        "contains-path": lambda: people(Person.name.contains(Person.hobby)),
        "substr": lambda: person(x=Person.name.substr(2)),
        "substr-length": lambda: person(x=Person.name.substr(2, 3)),
        "before": lambda: person(x=Person.name.before(" ")),
        "after": lambda: person(x=Person.name.after(" ")),
        "replace": lambda: person(x=Person.name.replace("a", "b")),
        "replace-flags": lambda: person(x=Person.name.replace("^A", "b", "i")),
        "replace-empty-flags": lambda: person(x=Person.name.replace("a", "b", "")),
        "matches": lambda: people(Person.name.matches("^S.*y$")),
        "matches-flags": lambda: people(Person.name.matches("^s", "ims")),
        "ucase": lambda: person(x=Person.name.upper()),
        "lcase": lambda: person(x=Person.name.lower()),
        "strlen": lambda: person(x=Person.name.length()),
        "encode-for-uri": lambda: person(x=Person.name.encode_for_uri()),
    },
)
refused(
    "expr.string",
    {
        "bad-flag": lambda: people(Person.name.matches("a", "g")),
        "bad-replace-flag": lambda: person(x=Person.name.replace("a", "b", "x")),
    },
)

cases(
    "expr.type",
    {
        "str": lambda: metric(x=Metric.count.to_str()),
        "str-node": lambda: person(x=Person.id.to_str(), y=Person.best_friend.id.to_str()),
        "iri": lambda: person(x=Person.name.to_iri()),
        "is-iri": lambda: person(
            x=Person.name.is_iri(), y=Person.id.is_iri(), z=Person.best_friend.id.is_iri()
        ),
        "is-blank": lambda: person(
            x=Person.name.is_blank(), y=Person.id.is_blank(), z=Person.best_friend.id.is_blank()
        ),
        "is-literal": lambda: person(x=Person.name.is_literal()),
        "is-numeric": lambda: metric(x=Metric.count.is_numeric()),
        "lang": lambda: person(x=Person.name.lang()),
        "datatype": lambda: metric(x=Metric.count.datatype()),
        "lang-where": lambda: people(Person.name.lang() == "en"),
    },
)

cases(
    "expr.where",
    {
        "length": lambda: people(Person.name.length() > 5),
        "equals": lambda: people(Person.name.lower() == "moa"),
        "right-side": lambda: people(Person.name == Person.hobby.upper()),
        "and-two": lambda: people((Person.name.length() > 5) & (Person.name.length() < 20)),
        "and-mixed": lambda: people((Person.name == "Bob") & (Person.name.length() > 3)),
        "or-mixed": lambda: people((Person.name.length() > 3) | (Person.name == "Bob")),
        "chain": lambda: people(Person.name.substr(1, 1).upper() == "S"),
        "nested": lambda: people(Person.best_friend.name.length() > 3),
        "not": lambda: people(~Person.name.contains("x")),
        "compare-computed": lambda: people(Person.name.length() > Person.hobby.length()),
    },
)
