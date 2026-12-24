"""A mistake gets a message that says what to write instead."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any, cast

import pytest

from fixtures import Terms, entity, node
from fixtures.field_notes import Article
from fixtures.people import Metric, Person
from linked import (
    DraftGraph,
    Expr,
    FieldSet,
    Many,
    Node,
    One,
    Ordered,
    Package,
    Shape,
    ShapeError,
    TriplesBuilder,
    get_query_context,
    literal_property,
    object_property,
    set_query_context,
)
from linked.ontologies import rdfs

__linked_package__ = "messages"

ex = Terms("https://example.org/messages/")

# The mistakes are made on purpose, and type checkers would find most of them.
P: Any = Person
METRIC: Any = Metric
p: Any = node(Person)
m: Any = node(Metric)
a: Any = node(Article)
MOA: Any = p.name.equals("Moa")

QUERIES: dict[str, tuple[Callable[[], Any], str]] = {
    "a string for a node": (lambda: p.best_friend.equals("x"), r"write Node\('x'\)"),
    "a node question of a set": (lambda: p.friends.is_defined(), r"is_defined\(\) .*\.some\(\)"),
    "one of, of a set": (lambda: p.friends.one_of([entity.p1]), r"one_of\(\) has no single answer"),
    "a size on the right": (lambda: m.count.gt(m.scores.size()), r"put the \.size\(\) first"),
    "a size in a list": (lambda: p.friends.size().one_of([1]), r"\.equals\(1\)\.or_"),
    "a preload of a filter": (
        lambda: p.friends.where(lambda f: f.hobby.equals("Go")).preload_for(
            FieldSet.for_(Person, lambda p: p.name)
        ),
        r"\.where\(\.\.\.\)\.select",
    ),
    "a string as a list": (lambda: p.name.one_of("Moa"), "takes a list of values"),
    "an order of a set": (lambda: m.scores > 1, "holds several values"),
    "a method of a set": (lambda: p.nick_names.ucase(), r"has no \.ucase"),
    "a truth value of a relation": (lambda: bool(p.friends), r"\.size\(\)\.gt\(0\)"),
    "a filter in a condition": (
        lambda: p.friends.where(lambda f: f.hobby.equals("Go")).name.equals("x"),
        r"use \.some\(",
    ),
    "a quantifier as a field": (
        lambda: P.select(lambda p: p.friends.some(lambda f: f.name.equals("x"))),
        "cannot be a field",
    ),
    "a quantifier as a value": (
        lambda: p.name.equals(p.friends.some(lambda f: f.name.equals("x"))),
        "is no value",
    ),
    "a class as a field": (lambda: P.select(lambda p: Person), "is a class"),
    "a class as a value": (lambda: p.best_friend.id.str().equals(Person), "Person"),
    "nonsense as a field": (lambda: P.select(lambda p: 3), "cannot be selected"),
    "nonsense as the fields": (lambda: P.select(3), "written as a function"),
    "a property of the class": (lambda: P.name, r"lambda p: p\.name"),
    "nonsense as a value": (lambda: p.name.equals(object()), "cannot be used in a query"),
    "None as a value": (
        lambda: p.name.contains(None),
        r"\.is_not_defined\(\) or \.default_to\(\)",
    ),
    "a text in a logic": (lambda: MOA & "x", "combine conditions"),
    "a boolean property alone": (
        lambda: P.select().where(lambda p: p.is_real_person),
        r"\.equals\(True\)",
    ),
    "a condition for the function": (lambda: P.select().where(MOA), "written as a function"),
    "a condition that is none": (lambda: P.select().where(lambda p: True), "a condition is needed"),
    "a text for if_then": (lambda: Expr.if_then(p.name, 1, 2), "condition"),
    "an unknown attribute": (lambda: p.nam, "did you mean name"),
    "an unknown attribute of the class": (lambda: P.nam, "did you mean name"),
    "a wire label": (lambda: p.birthDate, "did you mean birth_date"),
    "nothing to exclude": (lambda: P.select().minus(lambda p: []), "needs a shape, a condition"),
    "mixed exclusions": (
        lambda: P.select().minus(lambda p: [p.name, p.name.equals("x")]),
        "must all be properties",
    ),
    "a node that is none": (lambda: P.select().for_(3), "a node is needed"),
    "exists of nothing": (lambda: P.exists(None), "needs a node"),
    "sorting by a size": (lambda: P.select().order_by(lambda p: p.friends.size()), "aggregate"),
    "a direction that is none": (
        lambda: P.select().order_by(lambda p: p.name, "down"),
        "ASC",
    ),
    "a subselect that runs": (
        lambda: p.friends.select(lambda f: f.name).to_json(),
        "is not for a nested select",
    ),
    "where on a subselect": (
        lambda: p.friends.select(lambda f: f.name).where(lambda f: f.name.equals("x")),
        r"\.where\(\.\.\.\)\.",
    ),
    "a field of another shape": (lambda: P.select(lambda p: p.count), "Person has no property"),
    "a field of an outer node": (
        lambda: P.select(lambda p: p.friends.select(lambda f: p.name)),
        "only its own parameter",
    ),
    "a cast to no shape": (lambda: p.pets.as_(int), "takes a shape class"),
    "a component of a relation": (
        lambda: p.best_friend.preload_for(p.friends.select(lambda f: f.name)),
        "a select of a shape, not of a relation",
    ),
    "a field set of nothing": (
        lambda: FieldSet.for_(P, cast("Any", [3])),
        "labels, field sets and dicts",
    ),
    "a triples read of no node": (lambda: TriplesBuilder.for_node(None), "absolute IRI"),  # type: ignore[arg-type]
    "a patch of nothing": (lambda: DraftGraph.patch_content("urn:graph:d"), "insert"),
    "a list and a comparison": (lambda: a.keywords.equals("x"), "is a list"),
    "an id that is a number": (lambda: P(id=3), "an id is an IRI"),
}


@pytest.mark.parametrize("mistake", QUERIES)
def test_queries(mistake: str) -> None:
    write, message = QUERIES[mistake]
    with pytest.raises(Exception, match=message) as caught:
        write()
    assert type(caught.value).__module__ == "linked.errors", repr(caught.value)


def declare(annotation: object, declaration: object, **options: Any) -> type[Shape]:
    """A shape with one property, `value`, declared when the test runs."""
    body = {"__annotations__": {"value": annotation}, "value": declaration, "__module__": __name__}
    metaclass: Any = type(Shape)
    shape: type[Shape] = metaclass("Declared", (Shape,), body, **options)
    return shape


DECLARATIONS: dict[str, tuple[Callable[[], Any], str]] = {
    "a relation of text": (
        lambda: declare(One[str], object_property(path=ex.value)),
        r"literal_property\(",
    ),
    "a text that is a relation": (
        lambda: declare(Many[Person], literal_property(path=ex.value)),
        r"object_property\(",
    ),
    "a relative path": (
        lambda: declare(One[str], literal_property(path="name")),
        "no step of a property path",
    ),
    "no path at all": (lambda: declare(One[str], cast("Any", literal_property)()), "path"),
    "an unknown type": (lambda: declare(One[bytes], literal_property(path=ex.value)), "bytes"),
    "one of many": (
        lambda: declare(One[str], literal_property(path=ex.value, max_count=3)),
        "Many",
    ),
    "a list with a count": (
        lambda: declare(Ordered[str], literal_property(path=ex.v, max_count=3)),
        "is a list",
    ),
    "owned text": (
        lambda: declare(Many[str], cast("Any", literal_property)(path=ex.value, contains=True)),
        "contains",
    ),
    "a taken path": (
        lambda: declare(One[str], literal_property(path=rdfs.label)),
        "has the path of the inherited property",
    ),
    "a second base URI": (
        lambda: (Package("twice"), Package("twice", base_uri="https://x.example/")),
        "already has the base URI",
    ),
}


@pytest.mark.parametrize("mistake", DECLARATIONS)
def test_declarations(mistake: str) -> None:
    write, message = DECLARATIONS[mistake]
    with pytest.raises(ShapeError, match=message):
        write()


def test_a_mistake_in_a_package_name() -> None:
    with pytest.raises(ShapeError):
        declare(One[str], literal_property(path=ex.value), package="")


def test_a_property_of_a_context() -> None:
    set_query_context("someone", entity.p1)
    try:
        assert get_query_context("someone", Person).name is not None
    finally:
        set_query_context("someone", None)


def test_a_node_is_an_iri() -> None:
    assert Node("https://example.org/a") == Node("https://example.org/a")
    assert str(ex.a) == "https://example.org/messages/a"
    with pytest.raises(Exception, match="IRI"):
        Node("")
