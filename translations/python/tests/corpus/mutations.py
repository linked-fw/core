"""Creating, updating, upserting and deleting, and the checks on the data."""

import math
from datetime import UTC, date, datetime, timedelta, timezone
from functools import reduce

from fixtures import data, entity
from fixtures.field_notes import Article, Entry, Notice, PressReleaseShape, Section, Topic, field
from fixtures.people import Dog, Employee, Metric, Person
from linked import (
    UNSET,
    Expr,
    Node,
    Shape,
    change,
    get_query_context,
    rdf_list,
)

from . import cases, not_expressible, refused

NO_GRAPH = "a mutation has no way to name a graph: DSL-JSON never carries it"

cases(
    "create",
    {
        "literals": lambda: Person.create(name="Test Create", hobby="Chess"),
        "order": lambda: Person.create(hobby="Chess", name="Test Create"),
        "every-kind": lambda: Person.create(
            name="Moa",
            birth_date=datetime(1990, 5, 17, tzinfo=UTC),
            is_real_person=True,
            nick_names=["Mo", "M"],
        ),
        "reference": lambda: Person.create(name="Moa", best_friend=entity.p2),
        "references": lambda: Person.create(friends=[entity.p2, entity.p3]),
        "single-in-list": lambda: Person.create(nick_names="Mo"),
        "empty-list": lambda: Person.create(name="Moa", friends=[]),
        "nothing": lambda: Person.create(),
        "id": lambda: Person.create(name="Moa", id="https://data.example.org/moa"),
        "id-reserved-key": lambda: Person.create(id=data.moa, name="Moa"),
        "prefixed-ids": lambda: Person.create(
            id="ex:moa",
            name="Moa",
            best_friend=Node("ex:jinx"),
            friends=[Person(id="ex:quinn", name="Quinn")],
        ),
        "with-prefixed-id": lambda: Person.create(name="Moa").with_id("ex:moa"),
        "with-id": lambda: Person.create(name="Moa").with_id("https://data.example.org/moa"),
        "undefined": lambda: Person.create(name="Moa", hobby=UNSET),
        "null": lambda: Person.create(name="Moa", hobby=None),
        "expression": lambda: Person.create(name="Moa", birth_date=Expr.now()),
        "inherited": lambda: Employee.create(name="Moa", department="Sales"),
        "constrained": lambda: Article.create(
            code="NL-12",
            title="Birds of the delta",
            status="draft",
            rating=4.5,
            word_count=1200,
            tags=["birds", "delta"],
            published=False,
            published_on=date(2024, 3, 1),
            topics=[field.Topic1],
            license=field.CC0,
            sources=["field notes", entity.s1],
        ),
        "builder-iri": lambda: Person.create(name="Moa"),
        "last-set-wins": lambda: Person.create(hobby="Go"),
    },
)
refused(
    "create",
    {"unknown-property": lambda: Person.create(nope=1)},  # type: ignore[call-arg]
)
not_expressible(
    "create",
    {
        "no-data": "create() always has data, possibly none: that is the case create/nothing",
        "into": NO_GRAPH,
        "into-empty": NO_GRAPH,
    },
)

cases(
    "create.nested",
    {
        "object": lambda: Person.create(name="Moa", best_friend=Person(name="Jinx")),
        "list": lambda: Person.create(friends=[entity.p2, Person(name="New Friend")]),
        "deep": lambda: Person.create(
            name="A",
            best_friend=Person(name="B", best_friend=Person(name="C", friends=[Person(name="D")])),
        ),
        "id": lambda: Person.create(name="Moa", best_friend=Person(id=data.jinx, name="Jinx")),
        "id-reserved-key": lambda: Person.create(
            name="Moa", best_friend=Person(name="Jinx", id="https://data.example.org/jinx")
        ),
        "id-only": lambda: Person.create(name="Moa", best_friend=Person(id=data.jinx)),
        "subclass": lambda: Person.create(name="Moa", pets=[Dog(guard_dog_level=3)]),
        "subclass-with-id": lambda: Person.create(
            name="Moa", first_pet=Dog(guard_dog_level=3, id=data.rex)
        ),
        "same-shape": lambda: Person.create(name="Moa", best_friend=Person(name="Jinx")),
        "shape-for-unshaped": lambda: Article.update(main_topic=Topic(name="Birds")).for_(  # type: ignore[call-overload]
            entity.a1
        ),
        "owned": lambda: Article.update(
            sections=[
                Section(
                    heading="One", position=1, subsections=[Section(heading="One.a", position=1)]
                )
            ]
        ).for_(entity.a1),
    },
)
refused(
    "create.nested",
    {
        "foreign-shape": lambda: Person.create(
            name="Moa",
            first_pet=Metric(count=1),  # type: ignore[arg-type]
        ),
        "unknown-nested": lambda: Person.create(
            best_friend=Person(nope=1)  # type: ignore[call-arg]
        ),
        "nested-list": lambda: Person.create(
            friends=[[entity.p2]]  # type: ignore[list-item]
        ),
    },
)
not_expressible(
    "create.nested",
    {"unshaped": "a described node is an instance of a shape, so its shape is always known"},
)

cases(
    "update",
    {
        "one": lambda: Person.update(hobby="Chess").for_(entity.p1),
        "prefixed-references": lambda: Person.update(
            best_friend=Node("ex:p2"), friends=change(add=[Node("ex:p3")], remove=[Node("ex:p4")])
        ).for_(Node("ex:p1")),
        "string-id": lambda: Person.update(hobby="Chess").for_("https://data.example.org/p1"),
        "prefixed-id": lambda: Person.update(hobby="Chess").for_("ex:p1"),
        "blank-id": lambda: Person.update(hobby="Chess").for_("_:b1"),
        "plain-id": lambda: Person.update(hobby="Chess").for_("p1"),
        "several": lambda: Person.update(hobby="Chess", name="Moa", is_real_person=False).for_(
            entity.p1
        ),
        "unset-undefined": lambda: Person.update(hobby=UNSET).for_(entity.p1),
        "unset-null": lambda: Person.update(hobby=None).for_(entity.p1),
        "unset-set": lambda: Person.update(friends=UNSET).for_(entity.p1),
        "replace-set": lambda: Person.update(friends=[entity.p2]).for_(entity.p1),
        "replace-empty": lambda: Person.update(friends=[]).for_(entity.p1),
        "replace-literals": lambda: Person.update(nick_names=["Mo", "M"]).for_(entity.p1),
        "nested": lambda: Person.update(best_friend=Person(name="Bestie")).for_(entity.p1),
        "nested-id": lambda: Person.update(best_friend=Person(id=data.bestie, name="Bestie")).for_(
            entity.p1
        ),
        "reference": lambda: Person.update(best_friend=entity.p2).for_(entity.p1),
        "date": lambda: Person.update(birth_date=datetime(2020, 1, 1, tzinfo=UTC)).for_(entity.p1),
        "nothing": lambda: Person.update().for_(entity.p1),
        "partial": lambda: Article.update(status="published").for_(entity.a1),
        "builder": lambda: Person.update(hobby="Chess").for_(entity.p1),
        "last-target-wins": lambda: Person.update(hobby="Chess").for_(entity.p2),
    },
)
refused(
    "update",
    {
        "no-target": lambda: Person.update(hobby="Chess"),
        "top-level-id": lambda: Person.update(id=data.p1, hobby="Chess").for_(entity.p1),
        "unknown-prefix": lambda: Person.update(hobby="Chess").for_("nope:p1"),
    },
)
not_expressible(
    "update",
    {
        "no-data": "update() always has data, possibly none: that is the case update/nothing",
        "into": NO_GRAPH,
    },
)

cases(
    "update.bulk",
    {
        "all": lambda: Person.update(hobby="Chess").for_all(),
        "where": lambda: Person.update(hobby="Archived").where(lambda p: p.hobby.equals("Chess")),
        "where-and": lambda: Person.update(hobby="Archived").where(
            lambda p: p.hobby.equals("Chess").and_(p.is_real_person.equals(False))
        ),
        "where-quantifier": lambda: Person.update(hobby="Social").where(
            lambda p: p.friends.some(lambda f: f.name.equals("Moa"))
        ),
        "where-computed": lambda: Person.update(hobby="Archived").where(
            lambda p: p.name.strlen().gt(3)
        ),
        # Here the nodes to write to are said once; core replaces. This is what it ends up with.
        "all-after-one": lambda: Person.update(hobby="Chess").for_all(),
        "where-after-all": lambda: (
            Person.update(hobby="Chess").for_all().where(lambda p: p.name.equals("Moa"))
        ),
        "where-twice": lambda: (
            Person.update(hobby="Chess")
            .where(lambda p: p.name.equals("Moa"))
            .where(lambda p: p.hobby.equals("Go"))
        ),
        "where-node": lambda: Person.update(hobby="Chess").where(
            lambda p: p.equals(entity.p1).and_(p.name.equals("Moa"))
        ),
        "one-after-one": lambda: Person.update(hobby="Chess").for_(entity.p2),
    },
)
refused(
    "update.bulk",
    {
        "one-after-where": lambda: (
            Person.update(hobby="Chess").where(lambda p: p.name.equals("Moa")).for_(entity.p1)
        ),
        "where-after-one": lambda: (
            Person.update(hobby="Chess").for_(entity.p1).where(lambda p: p.name.equals("Moa"))
        ),
        "all-after-where": lambda: (
            Person.update(hobby="Chess").where(lambda p: p.name.equals("Moa")).for_all()
        ),
    },
)

cases(
    "update.expression",
    {
        "callback": lambda: Dog.update(lambda p: {"guard_dog_level": p.guard_dog_level + 1}).for_(
            entity.d1
        ),
        "mixed": lambda: Person.update(lambda p: {"name": "Bob", "hobby": p.hobby.ucase()}).for_(
            entity.p1
        ),
        "nested-path": lambda: Person.update(lambda p: {"hobby": p.best_friend.name.ucase()}).for_(
            entity.p1
        ),
        "two-fields": lambda: Person.update(
            lambda p: {"name": p.best_friend.name.ucase(), "hobby": p.best_friend.hobby.lcase()}
        ).for_(entity.p1),
        "now": lambda: Person.update(birth_date=Expr.now()).for_(entity.p1),
        "if-then": lambda: Metric.update(
            lambda p: {"count": Expr.if_then(p.count.gt(10), 10, p.count + 1)}
        ).for_(entity.m1),
        "for-all": lambda: Metric.update(lambda p: {"count": p.count + 1}).for_all(),
        "where": lambda: Metric.update(lambda p: {"count": p.count + 1}).where(
            lambda p: p.count.lt(10)
        ),
        "dates": lambda: Metric.update(lambda p: {"count": p.joined_on.year()}).for_(entity.m1),
        "aggregate": lambda: Metric.update(count=Expr.count()).for_(entity.m1),
        "size": lambda: Metric.update(lambda p: {"count": p.count + p.scores.size()}).for_(
            entity.m1
        ),
    },
)

cases(
    "update.set-change",
    {
        "add": lambda: Person.update(friends=change(add=[entity.p2])).for_(entity.p1),
        "remove": lambda: Person.update(friends=change(remove=[entity.p2])).for_(entity.p1),
        "both": lambda: Person.update(friends=change(remove=[entity.p3], add=[entity.p2])).for_(
            entity.p1
        ),
        "single-add": lambda: Person.update(friends=change(add=entity.p2)).for_(entity.p1),
        "single-remove": lambda: Person.update(friends=change(remove=entity.p2)).for_(entity.p1),
        "add-nested": lambda: Person.update(
            friends=change(add=[Person(name="New"), entity.p2])
        ).for_(entity.p1),
        "add-subclass": lambda: Person.update(pets=change(add=[Dog(guard_dog_level=1)])).for_(
            entity.p1
        ),
    },
)
refused(
    "update.set-change",
    {
        "add-literals": lambda: Person.update(nick_names=change(add=["Mo"])).for_(entity.p1),  # type: ignore[list-item]
        "remove-literals": lambda: Person.update(nick_names=change(remove=["Mo"])).for_(entity.p1),  # type: ignore[list-item]
    },
)
not_expressible(
    "update.bulk",
    {
        "all-list": "for_all() of an update has no parameter, so Python refuses the list",
        "all-empty-list": "for_all() of an update has no parameter, so Python refuses the list",
    },
)
not_expressible("update.set-change", {"other-key": "change() takes add and remove only"})

cases(
    "upsert",
    {
        "one": lambda: Person.upsert(name="Moa").for_(entity.p1),
        "nested": lambda: Person.upsert(name="Moa", best_friend=Person(name="Jinx")).for_(
            entity.p1
        ),
        "set-change": lambda: Person.upsert(friends=change(add=[entity.p2])).for_(entity.p1),
        "builder": lambda: Person.upsert(name="Moa").for_("ex:p1"),
    },
)
refused(
    "upsert",
    {
        "no-target": lambda: Person.upsert(name="Moa"),
        "top-level-id": lambda: Person.upsert(id=data.p1, name="Moa").for_(entity.p1),
    },
)
not_expressible(
    "upsert",
    {
        "for-all": "an upsert has for_id() only, it has no for_all()",
        "where": "an upsert has for_id() only, it has no where()",
    },
)

cases(
    "delete",
    {
        "prefixed-reference": lambda: Person.delete(Node("ex:p1")),
        "one": lambda: Person.delete(entity.p1),
        "several": lambda: Person.delete([entity.p1, entity.p2]),
        "strings": lambda: Person.delete(["ex:p1", "https://data.example.org/p2"]),
        "string": lambda: Person.delete("ex:p1"),
        "duplicate": lambda: Person.delete([entity.p1, entity.p1]),
        "all": lambda: Person.delete_all(),
        "all-builder": lambda: Person.delete_all(),
        "where": lambda: Person.delete_where(lambda p: p.hobby.equals("Chess")),
        "where-builder": lambda: Person.delete_where(lambda p: p.name.strlen().gt(3)),
        "where-quantifier": lambda: Person.delete_where(
            lambda p: p.friends.none(lambda f: f.name.is_defined())
        ),
        "builder-ids": lambda: Person.delete(*[entity.p1]),
        "where-twice": lambda: Person.delete_where(lambda p: p.name.equals("Moa")).where(
            lambda p: p.hobby.equals("Go")
        ),
        "where-after-all": lambda: Person.delete_all().where(lambda p: p.name.equals("Moa")),
    },
)
refused(
    "delete",
    {
        "none": lambda: Person.delete([]),
        "where-after-ids": lambda: Person.delete(entity.p1).where(lambda p: p.name.equals("Moa")),
    },
)
not_expressible(
    "delete",
    {
        "no-mode": "a delete starts as delete(...), delete_where(...) or delete_all()",
        "all-after-where": "a delete starts as delete_all(); no step makes it one",
        "into": NO_GRAPH,
        "all-list": "delete_all() has no parameter, so Python refuses the list",
        "all-builder-list": "delete_all() has no parameter, so Python refuses the list",
    },
)

cases(
    "delete.shapeless",
    {
        "one": lambda: Shape.delete(entity.p1),
        "several": lambda: Shape.delete([entity.p1, entity.p2]),
        "builder": lambda: Shape.delete("ex:p1"),
    },
)
refused(
    "delete.shapeless",
    {
        "none": lambda: Shape.delete([]),
        "where": lambda: Shape.delete(entity.p1).where(lambda p: p.id.is_iri()),
    },
)
not_expressible(
    "delete.shapeless",
    {
        "all": "delete_all() starts a delete of its own, it cannot follow delete(node)",
        "into": NO_GRAPH,
    },
)

cases(
    "mutation.lists",
    {
        "literals": lambda: Article.update(keywords=["b", "a", "b"]).for_(entity.a1),
        "nodes": lambda: Article.update(contributors=[entity.p2, entity.p1]).for_(entity.a1),
        "mixed": lambda: Article.update(references=["Atlas", entity.p1]).for_(entity.a1),
        "numbers": lambda: Article.update(references=[1, 2.5, True]).for_(entity.a1),  # type: ignore[list-item]
        "empty": lambda: Article.update(keywords=[]).for_(entity.a1),
        "unset": lambda: Article.update(keywords=UNSET).for_(entity.a1),
        "chain": lambda: Article.update(extra=rdf_list(["a", entity.p1])).for_(entity.a1),
        "chain-base": lambda: Article.update(
            extra=rdf_list(["a", "b"], base="https://data.example.org/list")
        ).for_(entity.a1),
        "chain-empty": lambda: Article.update(extra=rdf_list([])).for_(entity.a1),
        "date-member": lambda: Article.update(references=[date(2020, 1, 1)]).for_(entity.a1),  # type: ignore[list-item]
    },
)
refused(
    "mutation.lists",
    {
        "not-a-list": lambda: Article.update(keywords="a").for_(entity.a1),
        "add": lambda: Article.update(keywords=change(add=[entity.p1])).for_(entity.a1),  # type: ignore[call-overload]
        "node-in-literals": lambda: Article.update(keywords=[entity.p1]).for_(entity.a1),
        "literal-in-nodes": lambda: Article.update(contributors=["p1"]).for_(entity.a1),  # type: ignore[list-item]
    },
)

cases(
    "validation",
    {
        "nested-required-update": lambda: Article.update(sections=[Section(position=1)]).for_(
            entity.a1
        ),
        "bounds": lambda: Article.update(rating=5, word_count=1).for_(entity.a1),
        "pattern-flags": lambda: Entry.update(code="nl-12").for_(entity.e1),
        "deactivated": lambda: Article.update(remarks=[entity.p1]).for_(entity.a1),
        "undefined-required": lambda: Section.update(heading=UNSET).for_(entity.s1),
        "undefined-required-create": lambda: Section.create(heading=UNSET, position=1),
        "mixed-kind": lambda: Article.update(sources=["x", entity.p1]).for_(entity.a1),
        "equals-not-checked": lambda: Article.update(
            published_on=date(2024, 1, 2), updated_at=datetime(2024, 1, 1, tzinfo=UTC)
        ).for_(entity.a1),
    },
)
refused(
    "validation",
    {
        "missing-required": lambda: Section.create(position=1),
        "nested-required": lambda: Article.create(
            code="NL-1", title="x", sections=[Section(position=1)]
        ),
        "null-required": lambda: Section.update(heading=None).for_(entity.s1),
        "too-many": lambda: Person.create(name=["a", "b"]),  # type: ignore[arg-type]
        "disallowed": lambda: PressReleaseShape.update(legacy_id="x").for_(entity.r1),
        "disallowed-computed": lambda: PressReleaseShape.update(legacy_id=Expr.now()).for_(
            entity.r1
        ),
        "disallowed-context": lambda: PressReleaseShape.update(
            legacy_id=get_query_context("user")
        ).for_(entity.r1),
        "literal-for-relation": lambda: Person.create(
            best_friend="Moa"  # type: ignore[arg-type]
        ),
        "node-for-literal": lambda: Person.create(name=entity.p1),
        "string-for-integer": lambda: Metric.create(count="1"),  # type: ignore[arg-type]
        "fraction-for-integer": lambda: Metric.create(count=1.5),  # type: ignore[arg-type]
        "fraction-for-long": lambda: Metric.create(views=1.5),  # type: ignore[arg-type]
        "string-for-date": lambda: Person.create(
            birth_date="2020-01-01"  # type: ignore[arg-type]
        ),
        "string-for-boolean": lambda: Person.create(
            is_real_person="true"  # type: ignore[arg-type]
        ),
        "number-for-string": lambda: Article.update(title=1).for_(entity.a1),  # type: ignore[call-overload]
        "nan": lambda: Metric.create(score=math.nan),
        "infinity": lambda: Metric.create(rating=math.inf),
        "bad-time": lambda: Article.update(embargo="25:00:00").for_(entity.a1),
        "min-inclusive": lambda: Article.update(rating=-1).for_(entity.a1),
        "max-inclusive": lambda: Article.update(rating=5.1).for_(entity.a1),
        "min-exclusive": lambda: Article.update(word_count=0).for_(entity.a1),
        "max-exclusive": lambda: Article.update(word_count=1000000).for_(entity.a1),
        "min-length": lambda: Article.update(title="").for_(entity.a1),
        "max-length": lambda: PressReleaseShape.update(title="x" * 81).for_(entity.r1),
        "pattern": lambda: Entry.update(code="NL12").for_(entity.e1),
        "in": lambda: Article.update(status="lost").for_(entity.a1),
        "in-node": lambda: Article.update(license=field.GPL).for_(entity.a1),
        "added-value": lambda: Person.update(nick_names=change(add=[entity.p1])).for_(entity.p1),
        "deep": lambda: Person.create(
            best_friend=reduce(
                lambda friend, _: Person(best_friend=friend),
                range(10),
                Person(is_real_person="true"),  # type: ignore[arg-type]
            )
        ),
    },
)

cases(
    "validation.patterns",
    {
        "blank-no-break": lambda: Notice.create(blank="\xa0"),
        "blank-byte-order-mark": lambda: Notice.create(blank="\ufeff"),
        "blank-line-separator": lambda: Notice.create(blank="\u2028"),
        "unit-next-line": lambda: Notice.create(unit="\x85"),
        "point": lambda: Notice.create(point="\U0001f3bb"),
        "dashed": lambda: Notice.create(dashed="1-x"),
        "letter": lambda: Notice.create(letter="S"),
        "line": lambda: Notice.create(line="no\u2028ok"),
        "folded-long-s": lambda: Notice.create(folded="\u017f"),
        "folded-kelvin": lambda: Notice.create(folded="\u212a"),
        "edge-other": lambda: Notice.create(edge="\xe9x"),
    },
)
refused(
    "validation.patterns",
    {
        "blank-next-line": lambda: Notice.create(blank="\x85"),
        "blank-separator": lambda: Notice.create(blank="\x1c"),
        "digits": lambda: Notice.create(digits="\u0663"),
        "digits-line-end": lambda: Notice.create(digits="12\n"),
        "word": lambda: Notice.create(word="\xe9"),
        "unit": lambda: Notice.create(unit="\U0001f3bb"),
        "unit-line-separator": lambda: Notice.create(unit="\u2028"),
        "unit-return": lambda: Notice.create(unit="\r"),
        "dashed-other": lambda: Notice.create(dashed="a"),
        "letter-kelvin": lambda: Notice.create(letter="\u212a"),
        "letter-long-s": lambda: Notice.create(letter="\u017f"),
        "line-other": lambda: Notice.create(line="nok"),
        "folded-other": lambda: Notice.create(folded="\xe9"),
        "edge-long-s": lambda: Notice.create(edge="\u017fx"),
    },
)

cases(
    "values.booleans",
    {
        "true": lambda: Person.create(is_real_person=True),
        "false": lambda: Person.create(is_real_person=False),
    },
)

cases(
    "values.dates",
    {
        "midnight": lambda: Person.create(birth_date=datetime(2020, 1, 1, tzinfo=UTC)),
        "milliseconds": lambda: Person.create(
            birth_date=datetime(2020, 2, 29, 23, 59, 59, 7_000, tzinfo=UTC)
        ),
        "offset": lambda: Person.create(
            birth_date=datetime(2020, 1, 1, 0, 30, tzinfo=timezone(timedelta(hours=2)))
        ),
        "before-epoch": lambda: Person.create(birth_date=datetime(1899, 12, 31, 12, tzinfo=UTC)),
        "early-year": lambda: Person.create(birth_date=datetime(99, 3, 1, tzinfo=UTC)),
        "date-only-datatype": lambda: Metric.create(joined_on=date(2024, 12, 31)),
        "time": lambda: Article.update(embargo="14:30:00.250Z").for_(entity.a1),
        "date-only-with-time": lambda: Metric.create(
            joined_on=datetime(2024, 12, 31, 14, 30, tzinfo=UTC)
        ),
    },
)

cases(
    "values.numbers",
    {
        "integer": lambda: Metric.create(count=1, score=1.0),
        "negative": lambda: Metric.create(count=-17, score=-0.25),
        "decimal": lambda: Metric.create(score=0.1, rating=3.141592653589793),
        "sum": lambda: Metric.create(score=0.1 + 0.2),
        "large": lambda: Metric.create(rating=1e20, score=1.2345678901234568e20),
        "exponent": lambda: Metric.create(rating=1e21, score=1.5e300),
        "small": lambda: Metric.create(rating=0.000001, score=0.00000123),
        "small-exponent": lambda: Metric.create(rating=1e-7, score=1.5e-10),
        "negative-zero": lambda: Metric.create(score=-0.0),
        "max-safe": lambda: Metric.create(views=9_007_199_254_740_991),
        "where": lambda: Metric.select(lambda p: p.count).where(
            lambda p: p.rating.gt(1e21).and_(p.score.lt(1e-07))
        ),
        "double-extremes": lambda: Metric.create(rating=1.7976931348623157e308, score=5e-324),
    },
)

cases(
    "values.strings",
    {
        "quotes": lambda: Person.create(name='Say "hi" \\ bye'),
        "control": lambda: Person.create(name="a\nb\tc\rd\be\ff\x00g\x1fh\x7fi"),
        "unicode": lambda: Person.create(name="Zoë Größe 日本語 ñ", hobby="🎻🧗🏽"),
        "line-separators": lambda: Person.create(name="a\u2028b\u2029c"),
        "slash-html": lambda: Person.create(name="</script> & <b>'x'</b>"),
        "lone-surrogate": lambda: Person.create(name="a\ud83dz"),
        "empty": lambda: Person.create(name=""),
        "where": lambda: Person.select(lambda p: p.name).where(lambda p: p.name.equals('"Zoë"\n')),
        "looks-like-iri": lambda: Person.create(name="https://example.org/x"),
        "looks-like-tag": lambda: Person.create(name="@id"),
    },
)
