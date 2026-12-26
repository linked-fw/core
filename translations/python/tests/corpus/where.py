"""Conditions."""

from collections.abc import Callable
from datetime import UTC, date, datetime

from fixtures import entity
from fixtures.field_notes import Article, Notice, PressReleaseShape, Topic, field
from fixtures.path_node import PathNode
from fixtures.people import Dog, Employee, Metric, Person, Pet
from linked import Expr
from linked.expressions import Predicate
from linked.select import Select

from . import cases, refused, turned_around


def people(condition: Callable[[type[Person]], Predicate]) -> Select[Person, Person]:
    return Person.select(lambda p: p.name).where(condition)


def articles(condition: Callable[[type[Article]], Predicate]) -> Select[Article, Article]:
    return Article.select(lambda a: a.title).where(condition)


def metrics(condition: Callable[[type[Metric]], Predicate]) -> Select[Metric, Metric]:
    return Metric.select(lambda p: p.count).where(condition)


def notices(condition: Callable[[type[Notice]], Predicate]) -> Select[Notice, Notice]:
    return Notice.select(lambda p: p.digits).where(condition)


def chess_friends(person: type[Person]) -> type[Person]:
    return person.friends.where(lambda f: f.hobby.equals("Chess"))


def moa_far_inside(person: type[Person]) -> Predicate:
    moa = person.name.equals("Moa")
    return person.friends.some(
        lambda f: f.friends.some(lambda g: g.hobby.equals("Chess").and_(moa))
    )


cases(
    "where.compare",
    {
        "neq": lambda: metrics(lambda p: p.count.not_equals(1)),
        "not-equals": lambda: metrics(lambda p: p.count.not_equals(1)),
        "neq-string": lambda: people(lambda p: p.name.not_equals("Alice")),
        "neq-boolean": lambda: people(lambda p: p.is_real_person.not_equals(True)),
        "gt": lambda: metrics(lambda p: p.count.gt(1)),
        "greater-than": lambda: metrics(lambda p: p.count.gt(1)),
        "gte": lambda: metrics(lambda p: p.count.gte(1)),
        "greater-than-or-equal": lambda: metrics(lambda p: p.count.gte(1)),
        "lt": lambda: metrics(lambda p: p.count.lt(1)),
        "less-than": lambda: metrics(lambda p: p.count.lt(1)),
        "lte": lambda: metrics(lambda p: p.count.lte(1)),
        "less-than-or-equal": lambda: metrics(lambda p: p.count.lte(1)),
        "date": lambda: people(lambda p: p.birth_date.gt(date(2000, 1, 1))),
        "date-gte": lambda: people(lambda p: p.birth_date.gte(date(2000, 1, 1))),
        "string": lambda: people(lambda p: p.name.lt("M")),
        "string-lte": lambda: people(lambda p: p.name.lte("M")),
        "string-gt": lambda: people(lambda p: p.name.gt("M")),
        "string-gte": lambda: people(lambda p: p.name.gte("M")),
        "path": lambda: metrics(lambda p: p.score.gt(p.rating)),
        "nested": lambda: people(lambda p: p.best_friend.birth_date.lte(date(2000, 1, 1))),
        "range": lambda: metrics(lambda p: p.count.gte(1).and_(p.count.lt(10))),
    },
)

cases(
    "where.equals",
    {
        "string": lambda: people(lambda p: p.name.equals("Semmy")),
        "integer": lambda: metrics(lambda p: p.count.equals(42)),
        "decimal": lambda: Metric.select(lambda p: p.score).where(lambda p: p.score.equals(1.5)),
        "boolean": lambda: people(lambda p: p.is_real_person.equals(True)),
        "boolean-false": lambda: people(lambda p: p.is_real_person.equals(False)),
        "date-time": lambda: people(
            lambda p: p.birth_date.equals(datetime(1990, 5, 17, 8, 30, 15, 250000, tzinfo=UTC))
        ),
        "date": lambda: metrics(lambda p: p.joined_on.equals(date(2020, 6, 15))),
        "node": lambda: people(lambda p: p.best_friend.equals(entity.p3)),
        "subject": lambda: people(lambda p: p.id.equals(entity.p1)),
        "nested": lambda: people(lambda p: p.best_friend.name.equals("Moa")),
        "nested-node": lambda: people(lambda p: p.best_friend.best_friend.equals(entity.p3)),
        "empty-string": lambda: people(lambda p: p.name.equals("")),
        "path": lambda: people(lambda p: p.name.equals(p.hobby)),
        "path-nested": lambda: people(lambda p: p.name.equals(p.best_friend.name)),
        "eq": lambda: metrics(lambda p: p.count.equals(42)),
        "complex-path": lambda: PathNode.select(lambda p: p.friend_name).where(
            lambda p: p.friend_name.equals("Bea")
        ),
        "cast": lambda: people(lambda p: p.first_pet.as_(Dog).guard_dog_level.equals(3)),
        "literal-by-node-kind": lambda: notices(lambda p: p.subtitle.equals("x")),
        "literal-by-node-kind-number": lambda: notices(lambda p: p.subtitle.equals(3)),
        "literal-by-node-kind-set": lambda: notices(lambda p: p.remarks.equals("x")),
        "date-with-time": lambda: metrics(
            lambda p: p.joined_on.equals(datetime(2024, 12, 31, 14, 30, tzinfo=UTC))
        ),
    },
)
refused(
    "where.equals",
    {"node-invalid": lambda: people(lambda p: p.best_friend.equals("p3"))},  # type: ignore[arg-type]
)

cases(
    "where.logic",
    {
        "and": lambda: people(lambda p: p.name.equals("Moa").and_(p.hobby.equals("Jogging"))),
        "and-operators": lambda: metrics(lambda p: p.count.gt(1).and_(p.rating.lte(4.5))),
        "and-same-key": lambda: people(
            lambda p: p.name.equals("Moa").and_(p.name.not_equals("Jinx"))
        ),
        "and-three": lambda: people(
            lambda p: (
                p.name.equals("Moa").and_(p.hobby.equals("Go")).and_(p.is_real_person.equals(True))
            )
        ),
        "and-four": lambda: people(
            lambda p: (
                p.name.equals("Moa")
                .and_(p.hobby.equals("Go"))
                .and_(p.is_real_person.equals(True))
                .and_(p.best_friend.equals(entity.p1))
            )
        ),
        "and-right-nested": lambda: people(
            lambda p: p.name.equals("Moa").and_(
                p.hobby.equals("Go").and_(p.is_real_person.equals(True))
            )
        ),
        "and-pairs": lambda: people(
            lambda p: (
                p.name.equals("Moa")
                .and_(p.hobby.equals("Go"))
                .and_(p.best_friend.name.equals("Jinx").and_(p.is_real_person.equals(True)))
            )
        ),
        "or": lambda: people(lambda p: p.name.equals("Moa").or_(p.hobby.equals("Jogging"))),
        "or-three": lambda: people(
            lambda p: p.name.equals("Moa").or_(p.name.equals("Jinx")).or_(p.name.equals("Quinn"))
        ),
        "or-then-and": lambda: people(
            lambda p: (
                p.name.equals("Jinx").or_(p.hobby.equals("Go")).and_(p.is_real_person.equals(True))
            )
        ),
        "or-of-ands": lambda: people(
            lambda p: (
                p.name.equals("Jinx")
                .and_(p.hobby.equals("Go"))
                .or_(p.name.equals("Moa").and_(p.hobby.equals("Chess")))
            )
        ),
        "not": lambda: people(lambda p: p.name.equals("Moa").not_()),
        "not-function": lambda: people(lambda p: p.name.equals("Moa").not_()),
        "not-and": lambda: people(lambda p: p.name.equals("Moa").and_(p.hobby.equals("Go")).not_()),
        "not-or": lambda: people(lambda p: p.name.equals("Moa").or_(p.hobby.equals("Go")).not_()),
        "not-inside-and": lambda: people(
            lambda p: p.name.equals("Moa").and_(p.hobby.equals("Go").not_())
        ),
        "or-inside-and": lambda: people(
            lambda p: p.name.equals("Moa").and_(p.hobby.equals("Go").or_(p.hobby.equals("Chess")))
        ),
        "double-not": lambda: people(lambda p: p.name.equals("Moa").not_().not_()),
        "several-not": lambda: people(lambda p: p.friends.name.equals("Moa").not_()),
        "several-some-neq": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.not_equals("Moa"))
        ),
        "several-literals-not": lambda: people(lambda p: p.nick_names.equals("S").not_()),
        "several-double-not": lambda: people(lambda p: p.nick_names.equals("S").not_().not_()),
        "several-not-or": lambda: people(
            lambda p: p.nick_names.equals("S").or_(p.name.equals("Moa")).not_()
        ),
        "several-not-field": lambda: Person.select(lambda p: p.nick_names).where(
            lambda p: p.nick_names.equals("X").not_()
        ),
        "boolean-property": lambda: people(lambda p: p.is_real_person.and_(p.name.equals("Moa"))),
        "boolean-property-not": lambda: people(lambda p: p.is_real_person.not_()),
        "boolean-property-or": lambda: people(lambda p: p.is_real_person.or_(p.name.equals("Moa"))),
        "boolean-property-nested": lambda: people(
            lambda p: p.is_real_person.and_(p.name.equals("Semmy")).or_(
                p.hobby.equals("Chess").and_(p.name.equals("Jinx"))
            )
        ),
        "boolean-property-not-and": lambda: people(
            lambda p: p.name.equals("Moa").and_(p.is_real_person.not_())
        ),
        "boolean-property-alone": lambda: people(lambda p: p.is_real_person),
        "boolean-property-last": lambda: people(
            lambda p: p.name.equals("Moa").and_(p.is_real_person)
        ),
        "boolean-property-last-or": lambda: people(
            lambda p: p.name.equals("Moa").or_(p.is_real_person)
        ),
        "boolean-property-both": lambda: articles(lambda a: a.published.and_(a.published.not_())),
        "boolean-property-path": lambda: people(lambda p: p.best_friend.is_real_person),
        # A text by its type here, though the property states no datatype.
        "untyped-property": lambda: articles(
            lambda a: a.title.equals("Dikes").and_(a.legacy_id)  # type: ignore[call-overload]
        ),
        "untyped-property-not": lambda: articles(
            lambda a: Expr.not_(a.legacy_id)  # type: ignore[call-overload]
        ),
    },
)
refused(
    "where.logic",
    {
        "untyped-property-alone": lambda: articles(lambda a: a.legacy_id),  # type: ignore[arg-type, return-value]
        "other-datatype": lambda: articles(lambda a: a.published_on),  # type: ignore[arg-type, return-value]
        "other-datatype-last": lambda: articles(
            lambda a: a.published.and_(a.published_on)  # type: ignore[call-overload]
        ),
        "other-datatype-not": lambda: articles(
            lambda a: Expr.not_(a.published_on)  # type: ignore[call-overload]
        ),
        "relation": lambda: people(lambda p: p.friends),  # type: ignore[arg-type, return-value]
        "relation-last": lambda: people(
            lambda p: p.is_real_person.and_(p.best_friend)  # type: ignore[call-overload]
        ),
        "node": lambda: people(lambda p: p),  # type: ignore[arg-type, return-value]
    },
)

cases(
    "where.one-of",
    {
        "strings": lambda: people(lambda p: p.hobby.one_of(["Chess", "Go"])),
        "node-paths": lambda: people(lambda p: p.best_friend.one_of([p.first_pet, p.id])),
        "not-strings": lambda: people(lambda p: p.hobby.not_one_of(["Golf"])),
        "numbers": lambda: metrics(lambda p: p.count.one_of([1, 2, 3.5])),
        "dates": lambda: people(
            lambda p: p.birth_date.one_of([date(2000, 1, 1), date(2001, 1, 1)])
        ),
        "nodes": lambda: people(lambda p: p.best_friend.one_of([entity.p1, entity.p2])),
        "not-nodes": lambda: people(lambda p: p.best_friend.not_one_of([entity.p1])),
        "subject": lambda: people(lambda p: p.id.one_of([entity.p1, entity.p2])),
        "subject-not": lambda: people(lambda p: p.id.not_one_of([entity.p1])),
        "computed-members": lambda: people(lambda p: p.name.one_of([p.hobby.str(), "Moa"])),
        "empty": lambda: people(lambda p: p.hobby.one_of([])),
        "computed": lambda: people(lambda p: p.name.lcase().one_of(["moa", "jinx"])),
        "computed-not": lambda: people(lambda p: p.name.lcase().not_one_of(["moa"])),
        "negated": lambda: people(lambda p: p.hobby.one_of(["Chess"]).not_()),
        "nodes-and-literals": lambda: notices(lambda p: p.about.one_of(["x", field.About])),
    },
)

cases(
    "where.existence",
    {
        "defined": lambda: people(lambda p: p.hobby.is_defined()),
        "not-defined": lambda: people(lambda p: p.hobby.is_not_defined()),
        "relation": lambda: people(lambda p: p.best_friend.is_defined()),
        "relation-not": lambda: people(lambda p: p.best_friend.is_not_defined()),
        "nested": lambda: people(lambda p: p.best_friend.hobby.is_defined()),
        "and": lambda: people(lambda p: p.hobby.is_defined().and_(p.name.equals("Moa"))),
        "or": lambda: people(lambda p: p.hobby.is_not_defined().or_(p.hobby.equals("Chess"))),
    },
)

cases(
    "where.size",
    {
        "one-of-member": lambda: metrics(lambda p: p.count.one_of([p.scores.size(), 7])),
        "equals": lambda: people(lambda p: p.friends.size().equals(2)),
        "eq": lambda: people(lambda p: p.friends.size().equals(2)),
        "neq": lambda: people(lambda p: p.friends.size().not_equals(2)),
        "not-equals": lambda: people(lambda p: p.friends.size().not_equals(2)),
        "gt": lambda: people(lambda p: p.friends.size().gt(2)),
        "greater-than": lambda: people(lambda p: p.friends.size().gt(2)),
        "gte": lambda: people(lambda p: p.friends.size().gte(2)),
        "greater-than-or-equal": lambda: people(lambda p: p.friends.size().gte(2)),
        "lt": lambda: people(lambda p: p.friends.size().lt(2)),
        "less-than": lambda: people(lambda p: p.friends.size().lt(2)),
        "lte": lambda: people(lambda p: p.friends.size().lte(2)),
        "less-than-or-equal": lambda: people(lambda p: p.friends.size().lte(2)),
        "literal": lambda: people(lambda p: p.nick_names.size().gt(0)),
        "nested": lambda: people(lambda p: p.best_friend.friends.size().gt(1)),
        "in-quantifier": lambda: people(lambda p: p.friends.some(lambda f: f.friends.size().gt(1))),
        "and": lambda: people(lambda p: p.friends.size().gt(1).and_(p.name.equals("Moa"))),
        "second": lambda: people(lambda p: p.name.equals("Semmy").and_(p.friends.size().gt(1))),
        "not": lambda: people(lambda p: p.friends.size().gt(1).not_()),
        "one-of": lambda: people(lambda p: p.friends.size().one_of([1, 2])),
        "not-one-of": lambda: people(lambda p: p.friends.size().not_one_of([1, 2])),
        "two-sizes": lambda: people(lambda p: p.friends.size().gt(p.nick_names.size())),
        "against-property": lambda: metrics(lambda p: p.scores.size().gt(p.count)),
        "argument": lambda: metrics(lambda p: p.count.gt(p.scores.size())),
        "argument-equals": lambda: metrics(lambda p: p.count.equals(p.scores.size())),
        "in-filter": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.friends.size().gt(1)).name
        ),
    },
)
refused(
    "where.size",
    {
        "filtered": lambda: people(
            lambda p: p.friends.where(lambda f: f.name.equals("Moa")).size().gt(1)
        ),
    },
)

cases(
    "where.quantifiers",
    {
        "boolean-property-alone": lambda: people(
            lambda p: p.friends.some(lambda f: f.is_real_person)
        ),
        "boolean-property-every-one": lambda: people(
            lambda p: p.friends.every(lambda f: f.is_real_person)
        ),
        "some": lambda: people(lambda p: p.friends.some(lambda f: f.name.equals("Moa"))),
        "untyped-relation": lambda: Article.select(lambda p: p.title).where(
            lambda p: p.sources.some(lambda s: s.label.equals("Archive"))  # type: ignore[attr-defined]
        ),
        "untyped-relation-none": lambda: Article.select(lambda p: p.title).where(
            lambda p: p.sources.none(lambda s: s.label.equals("Archive"))  # type: ignore[attr-defined]
        ),
        "every": lambda: people(lambda p: p.friends.every(lambda f: f.name.equals("Moa"))),
        "none": lambda: people(lambda p: p.friends.none(lambda f: f.hobby.equals("Chess"))),
        "some-and": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Moa").and_(f.hobby.equals("Go")))
        ),
        "every-or": lambda: people(
            lambda p: p.friends.every(lambda f: f.name.equals("Moa").or_(f.name.equals("Jinx")))
        ),
        "nested-path": lambda: people(
            lambda p: p.best_friend.friends.some(lambda f: f.name.equals("Moa"))
        ),
        "set-of-set": lambda: people(
            lambda p: p.friends.friends.some(lambda f: f.name.equals("Moa"))
        ),
        "member-path": lambda: people(
            lambda p: p.friends.some(lambda f: f.best_friend.name.equals("Moa"))
        ),
        "member-itself": lambda: people(lambda p: p.friends.some(lambda f: f.id.equals(entity.p2))),
        "member-one-of": lambda: people(
            lambda p: p.friends.some(lambda f: f.id.one_of([entity.p2, entity.p3]))
        ),
        "member-defined": lambda: people(lambda p: p.friends.every(lambda f: f.hobby.is_defined())),
        "comparison": lambda: people(
            lambda p: p.friends.some(lambda f: f.birth_date.lt(date(2000, 1, 1)))
        ),
        "two-of-the-member": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Moa").and_(f.name.equals(f.hobby)))
        ),
        "some-not": lambda: people(
            lambda p: p.friends.some(lambda f: f.hobby.equals("Chess")).not_()
        ),
        "none-not": lambda: people(
            lambda p: p.friends.none(lambda f: f.hobby.equals("Chess")).not_()
        ),
        "every-not": lambda: people(
            lambda p: p.friends.every(lambda f: f.hobby.equals("Chess")).not_()
        ),
        "some-of-not": lambda: people(
            lambda p: p.friends.some(lambda f: f.hobby.equals("Chess").not_())
        ),
        "none-of-not": lambda: people(
            lambda p: p.friends.none(lambda f: f.hobby.equals("Chess").not_())
        ),
        "every-of-not": lambda: people(
            lambda p: p.friends.every(lambda f: f.hobby.equals("Chess").not_())
        ),
        "in-expression": lambda: people(lambda p: p.friends.some(lambda f: f.name.strlen().gt(3))),
        "boolean-property": lambda: people(
            lambda p: p.friends.some(lambda f: f.is_real_person.and_(f.name.equals("Moa")))
        ),
        "boolean-property-every": lambda: people(
            lambda p: p.friends.none(lambda f: f.is_real_person.not_())
        ),
        "filtered-some": lambda: people(
            lambda p: chess_friends(p).some(lambda f: f.name.equals("Moa"))
        ),
        "filtered-none": lambda: people(
            lambda p: chess_friends(p).none(lambda f: f.name.equals("Moa"))
        ),
        "filtered-every": lambda: people(
            lambda p: chess_friends(p).every(lambda f: f.name.equals("Moa"))
        ),
        "filtered-every-not": lambda: people(
            lambda p: chess_friends(p).every(lambda f: f.name.equals("Moa")).not_()
        ),
        "filtered-equals": lambda: people(lambda p: chess_friends(p).equals(entity.p2)),
        "filtered-nested": lambda: people(
            lambda p: chess_friends(p).every(
                lambda f: f.friends.some(lambda g: g.name.equals("Moa"))
            )
        ),
        "filtered-cast": lambda: people(
            lambda p: (
                p.pets.as_(Dog)
                .where(lambda d: d.guard_dog_level.gt(1))
                .some(lambda d: d.best_friend.is_defined())
            )
        ),
    },
)
cases(
    "where.quantifier-bare",
    {
        "some": lambda: people(lambda p: p.friends.some()),
        "none": lambda: people(lambda p: p.friends.none()),
        "filtered-some": lambda: people(lambda p: chess_friends(p).some()),
        "filtered-none": lambda: people(lambda p: chess_friends(p).none()),
        "nested": lambda: people(lambda p: p.friends.some(lambda f: f.pets.none())),
    },
)
refused(
    "where.quantifiers",
    {
        "relation-alone": lambda: people(lambda p: p.friends.some(lambda f: f.friends)),  # type: ignore[arg-type, return-value]
        "not-a-condition": lambda: people(lambda p: p.friends.some(lambda f: f.name)),  # type: ignore[arg-type, return-value]
        "outer-path": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals(p.best_friend.name))
        ),
        "filtered-path": lambda: people(lambda p: chess_friends(p).name.equals("Moa")),
        "filtered-earlier": lambda: people(
            lambda p: chess_friends(p).friends.some(lambda f: f.name.equals("Moa"))
        ),
        "outer-prebuilt": lambda: people(moa_far_inside),
        "outer-alone": lambda: people(lambda p: p.friends.every(lambda f: p.name.equals("Moa"))),
    },
)

cases(
    "where.quantifier-logic",
    {
        "and-boolean-property": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Jinx")).and_(p.is_real_person)
        ),
        "and-condition": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Jinx")).and_(p.name.equals("Semmy"))
        ),
        "or-condition": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Jinx")).or_(p.name.equals("Semmy"))
        ),
        "and-quantifier": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Jinx")).and_(
                p.pets.none(lambda pet: pet.id.is_blank())
            )
        ),
        "and-same-relation": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Jinx")).and_(
                p.friends.some(lambda f: f.name.equals("Moa"))
            )
        ),
        "or-quantifier": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Jinx")).or_(
                p.friends.every(lambda f: f.name.equals("Moa"))
            )
        ),
        "chain-and": lambda: people(
            lambda p: (
                p.friends.some(lambda f: f.name.equals("Jinx"))
                .and_(p.name.equals("Semmy"))
                .and_(p.hobby.equals("Go"))
            )
        ),
        "chain-mixed": lambda: people(
            lambda p: (
                p.friends.some(lambda f: f.name.equals("Jinx"))
                .and_(p.name.equals("Semmy"))
                .or_(p.hobby.equals("Go"))
                .and_(p.pets.some(lambda pet: pet.id.is_iri()))
            )
        ),
        "and-pair": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Jinx")).and_(
                p.name.equals("Semmy").and_(p.hobby.equals("Go"))
            )
        ),
        "and-chain": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Jinx")).and_(
                p.pets.some(lambda pet: pet.id.is_iri()).or_(p.name.equals("Semmy"))
            )
        ),
        "and-computed": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Jinx")).and_(p.name.strlen().gt(3))
        ),
        "not-and": lambda: people(
            lambda p: (
                p.friends.some(lambda f: f.name.equals("Jinx")).and_(p.name.equals("Semmy")).not_()
            )
        ),
        "not-or": lambda: people(
            lambda p: (
                p.friends.none(lambda f: f.name.equals("Jinx")).or_(p.name.equals("Semmy")).not_()
            )
        ),
        "not-chain-quantifiers": lambda: people(
            lambda p: (
                p.friends.some(lambda f: f.name.equals("Jinx"))
                .and_(p.pets.every(lambda pet: pet.id.is_iri()))
                .not_()
            )
        ),
        "not-unwraps": lambda: people(
            lambda p: (
                p.friends.some(lambda f: f.name.equals("Jinx"))
                .and_(p.name.equals("Semmy").not_())
                .not_()
            )
        ),
        "not-chain-three": lambda: people(
            lambda p: (
                p.friends.some(lambda f: f.name.equals("Jinx"))
                .and_(p.name.equals("Semmy"))
                .or_(p.hobby.equals("Go"))
                .not_()
            )
        ),
        "not-twice": lambda: people(
            lambda p: (
                p.friends.some(lambda f: f.name.equals("Jinx"))
                .and_(p.name.equals("Semmy"))
                .not_()
                .not_()
            )
        ),
    },
)
refused(
    "where.quantifier-logic",
    {
        "and-relation": lambda: people(
            lambda p: p.friends.some(lambda f: f.name.equals("Jinx")).and_(p.best_friend)  # type: ignore[arg-type]
        ),
    },
)
turned_around(
    "where.quantifier-logic",
    {
        "condition-first": (
            "and-condition",
            lambda: people(
                lambda p: p.name.equals("Semmy").and_(
                    p.friends.some(lambda f: f.name.equals("Jinx"))
                )
            ),
        ),
        "condition-first-or": (
            "or-condition",
            lambda: people(
                lambda p: p.name.equals("Semmy").or_(
                    p.friends.some(lambda f: f.name.equals("Jinx"))
                )
            ),
        ),
    },
)

cases(
    "where.quantifier-nesting",
    {
        "some-some": lambda: people(
            lambda p: p.friends.some(lambda f: f.friends.some(lambda ff: ff.name.equals("Moa")))
        ),
        "some-none": lambda: people(
            lambda p: p.friends.some(lambda f: f.friends.none(lambda ff: ff.name.equals("Moa")))
        ),
        "some-every": lambda: people(
            lambda p: p.friends.some(lambda f: f.friends.every(lambda ff: ff.name.equals("Moa")))
        ),
        "every-some": lambda: people(
            lambda p: p.friends.every(lambda f: f.friends.some(lambda ff: ff.name.equals("Moa")))
        ),
        "every-none": lambda: people(
            lambda p: p.friends.every(lambda f: f.friends.none(lambda ff: ff.name.equals("Moa")))
        ),
        "every-every": lambda: people(
            lambda p: p.friends.every(lambda f: f.friends.every(lambda ff: ff.name.equals("Moa")))
        ),
        "none-some": lambda: people(
            lambda p: p.friends.none(lambda f: f.friends.some(lambda ff: ff.name.equals("Moa")))
        ),
        "none-none": lambda: people(
            lambda p: p.friends.none(lambda f: f.friends.none(lambda ff: ff.name.equals("Moa")))
        ),
        "none-every": lambda: people(
            lambda p: p.friends.none(lambda f: f.friends.every(lambda ff: ff.name.equals("Moa")))
        ),
        "three": lambda: people(
            lambda p: p.friends.some(
                lambda f: f.friends.some(lambda ff: ff.pets.some(lambda pet: pet.id.is_iri()))
            )
        ),
        "chain-inside": lambda: people(
            lambda p: p.friends.some(
                lambda f: f.friends.some(lambda ff: ff.name.equals("Moa")).and_(
                    f.name.equals("Jinx")
                )
            )
        ),
        "chain-inside-every": lambda: people(
            lambda p: p.friends.every(
                lambda f: f.friends.some(lambda ff: ff.name.equals("Moa")).or_(
                    f.name.equals("Jinx")
                )
            )
        ),
        "chain-inside-none": lambda: people(
            lambda p: p.friends.none(
                lambda f: f.friends.some(lambda ff: ff.name.equals("Moa")).and_(
                    f.name.equals("Jinx")
                )
            )
        ),
    },
)

cases(
    "where.implicit-some",
    {
        "untyped-relation": lambda: Article.select(lambda p: p.title).where(
            lambda p: p.sources.equals(field.Archive)
        ),
        "literal-set": lambda: people(lambda p: p.nick_names.equals("Sem")),
        "through-relation": lambda: people(lambda p: p.friends.name.equals("Moa")),
        "through-two": lambda: people(lambda p: p.friends.friends.name.equals("Moa")),
        "relation-set": lambda: people(lambda p: p.friends.equals(entity.p2)),
        "relation-set-not": lambda: people(lambda p: p.friends.not_equals(entity.p2)),
        "nested-relation-set": lambda: people(lambda p: p.best_friend.friends.equals(entity.p2)),
    },
)

cases(
    "where.special-labels",
    {
        "type": lambda: people(lambda p: p.label.equals("Moa")),
        "type-property": lambda: people(lambda p: p.type.equals(field.Topic)),
        "count-property": lambda: metrics(lambda p: p.count.gt(1).and_(p.score.gt(1))),
    },
)

cases(
    "where.terms",
    {
        "subject-iri": lambda: people(lambda p: p.id.is_iri()),
        "subject-blank": lambda: people(lambda p: p.id.is_blank()),
        "relation-iri": lambda: people(lambda p: p.best_friend.id.is_iri()),
        "relation-blank": lambda: people(lambda p: p.best_friend.id.is_blank()),
        "not": lambda: people(lambda p: p.id.is_iri().not_()),
        "string-of-node": lambda: people(lambda p: p.id.str().starts_with("https://")),
        "string-of-relation": lambda: people(lambda p: p.best_friend.id.str().contains("p2")),
    },
)

cases(
    "where.cast",
    {
        "path": lambda: people(lambda p: p.pets.as_(Dog).guard_dog_level.equals(2)),
        "quantifier": lambda: people(
            lambda p: p.pets.as_(Dog).some(lambda pet: pet.guard_dog_level.gt(2))
        ),
        "quantifier-every": lambda: people(
            lambda p: p.pets.as_(Dog).every(lambda pet: pet.guard_dog_level.equals(2))
        ),
        "quantifier-none": lambda: people(
            lambda p: p.pets.as_(Dog).none(lambda pet: pet.guard_dog_level.equals(2))
        ),
        "same-shape": lambda: people(lambda p: p.pets.as_(Pet).some(lambda pet: pet.id.is_iri())),
        "nested-quantifier": lambda: people(
            lambda p: p.friends.some(
                lambda f: f.pets.as_(Dog).some(lambda pet: pet.guard_dog_level.gt(2))
            )
        ),
        "inside-quantifier": lambda: people(
            lambda p: p.friends.some(lambda f: f.first_pet.as_(Dog).guard_dog_level.gt(2))
        ),
        "employee": lambda: Person.select(
            lambda p: p.friends.as_(Employee).where(lambda f: f.department.equals("Sales")).name
        ),
        "merged": lambda: people(
            lambda p: p.first_pet.as_(Dog).guard_dog_level.gt(2).and_(p.name.equals("Moa"))
        ),
        "two-segments": lambda: people(
            lambda p: p.best_friend.as_(Employee).first_pet.as_(Dog).guard_dog_level.gt(2)
        ),
        "unshaped-relation": lambda: Article.select(lambda p: p.title).where(
            lambda p: p.license.as_(Topic).name.equals("CC0")
        ),
        "computed": lambda: people(lambda p: (p.first_pet.as_(Dog).guard_dog_level + 1).gt(2)),
        "declaring-shape": lambda: notices(
            lambda p: p.entries.as_(PressReleaseShape).status.equals("draft")
        ),
        "quantifier-target": lambda: notices(
            lambda p: p.entries.as_(PressReleaseShape).some(lambda e: e.status.equals("draft"))
        ),
    },
)
