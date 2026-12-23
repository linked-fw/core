"""Features together, in ways the contract has no case for.

`combinations.json` holds what `@_linked/core` 5.0.0 writes for the same queries.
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
from linked import UNSET, FieldSet, NamedGraph, OntologyGraph, Shape, change, context, fn, turtle

EXPECTED = json.loads((contract.ROOT / "tests" / "combinations.json").read_text(encoding="utf-8"))
QUERIES: dict[str, Callable[[], Any]] = {
    "q00": lambda: Person.select(Person.pets.as_(Dog).where(Dog.guard_dog_level >= 2).best_friend),
    "q01": lambda: Person.select(Person.name).where(
        Person.pets.as_(Dog).all((Dog.guard_dog_level > 1) & Dog.best_friend.is_defined())
    ),
    "q02": lambda: Person.select(Person.name).where(
        Person.friends.any(Person.pets.as_(Dog).none(Dog.guard_dog_level == 3))
        & (Person.birth_date.year > 1990)
        | Person.is_real_person.is_(True)
    ),
    "q03": lambda: Article.select(
        Article.title,
        Article.sections.select(
            Section.heading, Section.subsections.select(Section.heading).limit(1)
        ).order_by(Section.position),
    ),
    "q04": lambda: Article.select(Article.topics.as_(Topic).broader.name).where(
        (Article.rating >= 2.5) & Article.status.in_(["draft", "published"])
    ),
    "q05": lambda: Article.select(
        Article.keywords, Article.contributors, Article.author.name
    ).where((Article.published_on > date(2020, 2, 29)) & (Article.word_count / 2 < 1e21)),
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
        birth_date=fn.now(),
    ).where(Person.friends.none(Person.name == "Moa") & Person.name.contains("o")),
    "q08": lambda: Person.update(
        friends=change(
            add=[Person(name="New", best_friend=Person(name="Deep")), entity.p2], remove=[entity.p3]
        ),
        name="Z",
    ).for_id("ex:p1"),
    "q09": lambda: Person.upsert(friends=[], nick_names=[], is_real_person=False).for_id(entity.p1),
    "q10": lambda: (
        Person.select(
            hobby=Person.hobby,
            real=Person.is_real_person,
            n=fn.count(),
            oldest=Person.birth_date.min(),
            f=Person.friends.size(),
        )
        .where(Person.pets.any(Pet.best_friend.is_defined()))
        .group_by("hobby", "real")
        .having((fn.count() > 1) & (fn.count() < 100))
        .having(Person.friends.size() >= 1)
        .order_by("oldest", "n", descending=True)
        .limit(3)
    ),
    "q11": lambda: (
        Metric.select(c=Metric.count, avg=Metric.scores.max() - Metric.scores.min())
        .group_by("c")
        .order_by("avg")
    ),
    "q12": lambda: (
        Person.select(Person.name)
        .for_id("ex:p1")
        .exclude(Person.best_friend.hobby, Person.pets)
        .from_graphs("urn:graph:b", "urn:graph:a")
    ),
    "q13": lambda: (
        Person.select(Person.name)
        .exclude(Person.friends.any(Person.name == "Moa"))
        .exclude(Person.nick_names.size() > 2)
        .one()
    ),
    "q14": lambda: Person.select(Person.name).where(
        (Person.name == Person.hobby) & (Person.best_friend.name != Person.name)
    ),
    "q15": lambda: Person.select(
        Person.types(), Person.friends.types(), Person.best_friend.as_(Employee).department
    ).order_by(Person.name.lower(), Person.birth_date.month, descending=True),
    "q16": lambda: Employee.select(
        Employee.department, Employee.friends.name, Employee.best_friend.department
    ).where(Employee.best_friend.department == Employee.department),
    "q17": lambda: Route.select(
        Route.previous.iri, Route.zero_or_more.one_or_more.sequence, Route.negated.size()
    ).order_by(Route.structured),
    "q18": lambda: Person.select(Person.name).where(
        Person.name.matches("^m.*a$", "i") & Person.name.replace("a", "b").startswith("m")
    ),
    "q19": lambda: Person.select(Person.name).where(
        (Person.birth_date > datetime(1999, 12, 31, 23, 59, 59, 999000, tzinfo=UTC))
        & (Person.birth_date <= datetime(1970, 1, 1, tzinfo=UTC))
    ),
    "q20": lambda: Metric.select(
        (Metric.score + 0.1) * -0.0, Metric.rating**3, Metric.views.round()
    ).where((Metric.rating > 1e-7) | (Metric.rating < -1.5e300)),
    "q21": lambda: Person.select(Person.name).where(
        Person.name == 'é "quoted" \\ \n \u2028 \U0001f600 \u0007 </script>'
    ),
    "q22": lambda: Person.delete_where(
        Person.friends.all(Person.name.in_(["a", "b"])) & (Person.pets.size() == 0)
    ),
    "q23": lambda: Person.select(Person.name).where(
        (Person.best_friend.name == "Moa")
        & (Person.best_friend.hobby == "Go")
        & (Person.name == "X")
    ),
    "q24": lambda: Person.select(Person.name).where((Person.name > "A") & (Person.name < "Z")),
    "q25": lambda: Person.select(Person.name).where((Person.name == "A") & (Person.name == "B")),
    "q26": lambda: Person.select(Person.name).where(
        ~(
            ((Person.name == "A") | (Person.name == "B") | (Person.name == "C"))
            & (Person.hobby == "D")
        )
    ),
    "q27": lambda: Person.select(Person.name).where(Person.name == "A").where(Person.hobby == "B"),
    "q28": lambda: (
        Person.select(Person.name)
        .where(Person.friends.any(Person.name == "x"))
        .where(Person.hobby == "B")
    ),
    "q29": lambda: Person.select(Person.name.length()).order_by(Person.name.length() ** 1),
    "q30": lambda: Metric.select(p=Metric.count**1).order_by(Metric.count**1),
    "q31": lambda: Person.select(
        Person.friends.where(Person.name == "a").name,
        Person.friends.name,
        Person.friends.where(Person.name == "a").hobby,
    ),
    "q32": lambda: Person.select(a=Person.friends.where(Person.name == "a").size()),
    "q33": lambda: Article.select(Article.sources, Article.license, Article.location).where(
        (Article.license == field.CC0) & Article.location.id.is_blank()
    ),
    "q34": lambda: Article.select(Article.title).where(
        Article.topics.any(Shape.id == entity.t1) & Article.published.is_(False)
    ),
    "q35": lambda: PressReleaseShape.create(title="P", code="nl-2", contacts=["a", "b"]),
    "q36": lambda: Article.update(
        title="T2",
        sections=[Section(heading="H")],
        embargo="14:30:00",
        updated_at=datetime(2024, 1, 1, 1, 2, 3, 4000, tzinfo=UTC),
        word_count=fn.count(),
    ).for_all(),
    "q37": lambda: Person.select(Person.name).order_by(
        Person.friends.where(Person.name == "a").name
    ),
    "q38": lambda: Person.select(Person.name).where(
        (Person.type == field.X) & (Person.label.lang() == "en")
    ),
    "q39": lambda: Topic.select(Topic.broader.broader.select_all()).for_id(entity.t1),
    "q40": lambda: Dog.select(Dog.best_friend.as_(Dog).guard_dog_level).where(
        Dog.best_friend.as_(Dog).guard_dog_level > Dog.guard_dog_level
    ),
    "q41": lambda: Person.select(Person.name).where(
        Person.friends.any(Person.name == "a") & Person.friends.any(Person.name == "b")
        | (Person.name == "c")
    ),
    "q42": lambda: Person.select(Person.name).where(
        ~Person.friends.any(Person.name == "a") & Person.name.is_missing()
    ),
    "q43": lambda: Person.select(Person.name).where(
        (Person.best_friend == entity.p1) & (Person.id == entity.p2)
    ),
    "q44": lambda: Person.create(name="N", friends=[entity.p1]),
    "q45": lambda: (
        Person.select(
            Person.friends.select(Person.name, Person.friends.size())
            .order_by(Person.name)
            .offset(2)
        )
        .limit(0)
        .offset(0)
    ),
    "q46": lambda: Person.select(Person.name).where(Person.friends.size() > Person.name.length()),
    "q47": lambda: Person.select(t=fn.if_else(Person.friends.size() > 2, "many", "x")),
    "q48": lambda: Person.select(
        t=fn.if_else(Person.hobby.is_defined(), Person.hobby.upper(), "x")
    ),
    "q49": lambda: Person.select(
        t=fn.if_else(Person.name == "x", fn.if_else(Person.name == "y", "1", "2"), "x")
    ),
    "q50": lambda: Article.select(Article.title).where(
        Article.topics.any((Shape.id == entity.t1) & (Shape.label == "x"))
    ),
    "q51": lambda: Person.select(Person.friends.where(Person.name == "a").select_all()),
    "q52": lambda: Person.select(Person.friends.where(Person.name == "a").as_(Employee).department),
    "q53": lambda: (
        Person.select(Person.name)
        .order_by(Person.hobby)
        .order_by(Person.name, descending=True)
        .limit(1)
        .limit(2)
    ),
    "q54": lambda: Person.select(Person.name).for_id("ex:a").for_all().one(),
    "q55": lambda: Person.select(Person.name).from_graphs("urn:a").from_graphs("urn:b"),
    "q56": lambda: Person.select(Person.name).limit(3).one(),
    "q57": lambda: Person.select(Person.name).for_ids(["ex:a", "ex:b"]).one(),
    "q58": lambda: Person.select(Person.name).one().limit(5),
    "q59": lambda: Person.select(Person.name).where(
        Person.best_friend.best_friend.friends.any(Person.pets.any(Pet.best_friend == entity.x))
    ),
    "q60": lambda: Person.select(Person.name).where(
        (Person.nick_names == "a") & (Person.friends.nick_names == "b")
    ),
    "q61": lambda: Person.select(Person.name).where(
        (Person.friends == entity.a) & (Person.friends == entity.b)
    ),
    "q62": lambda: Person.select(Person.name).where(Person.friends.best_friend == entity.a),
    "q63": lambda: Person.select(Person.name).where(Person.is_real_person & (Person.name == "x")),
    "q64": lambda: Person.select(
        Person.friends.select(
            Person.friends.where(Person.name == "a").name, Person.best_friend.select_all()
        )
    ),
    "q65": lambda: Person.select(
        FieldSet(
            Person,
            Person.friends.where(Person.name == "a").name,
            Person.friends.size(),
            Person.name.upper(),
        )
    ),
    "q66": lambda: Employee.select(FieldSet(Person, Person.name, Person.best_friend.name)),
    "q67": lambda: Employee.select(
        Employee.name,
        Employee.best_friend.best_friend.department,
        Employee.friends.best_friend.hobby,
    ).where(Employee.best_friend.friends.any(Person.name == "x")),
    "q68": lambda: Employee.create(
        name="E", best_friend=Employee(name="F", department="D"), friends=[Person(name="P")]
    ),
    "q69": lambda: Employee.update(
        best_friend=Employee(id="https://example.org/e2", department="D2")
    ).for_id("https://example.org/e1"),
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
    "q74": lambda: Article.update(keywords=None, sections=UNSET, location=entity.l).for_id(
        entity.a
    ),
    "q75": lambda: Metric.create(
        score=0.1 + 0.2,
        rating=1e21,
        views=123456789012,
        count=-0,
        scores=[Decimal("1.5"), Decimal(2), Decimal("-3e-9")],
    ),
    "q76": lambda: (
        Metric.select(Metric.scores.min(), Metric.scores)
        .where(Metric.joined_on.year == 2020)
        .order_by(Metric.score, abs(Metric.rating))
    ),
    "q77": lambda: Shape.delete(entity.a, "urn:x:b"),
    "q78": lambda: Person.delete(entity.a, "ex:b", context("u1")),
    "q79": lambda: OntologyGraph.create(
        id="urn:g", package="@a/b", attributed_to=entity.p1
    ).with_content(turtle('<a> "é\n" .')),
    "q80": lambda: (
        NamedGraph.select(NamedGraph.name, NamedGraph.attributed_to)
        .where(NamedGraph.modified > date(1970, 1, 1))
        .limit(2)
    ),
    "q81": lambda: OntologyGraph.select_all().for_id("urn:g"),
    "q82": lambda: Article.select(
        Article.topics.types(),
        Article.topics.as_(Topic).broader.select(Topic.name, Topic.broader.size()).limit(2),
    ),
    "q83": lambda: Article.select(Article.related.where(Article.topics == entity.t).title),
    "q84": lambda: Article.select(Article.title).where(
        Article.author.friends.all(Person.name != "x")
        & Article.sections.any(Section.subsections.none(Section.position > 1))
    ),
    "q85": lambda: Article.select(
        Article.sections.where(Section.subsections.any(Section.heading == "h")).subsections.heading
    ),
    "q86": lambda: (
        Article.select(Article.title)
        .order_by(Article.author.name.lower(), descending=True)
        .exclude(Article.author == entity.p)
        .exclude(PressReleaseShape)
    ),
    "q87": lambda: Person.select(Person.name).where(
        (Person.is_real_person | ~Person.is_real_person) & (Person.name == "a")
    ),
    "q88": lambda: Person.select(Person.name).where(Person.is_real_person == (Person.name == "a")),
    "q89": lambda: Person.select(Person.name).where(
        ~Person.friends.all(
            (Person.pets.any(Pet.best_friend.is_defined()) | (Person.name == "a"))
            & (Person.hobby == "b")
        )
    ),
    "q90": lambda: Person.select(Person.name).where(
        ~((Person.friends.any(Person.name == "a") | (Person.name == "b")) & (Person.hobby == "c"))
        | (Person.hobby == "d")
    ),
    "q91": lambda: Person.select(Person.name).where(
        ~(~(Person.name == "a") & ~(Person.hobby == "c"))
    ),
    "q92": lambda: Person.select(Person.name).where(
        (Person.pets.as_(Dog).size() > 1) & (Person.pets.as_(Dog).guard_dog_level == 3)
    ),
    "q93": lambda: Person.select(
        Person.pets.as_(Dog).select(Dog.guard_dog_level, Dog.best_friend).limit(1),
        Person.pets.as_(Dog),
        Person.first_pet.as_(Dog).select_all(),
    ),
    "q94": lambda: Person.select(Person.first_pet.as_(Dog).guard_dog_level + 1),
    "q95": lambda: Route.select(Route.iri).where(
        Route.one_or_more.any(Route.prefixed.startswith("a")) & (Route.aliases == "b")
    ),
    "q96": lambda: Person.select(
        Person.name.substr(2)
        .concat(Person.hobby.after("-"), Person.hobby.before("-"))
        .encode_for_uri()
    ),
    "q97": lambda: (
        Person.select(Person.name)
        .for_ids([entity.a, "ex:b", entity.a])
        .where(Person.label.is_defined())
        .offset(3)
    ),
    "q98": lambda: Person.upsert(
        best_friend=entity.b,
        birth_date=datetime(2020, 6, 1, 12, tzinfo=timezone(timedelta(hours=2))),
    ).for_id("_:x"),
    "q99": lambda: Person.select(
        Person.friends.friends.where(Person.name == "a").select(
            Person.friends.where(Person.name == "b").name
        )
    ),
    "q100": lambda: Person.select(
        a=Person.friends.select(b=Person.best_friend.select(c=Person.name.length()))
    ),
    "q101": lambda: Person.select(Person.name).where(
        (Person.hobby.default(Person.name) == "a")
        & (Person.birth_date.default(date(1970, 1, 1)) < fn.now())
    ),
}


@pytest.mark.parametrize("name", EXPECTED)
def test_json(name: str) -> None:
    text = QUERIES[name]().to_json()
    assert json.loads(text) == EXPECTED[name]
    assert text in (contract.ROOT / "tests" / "combinations.json").read_text(encoding="utf-8")


def test_all_have_an_answer() -> None:
    assert QUERIES.keys() == EXPECTED.keys()
