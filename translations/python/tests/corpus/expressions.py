"""Computed values."""

from __future__ import annotations

from collections.abc import Callable

from fixtures import entity
from fixtures.field_notes import Article
from fixtures.people import Dog, Metric, Person
from linked import Expr
from linked.expressions import Predicate
from linked.results import Row
from linked.select import NamedFields, Select

from . import cases, refused


def people(condition: Callable[[type[Person]], Predicate]) -> Select[Person, Person]:
    return Person.select(lambda p: p.name).where(condition)


def person(fields: NamedFields[Person]) -> Select[Person, Row]:
    return Person.select(fields)


def metric(fields: NamedFields[Metric]) -> Select[Metric, Row]:
    return Metric.select(fields)


cases(
    "expr.aggregates",
    {
        "count-distinct": lambda: person(lambda p: {"x": p.hobby.count_distinct()}),
        "count-distinct-relation": lambda: person(
            lambda p: {"x": p.best_friend.id.count_distinct()}
        ),
        "min": lambda: person(lambda p: {"first": p.nick_names.min()}),
        "max": lambda: metric(lambda p: {"best": p.scores.max()}),
        "min-max": lambda: metric(lambda p: {"low": p.scores.min(), "high": p.scores.max()}),
        "min-single": lambda: metric(lambda p: {"x": p.score.min()}),
        "subselect": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"first": f.nick_names.min()})
        ),
        "where": lambda: Metric.select(lambda p: p.count).where(lambda p: p.scores.max().gt(10)),
        "arithmetic": lambda: metric(
            lambda p: {"spread": (p.scores.max() - p.scores.min()).round()}
        ),
        "arithmetic-all": lambda: metric(
            lambda p: {
                "a": p.scores.max() + 1,
                "b": p.scores.max() * 2,
                "c": p.scores.max() / 2,
                "d": p.scores.max().abs(),
                "e": p.scores.max().ceil(),
                "f": p.scores.max().floor(),
            }
        ),
    },
)

cases(
    "expr.arithmetic",
    {
        "plus": lambda: metric(lambda p: {"x": p.count + 1}),
        "minus": lambda: metric(lambda p: {"x": p.count - 1}),
        "times": lambda: metric(lambda p: {"x": p.count * 2.5}),
        "divide": lambda: metric(lambda p: {"x": p.count / 4}),
        "abs": lambda: metric(lambda p: {"x": abs(p.score)}),
        "round": lambda: metric(lambda p: {"x": p.score.round()}),
        "ceil": lambda: metric(lambda p: {"x": p.score.ceil()}),
        "floor": lambda: metric(lambda p: {"x": p.score.floor()}),
        "power": lambda: metric(lambda p: {"x": p.count**3}),
        "power-one": lambda: metric(lambda p: {"x": p.count**1}),
        "power-of-computed": lambda: metric(lambda p: {"x": (p.count + 1) ** 2}),
        "chain": lambda: metric(lambda p: {"x": (p.count + 10) * 2 - 1}),
        "other-property": lambda: metric(lambda p: {"x": p.score * p.rating}),
        "nested-argument": lambda: metric(lambda p: {"x": p.score * (p.rating + 1)}),
        "nested-path": lambda: Article.select(
            lambda p: {"x": p.word_count + p.author.name.strlen()}
        ),
    },
)
refused(
    "expr.arithmetic",
    {
        "power-zero": lambda: metric(lambda p: {"x": p.count**0}),
        "power-fraction": lambda: metric(lambda p: {"x": p.count**1.5}),  # type: ignore[operator]
        "power-large": lambda: metric(lambda p: {"x": p.count**21}),
    },
)

cases(
    "expr.compare",
    {
        "equals": lambda: person(lambda p: {"isMoa": p.name.equals("Moa")}),
        "node-equals": lambda: person(lambda p: {"isBest": p.best_friend.equals(entity.p3)}),
        "neq": lambda: metric(lambda p: {"x": p.count.not_equals(1)}),
        "gt": lambda: metric(lambda p: {"x": p.count.gt(1)}),
        "gte": lambda: metric(lambda p: {"x": p.count.gte(1)}),
        "lt": lambda: metric(lambda p: {"x": p.count.lt(1)}),
        "lte": lambda: metric(lambda p: {"x": p.count.lte(1)}),
        "one-of": lambda: person(lambda p: {"x": p.hobby.one_of(["Chess", "Go"])}),
        "not-one-of": lambda: person(lambda p: {"x": p.hobby.not_one_of(["Chess"])}),
        "and-or-not": lambda: person(
            lambda p: {
                "x": p.name.equals("Moa")
                .and_(p.hobby.equals("Go").or_(p.is_real_person.equals(True)))
                .not_()
            }
        ),
        "boolean-logic": lambda: person(
            lambda p: {
                "x": p.is_real_person.and_(p.name.equals("Moa")),
                "y": p.is_real_person.not_(),
            }
        ),
    },
)

cases(
    "expr.date",
    {
        "year": lambda: person(lambda p: {"x": p.birth_date.year()}),
        "month": lambda: person(lambda p: {"x": p.birth_date.month()}),
        "day": lambda: person(lambda p: {"x": p.birth_date.day()}),
        "hours": lambda: person(lambda p: {"x": p.birth_date.hours()}),
        "minutes": lambda: person(lambda p: {"x": p.birth_date.minutes()}),
        "seconds": lambda: person(lambda p: {"x": p.birth_date.seconds()}),
        "timezone": lambda: person(lambda p: {"x": p.birth_date.timezone()}),
        "tz": lambda: person(lambda p: {"x": p.birth_date.tz()}),
        "date-property": lambda: metric(lambda p: {"x": p.joined_on.year()}),
        "where": lambda: people(lambda p: p.birth_date.year().gte(2000)),
    },
)

cases(
    "expr.fields",
    {
        "unnamed": lambda: Person.select(lambda p: p.name.strlen()),
        "unnamed-list": lambda: Person.select(lambda p: [p.name, p.name.strlen(), p.hobby.ucase()]),
        "named": lambda: person(lambda p: {"name": p.name, "len": p.name.strlen()}),
        "nested-path": lambda: person(lambda p: {"x": p.best_friend.name.ucase()}),
        "subselect": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"name": f.name, "len": f.name.strlen()})
        ),
        "subselect-list": lambda: Person.select(
            lambda p: p.friends.select(lambda f: [f.name, f.name.strlen()])
        ),
        "subselect-deep": lambda: Person.select(
            lambda p: p.friends.select(
                lambda f: f.best_friend.select(lambda m: {"x": m.name + "!"})
            )
        ),
        "cast": lambda: person(lambda p: {"x": p.first_pet.as_(Dog).guard_dog_level + 1}),
        "sort-cast": lambda: Person.select(lambda p: p.name).order_by(
            lambda p: p.first_pet.as_(Dog).guard_dog_level + 1
        ),
        "update-cast": lambda: Person.update(
            lambda p: {"hobby": p.first_pet.as_(Dog).guard_dog_level.str()}
        ).for_(entity.p1),
        "size-argument": lambda: Article.select(
            lambda p: {"total": p.word_count + p.sections.size()}
        ),
    },
)

cases(
    "expr.functions",
    {
        "now": lambda: person(lambda p: {"name": p.name, "at": Expr.now()}),
        "now-where": lambda: people(lambda p: p.birth_date.lt(Expr.now())),
        "concat-properties": lambda: person(lambda p: {"x": Expr.concat(p.name, " ", p.hobby)}),
        "first-defined-size": lambda: person(
            lambda p: {"x": Expr.first_defined(p.friends.size(), 0)}
        ),
        "if-then-property": lambda: person(
            lambda p: {"x": Expr.if_then(p.is_real_person, p.name, p.hobby)}
        ),
        "not-property": lambda: people(lambda p: Expr.not_(p.is_real_person)),
        "computed-argument": lambda: person(lambda p: {"x": p.name.ucase().concat(p.hobby)}),
        "computed-argument-size": lambda: people(lambda p: p.name.strlen() > p.friends.size()),
        "relation-argument": lambda: person(
            lambda p: {"x": Expr.first_defined(p.best_friend, p.first_pet)}
        ),
        "concat": lambda: person(
            lambda p: {"x": Expr.concat(p.name.str(), " & ", p.best_friend.name.ucase())}
        ),
        "first-defined": lambda: person(
            lambda p: {"x": Expr.first_defined(p.hobby.str(), p.name.str(), "Unknown")}
        ),
        "if-then": lambda: person(lambda p: {"x": Expr.if_then(p.name.equals("Moa"), "yes", "no")}),
        "if-then-nested": lambda: metric(
            lambda p: {
                "x": Expr.if_then(p.count.gt(10), p.count - 10, Expr.if_then(p.count.gt(5), 1, 0))
            }
        ),
        "if-then-where": lambda: people(
            lambda p: Expr.if_then(p.name.equals("Quinn"), "quinn", p.hobby.str()).equals("quinn")
        ),
        "not": lambda: person(lambda p: {"x": p.name.equals("Moa").not_()}),
        "count": lambda: person(lambda p: {"n": Expr.count()}),
    },
)
refused(
    "expr.functions",
    {
        "concat-one": lambda: person(lambda p: {"x": Expr.concat(p.name.str())}),
        "first-defined-one": lambda: person(lambda p: {"x": Expr.first_defined(p.name.str())}),
    },
)

cases(
    "expr.hash",
    {
        "md5": lambda: person(lambda p: {"x": p.name.md5()}),
        "sha256": lambda: person(lambda p: {"x": p.name.sha256()}),
        "sha512": lambda: person(lambda p: {"x": p.name.sha512()}),
    },
)

cases(
    "expr.null",
    {
        "defined": lambda: person(lambda p: {"x": p.hobby.is_defined()}),
        "not-defined": lambda: person(lambda p: {"x": p.hobby.is_not_defined()}),
        "relation-defined": lambda: person(
            lambda p: {"x": p.best_friend.is_defined(), "y": p.best_friend.is_not_defined()}
        ),
        "default": lambda: person(lambda p: {"x": p.hobby.default_to("none")}),
        "default-path": lambda: person(lambda p: {"x": p.hobby.default_to(p.name)}),
        "default-where": lambda: people(lambda p: p.hobby.default_to("none").equals("none")),
    },
)

cases(
    "expr.string",
    {
        "concat": lambda: person(lambda p: {"x": p.name + " says hello"}),
        "concat-many": lambda: person(lambda p: {"x": p.name.concat(" (", p.hobby, ")")}),
        "contains": lambda: people(lambda p: p.name.contains("em")),
        "starts-with": lambda: people(lambda p: p.name.starts_with("S")),
        "ends-with": lambda: people(lambda p: p.name.ends_with("y")),
        "contains-path": lambda: people(lambda p: p.name.contains(p.hobby)),
        "substr": lambda: person(lambda p: {"x": p.name.substr(2)}),
        "substr-length": lambda: person(lambda p: {"x": p.name.substr(2, 3)}),
        "before": lambda: person(lambda p: {"x": p.name.before(" ")}),
        "after": lambda: person(lambda p: {"x": p.name.after(" ")}),
        "replace": lambda: person(lambda p: {"x": p.name.replace("a", "b")}),
        "replace-flags": lambda: person(lambda p: {"x": p.name.replace("^A", "b", "i")}),
        "replace-empty-flags": lambda: person(lambda p: {"x": p.name.replace("a", "b", "")}),
        "matches": lambda: people(lambda p: p.name.matches("^S.*y$")),
        "matches-flags": lambda: people(lambda p: p.name.matches("^s", "ims")),
        "ucase": lambda: person(lambda p: {"x": p.name.ucase()}),
        "lcase": lambda: person(lambda p: {"x": p.name.lcase()}),
        "strlen": lambda: person(lambda p: {"x": p.name.strlen()}),
        "encode-for-uri": lambda: person(lambda p: {"x": p.name.encode_for_uri()}),
    },
)
refused(
    "expr.string",
    {
        "bad-flag": lambda: people(lambda p: p.name.matches("a", "g")),
        "bad-replace-flag": lambda: person(lambda p: {"x": p.name.replace("a", "b", "x")}),
    },
)

cases(
    "expr.type",
    {
        "str": lambda: metric(lambda p: {"x": p.count.str()}),
        "str-node": lambda: person(lambda p: {"x": p.id.str(), "y": p.best_friend.id.str()}),
        "iri": lambda: person(lambda p: {"x": p.name.iri()}),
        "is-iri": lambda: person(
            lambda p: {"x": p.name.is_iri(), "y": p.id.is_iri(), "z": p.best_friend.id.is_iri()}
        ),
        "is-blank": lambda: person(
            lambda p: {
                "x": p.name.is_blank(),
                "y": p.id.is_blank(),
                "z": p.best_friend.id.is_blank(),
            }
        ),
        "is-literal": lambda: person(lambda p: {"x": p.name.is_literal()}),
        "is-numeric": lambda: metric(lambda p: {"x": p.count.is_numeric()}),
        "lang": lambda: person(lambda p: {"x": p.name.lang()}),
        "datatype": lambda: metric(lambda p: {"x": p.count.datatype()}),
        "lang-where": lambda: people(lambda p: p.name.lang().equals("en")),
    },
)

cases(
    "expr.where",
    {
        "length": lambda: people(lambda p: p.name.strlen().gt(5)),
        "equals": lambda: people(lambda p: p.name.lcase().equals("moa")),
        "right-side": lambda: people(lambda p: p.name.equals(p.hobby.ucase())),
        "and-two": lambda: people(lambda p: p.name.strlen().gt(5).and_(p.name.strlen().lt(20))),
        "and-mixed": lambda: people(lambda p: p.name.equals("Bob").and_(p.name.strlen().gt(3))),
        "or-mixed": lambda: people(lambda p: p.name.strlen().gt(3).or_(p.name.equals("Bob"))),
        "chain": lambda: people(lambda p: p.name.substr(1, 1).ucase().equals("S")),
        "nested": lambda: people(lambda p: p.best_friend.name.strlen().gt(3)),
        "not": lambda: people(lambda p: p.name.contains("x").not_()),
        "compare-computed": lambda: people(lambda p: p.name.strlen().gt(p.hobby.strlen())),
    },
)
