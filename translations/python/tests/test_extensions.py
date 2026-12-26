"""Literals of any datatype, query extensions, and paths with a shared end, beside the JSON."""

from __future__ import annotations

import json
from collections.abc import Iterator
from typing import Any

import pytest

from fixtures import entity
from fixtures.field_notes import Article, Booking, field
from fixtures.people import Dog, Person
from fixtures.span import Span, SpanExpr, SpanSet, span
from linked import (
    AnswerError,
    DatasetError,
    Expr,
    FieldSet,
    One,
    QueryError,
    QueryExtension,
    QueryFunction,
    Shape,
    ShapeError,
    TypedLiteral,
    ValidationError,
    ValueType,
    literal_property,
    query_extensions,
)
from linked.dataset import send
from linked.expressions import LiteralExpr, LiteralSet
from linked.extensions import _EXTENSIONS
from linked.ontologies import xsd
from stores import Stub

A1 = TypedLiteral("A-1", field.code)


def fields(query: Any) -> Any:
    return json.loads(query.to_json())["fields"]


@pytest.fixture
def extensions_as_before() -> Iterator[None]:
    before = dict(_EXTENSIONS)
    yield
    _EXTENSIONS.clear()
    _EXTENSIONS.update(before)


# --- typed literals


def test_a_typed_literal_is_its_text_and_its_datatype() -> None:
    assert TypedLiteral("A-1", "https://example.org/field/code") == A1
    assert len({A1, TypedLiteral("A-1", field.code), TypedLiteral("A-1", field.other)}) == 2
    assert Span("1..5") == TypedLiteral("1..5", field.span)
    assert A1 != "A-1"
    assert str(A1) == "A-1"
    assert repr(Span("1..5")) == "Span('1..5')"
    for text, datatype in ((1, field.code), ("a", ""), ("a", None)):
        with pytest.raises(QueryError, match="a typed literal"):
            TypedLiteral(text, datatype)  # type: ignore[arg-type]


def test_a_property_takes_literals_of_its_datatype() -> None:
    assert '"code":{"@value":"A-1"' in Booking.create(code=A1).to_json()
    refused: tuple[tuple[Any, str], ...] = (
        (lambda: Booking.create(code="A-1"), "Booking.code is a TypedLiteral"),  # type: ignore[arg-type]
        (lambda: Booking.create(during="1..5"), "Booking.during is a Span"),  # type: ignore[arg-type]
        (lambda: Booking.create(during=TypedLiteral("1..5", field.code)), "is a Span"),  # type: ignore[arg-type]
        (lambda: Article.update(title=A1).for_(entity.a), "values of its own datatype"),  # type: ignore[call-overload]
        (
            lambda: Article.update(title=TypedLiteral("a", xsd.string)).for_(entity.a),  # type: ignore[call-overload]
            "of its own datatype",
        ),
    )
    for write, problem in refused:
        with pytest.raises(ValidationError, match=problem):
            write().to_json()


@pytest.mark.parametrize("option", ["in_", "has_value", "default_value"])
def test_an_option_takes_no_typed_literal(option: str) -> None:
    given: Any = {option: [A1] if option == "in_" else A1}
    with pytest.raises(ShapeError, match="a shape cannot hold a typed literal"):
        literal_property(path=field.x, **given)


def read(query: Any, **values: Any) -> Any:
    return query.from_(entity.g)._read([{"id": "x:b", **values}])[0]


def test_reading_a_literal_with_its_datatype() -> None:
    booking = Booking.select(lambda b: [b.code, b.during, b.breaks])
    for of, text in (("datatype", "lexical"), ("@type", "@value")):
        found = read(
            booking,
            code={text: "A-1", of: field.code.id},
            during={text: "1..5", of: field.span.id},
            breaks=[{text: "2..3", of: field.span.id}, {text: "none", of: field.span.id}],
        )
        assert found.code == A1
        assert type(found.during) is Span
        assert [type(each) for each in found.breaks] == [Span, TypedLiteral]
        assert found.breaks[1] == TypedLiteral("none", field.span)
    plain = read(booking, code="A-1", during="1..5", breaks=["2..3"])
    assert (plain.code, plain.during, plain.breaks) == (A1, Span("1..5"), [Span("2..3")])
    assert read(booking, breaks=[]).code is None
    for wrong in (4, True, ["a"], {"lexical": "a"}, {"@value": 1, "@type": field.code.id}):
        with pytest.raises(AnswerError, match="for code, not a literal with its datatype"):
            read(booking, code=wrong)


def test_reading_a_literal_that_was_not_expected() -> None:
    typed = {"@value": "1..5", "@type": field.span.id}
    long = Booking.select(lambda b: {"long": b.during.widen(1), "title": b.name})
    assert read(long, long=typed)["long"] == Span("1..5")
    assert read(long, title=typed)["title"] == "1..5"
    # Those of XSD are written as JSON has them.
    with pytest.raises(AnswerError, match="for title, not a text"):
        read(long, title={"@value": "a", "@type": xsd.string.id})


def test_what_was_written_is_read_as_it_was_given() -> None:
    answer = {"id": "x:b", "during": {"lexical": "1..5", "datatype": field.span.id}}
    assert Booking.create(during=Span("1..5"))._read(answer).during == Span("1..5")


# --- extensions


def test_a_value_is_what_its_property_is_in_a_query() -> None:
    def look(b: type[Booking]) -> list[Any]:
        assert type(b.during) is SpanExpr
        assert type(b.breaks) is SpanSet
        return [b.name]

    Booking.select(look)
    assert Booking.__shape__.by_attribute["during"].datatype == field.span
    assert query_extensions() == (span,)


def test_an_extension_of_other_names_takes_the_same_place(extensions_as_before: None) -> None:
    again = QueryExtension("span", functions={"measure": QueryFunction(field.measure)})
    assert query_extensions() == (again,)
    with pytest.raises(QueryError, match="span has no function 'widen'"):
        again.call("widen", 1)
    # Its datatypes are free again.
    QueryExtension("other", values=[Span])


def test_what_a_value_type_needs() -> None:
    with pytest.raises(ShapeError, match="needs its datatype"):

        class NoDatatype(ValueType[LiteralExpr, LiteralSet[LiteralExpr]]):
            pass

    with pytest.raises(ShapeError, match="needs its classes"):

        class NoClasses(ValueType, datatype=field.x):  # type: ignore[type-arg]
            pass

    with pytest.raises(ShapeError, match=r"Other\.during has Span values, whose datatype is"):

        class Other(Shape):
            during: One[Span] = literal_property(path=field.x, datatype=field.code)

    class Later(Span):
        """Of the same datatype."""

    assert Later("1..2").datatype == field.span


def test_aggregates_of_an_extension_are_aggregates() -> None:
    def grouped(**fields: Any) -> Any:
        return Booking.select(
            lambda b: {"name": b.name, **{key: of(b) for key, of in fields.items()}}
        ).group_by("name")

    long = grouped(all=lambda b: b.during.hull().measure()).having("all", lambda n: n.gt(3))
    assert json.loads(long.to_json())["having"][1][0] == "span.measure"
    with pytest.raises(QueryError, match="neither a key nor an aggregate"):
        grouped(long=lambda b: b.during.measure())
    with pytest.raises(QueryError, match="mixes an aggregate"):
        grouped(mixed=lambda b: b.during.hull().overlaps(b.during))


def test_a_path_that_is_given_to_an_extension_keeps_its_node() -> None:
    made = Booking.select(
        lambda b: Booking.match(
            lambda o: o.during.overlaps(b.during).and_(
                o.during.widen(b.during.measure()) == b.during
            )
        ).select(lambda o: {"x": o.during.overlaps(b.during)})
    ).to_json()
    assert made.count('{"@path":"^.during"}') == 4
    assert made.count('"requires":["span"]') == 1


class Known(Stub):
    supports = ()

    def __init__(self, *supports: str) -> None:
        self.supports = supports  # type: ignore[assignment]
        self.sent: list[str] = []

    def answer(self, wire: str) -> Any:
        self.sent.append(wire)
        return [] if '"op":"count"' not in wire else 0


def test_what_calls_an_extension_goes_only_to_a_store_that_has_it() -> None:
    def long(b: type[Booking]) -> Any:
        return b.during.measure() > 3

    calling: tuple[Any, ...] = (
        Booking.select(lambda b: b.name).where(long),
        Booking.select(lambda b: b.name).order_by(lambda b: b.during.measure()),
        Booking.select(lambda b: b.name).minus(long),
        Booking.select(lambda b: Booking.match(long)),
        Booking.select(lambda b: b.name).where(long).count(),
        Booking.update(name="Hall").where(long),
        Booking.update(lambda b: {"during": b.during.widen(1)}).for_all(),
        Booking.delete_where(long),
    )
    store = Known("ask", "min", "max", "groupBy")
    for query in calling:
        assert '"requires":["span"]' in query.to_json()
        with pytest.raises(DatasetError, match="needs span"):
            send(query, store)
    assert store.sent == []
    # A count leaves the fields out, and with them what they call.
    assert "requires" not in Booking.select(lambda b: {"x": b.during.measure()}).count().to_json()


def test_a_create_calls_nothing() -> None:
    created = Booking.create(during=SpanExpr(span.call("widen", Span("1..5"), 1)))
    with pytest.raises(QueryError, match="a create has no node to compute from"):
        created.to_json()


# --- paths that end at the same node


def test_a_name_for_an_end_stays_with_the_path() -> None:
    assert fields(
        Person.select(
            lambda p: [
                p.pets.shared_as("a").as_(Dog),
                p.friends.shared_as("b").where(lambda f: f.name.equals("Moa")),
                p.nick_names.shared_as("c").where(lambda n: n.equals("Go")),
                p.hobby.shared_as("d").shared_as("e"),
                Article.match().shared_as("a"),
                p.friends.shared_with(p.pets.shared_as("a")).select(lambda f: f.name),
            ]
        )
    ) == [
        {"pets": {"sharedAs": "a"}},
        {"friends": {"sharedAs": "b", "where": {"name": "Moa"}, "whereIndex": 0}},
        {"nickNames": {"sharedAs": "c", "where": {"": "Go"}, "whereIndex": 0}},
        {"hobby": {"sharedAs": "e"}},
        {"match(Article)": {"sharedAs": "a"}},
        {"friends": {"sharedAs": "a", "fields": ["name"]}},
    ]


def test_a_component_can_name_an_end() -> None:
    card = FieldSet.for_(Person, lambda p: p.hobby.shared_as("hobby"))
    query = Person.select(lambda p: p.name).preload(lambda p: p.friends, card)
    assert '"requires":["sharedNodes"]' in query.to_json()
    with pytest.raises(QueryError, match="the paths with the name 'hobby' decide"):
        query.count()


def test_a_name_that_would_be_lost() -> None:
    refused: tuple[tuple[Any, str], ...] = (
        (lambda p: p.friends.shared_as("m").size(), "their count cannot have it"),
        (lambda p: p.friends.shared_as("m").types(), "goes on from it"),
        (lambda p: p.friends.select(lambda f: p.hobby.shared_as("m")), "a node around it"),
        (lambda p: p.hobby.shared_with("m"), "takes a path that has a name"),
        (lambda p: p.hobby.ucase().shared_as("m"), "a property is needed"),
        (lambda p: Expr.now().shared_as("m"), "a property is needed"),
    )
    for select, problem in refused:
        with pytest.raises(QueryError, match=problem):
            Person.select(select)
