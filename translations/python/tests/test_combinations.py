"""Features together, in ways the contract has no case for.

`combinations.json` holds what `@_linked/core` writes for the same queries, with the fixes to its
builder that the contract has since 1.10.5.
"""

import json
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any

import pytest

import contract
from fixtures import entity
from fixtures.field_notes import Article, PressReleaseShape, Route, Section, Topic, field
from fixtures.people import Dog, Employee, Metric, Person, Pet
from linked import (
    UNSET,
    Expr,
    FieldSet,
    NamedGraph,
    OntologyGraph,
    Shape,
    change,
    get_query_context,
    turtle,
)

EXPECTED = json.loads((contract.ROOT / "tests" / "combinations.json").read_text(encoding="utf-8"))
QUERIES: dict[str, Callable[[], Any]] = {
    "q00": lambda: Person.select(
        lambda p: p.pets.as_(Dog).where(lambda pet: pet.guard_dog_level.gte(2)).best_friend
    ),
    "q01": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.pets.as_(Dog).every(
            lambda pet: pet.guard_dog_level.gt(1).and_(pet.best_friend.is_defined())
        )
    ),
    "q02": lambda: Person.select(lambda p: p.name).where(
        lambda p: (
            p.friends.some(
                lambda f: f.pets.as_(Dog).none(lambda pet: pet.guard_dog_level.equals(3))
            )
            .and_(p.birth_date.year().gt(1990))
            .or_(p.is_real_person.equals(True))
        )
    ),
    "q03": lambda: Article.select(
        lambda p: [
            p.title,
            p.sections.select(
                lambda s: [s.heading, s.subsections.select(lambda m: m.heading).limit(1)]
            ).order_by(lambda s: s.position),
        ]
    ),
    "q04": lambda: Article.select(lambda p: p.topics.as_(Topic).broader.name).where(
        lambda p: p.rating.gte(2.5).and_(p.status.one_of(["draft", "published"]))
    ),
    "q05": lambda: Article.select(lambda p: [p.keywords, p.contributors, p.author.name]).where(
        lambda p: p.published_on.gt(date(2020, 2, 29)).and_((p.word_count / 2).lt(1e21))
    ),
    "q06": lambda: Article.create(
        title="T",
        code="nl-1",
        keywords=["b", "a"],
        contributors=[entity.p1],
        sections=[Section(heading="One", position=1, subsections=[Section(heading="Two")])],
        published_on=date(2024, 2, 29),
        rating=4.5,
    ),
    "q07": lambda: Person.update(
        best_friend=Person(name="X", friends=[entity.p2, Person(hobby="Go")]),
        nick_names=["a", "b"],
        hobby=None,
        birth_date=Expr.now(),
    ).where(lambda p: p.friends.none(lambda f: f.name.equals("Moa")).and_(p.name.contains("o"))),
    "q08": lambda: Person.update(
        friends=change(
            add=[Person(name="New", best_friend=Person(name="Deep")), entity.p2], remove=[entity.p3]
        ),
        name="Z",
    ).for_("ex:p1"),
    "q09": lambda: Person.upsert(friends=[], nick_names=[], is_real_person=False).for_(entity.p1),
    "q10": lambda: (
        Person.select(
            lambda p: {
                "hobby": p.hobby,
                "real": p.is_real_person,
                "n": Expr.count(),
                "oldest": p.birth_date.min(),
                "f": p.friends.size(),
            }
        )
        .where(lambda p: p.pets.some(lambda pet: pet.best_friend.is_defined()))
        .group_by("hobby", "real")
        .having("n", lambda n: n.gt(1).and_(n.lt(100)))
        .having("f", lambda f: f.gte(1))
        .order_by(["oldest", "n"], "DESC")
        .limit(3)
    ),
    "q11": lambda: (
        Metric.select(lambda p: {"c": p.count, "avg": p.scores.max() - p.scores.min()})
        .group_by("c")
        .order_by("avg")
    ),
    "q12": lambda: (
        Person.select(lambda p: p.name)
        .for_("ex:p1")
        .minus(lambda p: [p.best_friend.hobby, p.pets])
        .from_(["urn:graph:b", "urn:graph:a"])
    ),
    "q13": lambda: (
        Person.select(lambda p: p.name)
        .minus(lambda p: p.friends.some(lambda f: f.name.equals("Moa")))
        .minus(lambda p: p.nick_names.size().gt(2))
        .one()
    ),
    "q14": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.name.equals(p.hobby).and_(p.best_friend.name.not_equals(p.name))
    ),
    "q15": lambda: Person.select(
        lambda p: [p.types(), p.friends.types(), p.best_friend.as_(Employee).department]
    ).order_by(lambda p: [p.name.lcase(), p.birth_date.month()], "DESC"),
    "q16": lambda: Employee.select(
        lambda p: [p.department, p.friends.name, p.best_friend.department]
    ).where(lambda p: p.best_friend.department.equals(p.department)),
    "q17": lambda: Route.select(
        lambda p: [p.previous.iri, p.zero_or_more.one_or_more.sequence, p.negated.size()]
    ).order_by(lambda p: p.structured),
    "q18": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.name.matches("^m.*a$", "i").and_(p.name.replace("a", "b").starts_with("m"))
    ),
    "q19": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.birth_date.gt(datetime(1999, 12, 31, 23, 59, 59, 999000, tzinfo=UTC)).and_(
            p.birth_date.lte(datetime(1970, 1, 1, tzinfo=UTC))
        )
    ),
    "q20": lambda: Metric.select(
        lambda p: [(p.score + 0.1) * -0.0, p.rating**3, p.views.round()]
    ).where(lambda p: p.rating.gt(1e-07).or_(p.rating.lt(-1.5e300))),
    "q21": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.name.equals('é "quoted" \\ \n \u2028 😀 \x07 </script>')
    ),
    "q22": lambda: Person.delete_where(
        lambda p: p.friends.every(lambda f: f.name.one_of(["a", "b"])).and_(p.pets.size().equals(0))
    ),
    "q23": lambda: Person.select(lambda p: p.name).where(
        lambda p: (
            p.best_friend.name.equals("Moa")
            .and_(p.best_friend.hobby.equals("Go"))
            .and_(p.name.equals("X"))
        )
    ),
    "q24": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.name.gt("A").and_(p.name.lt("Z"))
    ),
    "q25": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.name.equals("A").and_(p.name.equals("B"))
    ),
    "q26": lambda: Person.select(lambda p: p.name).where(
        lambda p: (
            p.name.equals("A")
            .or_(p.name.equals("B"))
            .or_(p.name.equals("C"))
            .and_(p.hobby.equals("D"))
            .not_()
        )
    ),
    "q27": lambda: (
        Person.select(lambda p: p.name)
        .where(lambda p: p.name.equals("A"))
        .where(lambda p: p.hobby.equals("B"))
    ),
    "q28": lambda: (
        Person.select(lambda p: p.name)
        .where(lambda p: p.friends.some(lambda f: f.name.equals("x")))
        .where(lambda p: p.hobby.equals("B"))
    ),
    "q29": lambda: Person.select(lambda p: p.name.strlen()).order_by(
        lambda p: p.name.strlen() ** 1
    ),
    "q30": lambda: Metric.select(lambda p: {"p": p.count**1}).order_by(lambda p: p.count**1),
    "q31": lambda: Person.select(
        lambda p: [
            p.friends.where(lambda f: f.name.equals("a")).name,
            p.friends.name,
            p.friends.where(lambda f: f.name.equals("a")).hobby,
        ]
    ),
    "q32": lambda: Person.select(
        lambda p: {"a": p.friends.where(lambda f: f.name.equals("a")).size()}
    ),
    "q33": lambda: Article.select(lambda p: [p.sources, p.license, p.location]).where(
        lambda p: p.license.equals(field.CC0).and_(p.location.id.is_blank())
    ),
    "q34": lambda: Article.select(lambda p: p.title).where(
        lambda p: p.topics.some(lambda t: t.id.equals(entity.t1)).and_(p.published.equals(False))
    ),
    "q35": lambda: PressReleaseShape.create(title="P", code="nl-2", contacts=["a", "b"]),
    "q36": lambda: Article.update(
        title="T2",
        sections=[Section(heading="H")],
        embargo="14:30:00",
        updated_at=datetime(2024, 1, 1, 1, 2, 3, 4000, tzinfo=UTC),
        word_count=Expr.count(),
    ).for_all(),
    "q37": lambda: Person.select(lambda p: p.name).order_by(
        lambda p: p.friends.where(lambda f: f.name.equals("a")).name
    ),
    "q38": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.type.equals(field.X).and_(p.label.lang().equals("en"))
    ),
    "q39": lambda: Topic.select(lambda p: p.broader.broader.select_all()).for_(entity.t1),
    "q40": lambda: Dog.select(lambda p: p.best_friend.as_(Dog).guard_dog_level).where(
        lambda p: p.best_friend.as_(Dog).guard_dog_level.gt(p.guard_dog_level)
    ),
    "q41": lambda: Person.select(lambda p: p.name).where(
        lambda p: (
            p.friends.some(lambda f: f.name.equals("a"))
            .and_(p.friends.some(lambda f: f.name.equals("b")))
            .or_(p.name.equals("c"))
        )
    ),
    "q42": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.friends.some(lambda f: f.name.equals("a")).not_().and_(p.name.is_not_defined())
    ),
    "q43": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.best_friend.equals(entity.p1).and_(p.id.equals(entity.p2))
    ),
    "q44": lambda: Person.create(name="N", friends=[entity.p1]),
    "q45": lambda: (
        Person.select(
            lambda p: (
                p.friends.select(lambda f: [f.name, f.friends.size()])
                .order_by(lambda f: f.name)
                .offset(2)
            )
        )
        .limit(0)
        .offset(0)
    ),
    "q46": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.friends.size().gt(p.name.strlen())
    ),
    "q47": lambda: Person.select(
        lambda p: {"t": Expr.if_then(p.friends.size().gt(2), "many", "x")}
    ),
    "q48": lambda: Person.select(
        lambda p: {"t": Expr.if_then(p.hobby.is_defined(), p.hobby.ucase(), "x")}
    ),
    "q49": lambda: Person.select(
        lambda p: {
            "t": Expr.if_then(p.name.equals("x"), Expr.if_then(p.name.equals("y"), "1", "2"), "x")
        }
    ),
    "q50": lambda: Article.select(lambda p: p.title).where(
        lambda p: p.topics.some(lambda t: t.id.equals(entity.t1).and_(t.label.equals("x")))
    ),
    "q51": lambda: Person.select(
        lambda p: p.friends.where(lambda f: f.name.equals("a")).select_all()
    ),
    "q52": lambda: Person.select(
        lambda p: p.friends.where(lambda f: f.name.equals("a")).as_(Employee).department
    ),
    "q53": lambda: (
        Person.select(lambda p: p.name)
        .order_by(lambda p: p.hobby)
        .order_by(lambda p: p.name, "DESC")
        .limit(1)
        .limit(2)
    ),
    "q54": lambda: Person.select(lambda p: p.name).for_("ex:a").for_all().one(),
    "q55": lambda: Person.select(lambda p: p.name).from_("urn:a").from_("urn:b"),
    "q56": lambda: Person.select(lambda p: p.name).limit(3).one(),
    "q57": lambda: Person.select(lambda p: p.name).for_all(["ex:a", "ex:b"]).one(),
    "q58": lambda: Person.select(lambda p: p.name).one().limit(5),
    "q59": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.best_friend.best_friend.friends.some(
            lambda f: f.pets.some(lambda pet: pet.best_friend.equals(entity.x))
        )
    ),
    "q60": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.nick_names.equals("a").and_(p.friends.nick_names.equals("b"))
    ),
    "q61": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.friends.equals(entity.a).and_(p.friends.equals(entity.b))
    ),
    "q62": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.friends.best_friend.equals(entity.a)
    ),
    "q63": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.is_real_person.and_(p.name.equals("x"))
    ),
    "q64": lambda: Person.select(
        lambda p: p.friends.select(
            lambda f: [
                f.friends.where(lambda ff: ff.name.equals("a")).name,
                f.best_friend.select_all(),
            ]
        )
    ),
    "q65": lambda: Person.select(
        FieldSet.for_(
            Person,
            lambda p: [
                p.friends.where(lambda f: f.name.equals("a")).name,
                p.friends.size(),
                p.name.ucase(),
            ],
        )
    ),
    "q66": lambda: Employee.select(FieldSet.for_(Person, lambda p: [p.name, p.best_friend.name])),
    "q67": lambda: Employee.select(
        lambda p: [p.name, p.best_friend.best_friend.department, p.friends.best_friend.hobby]
    ).where(lambda p: p.best_friend.friends.some(lambda f: f.name.equals("x"))),
    "q68": lambda: Employee.create(
        name="E", best_friend=Employee(name="F", department="D"), friends=[Person(name="P")]
    ),
    "q69": lambda: Employee.update(
        best_friend=Employee(id="https://example.org/e2", department="D2")
    ).for_("https://example.org/e1"),
    "q70": lambda: Person.create(first_pet=Pet(best_friend=Pet()), pets=[Pet(), Pet()]),
    "q71": lambda: Person.create(first_pet=Dog(guard_dog_level=2)),
    "q72": lambda: Article.create(
        title="x",
        code="NL-9",
        extra=[1, "a", True, entity.p, datetime(1970, 1, 1, tzinfo=UTC)],
        sources=["a", entity.q],
    ),
    "q73": lambda: Article.create(
        title="x", code="NL-9", references=["a", entity.q], contributors=[], keywords=[]
    ),
    "q74": lambda: Article.update(keywords=None, sections=UNSET, location=entity.l).for_(entity.a),
    "q75": lambda: Metric.create(
        score=0.1 + 0.2,
        rating=1e21,
        views=123456789012,
        count=-0,
        scores=[Decimal("1.5"), Decimal(2), Decimal("-3e-9")],
    ),
    "q76": lambda: (
        Metric.select(lambda p: [p.scores.min(), p.scores])
        .where(lambda p: p.joined_on.year().equals(2020))
        .order_by(lambda p: [p.score, abs(p.rating)])
    ),
    "q77": lambda: Shape.delete([entity.a, "urn:x:b"]),
    "q78": lambda: Person.delete([entity.a, "ex:b", get_query_context("u1")]),
    "q79": lambda: OntologyGraph.create(
        id="urn:g", package="@a/b", attributed_to=entity.p1
    ).with_content(turtle('<a> "é\n" .')),
    "q80": lambda: (
        NamedGraph.select(lambda p: [p.name, p.attributed_to])
        .where(lambda p: p.modified.gt(date(1970, 1, 1)))
        .limit(2)
    ),
    "q81": lambda: OntologyGraph.select_all().for_("urn:g"),
    "q82": lambda: Article.select(
        lambda p: [
            p.topics.types(),
            p.topics.as_(Topic).broader.select(lambda m: [m.name, m.broader.size()]).limit(2),
        ]
    ),
    "q83": lambda: Article.select(
        lambda p: p.related.where(lambda r: r.topics.equals(entity.t)).title
    ),
    "q84": lambda: Article.select(lambda p: p.title).where(
        lambda p: p.author.friends.every(lambda f: f.name.not_equals("x")).and_(
            p.sections.some(lambda s: s.subsections.none(lambda m: m.position.gt(1)))
        )
    ),
    "q85": lambda: Article.select(
        lambda p: (
            p.sections.where(
                lambda s: s.subsections.some(lambda m: m.heading.equals("h"))
            ).subsections.heading
        )
    ),
    "q86": lambda: (
        Article.select(lambda p: p.title)
        .order_by(lambda p: p.author.name.lcase(), "DESC")
        .minus(lambda p: p.author.equals(entity.p))
        .minus(PressReleaseShape)
    ),
    "q87": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.is_real_person.or_(p.is_real_person.not_()).and_(p.name.equals("a"))
    ),
    "q88": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.is_real_person.equals(p.name.equals("a"))
    ),
    "q89": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.friends.every(
            lambda f: (
                f.pets.some(lambda pet: pet.best_friend.is_defined())
                .or_(f.name.equals("a"))
                .and_(f.hobby.equals("b"))
            )
        ).not_()
    ),
    "q90": lambda: Person.select(lambda p: p.name).where(
        lambda p: (
            p.friends.some(lambda f: f.name.equals("a"))
            .or_(p.name.equals("b"))
            .and_(p.hobby.equals("c"))
            .not_()
            .or_(p.hobby.equals("d"))
        )
    ),
    "q91": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.name.equals("a").not_().and_(p.hobby.equals("c").not_()).not_()
    ),
    "q92": lambda: Person.select(lambda p: p.name).where(
        lambda p: p.pets.as_(Dog).size().gt(1).and_(p.pets.as_(Dog).guard_dog_level.equals(3))
    ),
    "q93": lambda: Person.select(
        lambda p: [
            p.pets.as_(Dog).select(lambda pet: [pet.guard_dog_level, pet.best_friend]).limit(1),
            p.pets.as_(Dog),
            p.first_pet.as_(Dog).select_all(),
        ]
    ),
    "q94": lambda: Person.select(lambda p: p.first_pet.as_(Dog).guard_dog_level + 1),
    "q95": lambda: Route.select(lambda p: p.iri).where(
        lambda p: p.one_or_more.some(lambda m: m.prefixed.starts_with("a")).and_(
            p.aliases.equals("b")
        )
    ),
    "q96": lambda: Person.select(
        lambda p: p.name.substr(2).concat(p.hobby.after("-"), p.hobby.before("-")).encode_for_uri()
    ),
    "q97": lambda: (
        Person.select(lambda p: p.name)
        .for_all([entity.a, "ex:b", entity.a])
        .where(lambda p: p.label.is_defined())
        .offset(3)
    ),
    "q98": lambda: Person.upsert(
        best_friend=entity.b,
        birth_date=datetime(2020, 6, 1, 12, tzinfo=timezone(timedelta(hours=2))),
    ).for_("_:x"),
    "q99": lambda: Person.select(
        lambda p: p.friends.friends.where(lambda f: f.name.equals("a")).select(
            lambda f: f.friends.where(lambda ff: ff.name.equals("b")).name
        )
    ),
    "q100": lambda: Person.select(
        lambda p: {
            "a": p.friends.select(
                lambda f: {"b": f.best_friend.select(lambda m: {"c": m.name.strlen()})}
            )
        }
    ),
    "q101": lambda: Person.select(lambda p: p.name).where(
        lambda p: (
            p.hobby.default_to(p.name)
            .equals("a")
            .and_(p.birth_date.default_to(date(1970, 1, 1)).lt(Expr.now()))
        )
    ),
}


@pytest.mark.parametrize("name", EXPECTED)
def test_json(name: str) -> None:
    text = QUERIES[name]().to_json()
    assert json.loads(text) == EXPECTED[name]
    assert text in (contract.ROOT / "tests" / "combinations.json").read_text(encoding="utf-8")


def test_all_have_an_answer() -> None:
    assert QUERIES.keys() == EXPECTED.keys()
