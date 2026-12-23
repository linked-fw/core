"""A mistake gets a message that says what to write instead."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import pytest

from fixtures import entity
from fixtures.field_notes import Article
from fixtures.people import Metric, Person
from linked import (
    DraftGraph,
    FieldSet,
    Many,
    Namespace,
    Node,
    One,
    Ordered,
    Package,
    Shape,
    ShapeError,
    Triples,
    context,
    fn,
    prop,
    rdfs,
    set_context,
)

__linked_package__ = "messages"

ex = Namespace("https://example.org/messages/")

# The mistakes are made on purpose, and type checkers would find most of them.
P: Any = Person
A: Any = Article
M: Any = Metric
MOA: Any = Person.name == "Moa"

QUERIES: dict[str, tuple[Callable[[], Any], str]] = {
    "a string for a node": (lambda: P.best_friend == "x", r"write Node\('x'\)"),
    "a node question of a set": (lambda: P.friends.is_defined(), r"is_defined\(\) .*\.any\(\)"),
    "one of, of a set": (lambda: P.friends.in_([entity.p1]), r"in_\(\) has no single answer"),
    "a size on the right": (lambda: M.count > M.scores.size(), r"put the \.size\(\) first"),
    "a size in a list": (lambda: P.friends.size().in_([1]), r"\(size == 1\) \|"),
    "a preload of a filter": (
        lambda: P.friends.where(MOA).preload(FieldSet(Person, P.name)),
        r"\.where\(\.\.\.\)\.select",
    ),
    "a string as a list": (lambda: P.name.in_("Moa"), "takes a list of values"),
    "an order of a set": (lambda: M.scores > 1, "holds several values"),
    "a method of a set": (lambda: P.nick_names.upper(), r"has no \.upper"),
    "a truth value of a relation": (lambda: bool(P.friends), r"\.size\(\) > 0"),
    "a filter in a condition": (lambda: P.friends.where(MOA).name == "x", r"use \.any\("),
    "a quantifier as a field": (lambda: P.select(P.friends.any(MOA)), "cannot be a field"),
    "a quantifier as a value": (lambda: P.name == P.friends.any(MOA), "is no value"),
    "a class as a field": (lambda: P.select(Person), r"with \.id"),
    "a class as a value": (lambda: P.best_friend.id.to_str() == Person, r"use Person\.id"),
    "nonsense as a field": (lambda: P.select(3), "cannot be selected"),
    "nonsense as a value": (lambda: P.name == object(), "cannot be used in a query"),
    "None as a value": (lambda: P.name.contains(None), r"\.is_missing\(\) or \.default\(\)"),
    "a text in a logic": (lambda: MOA & "x", "combine conditions"),
    "a boolean property alone": (lambda: P.select().where(P.is_real_person), r"\.is_\(True\)"),
    "a condition that is none": (lambda: P.select().where(True), "a condition is needed"),
    "a text for if_else": (lambda: fn.if_else(P.name, 1, 2), "condition"),
    "an unknown attribute": (lambda: P.nam, "did you mean name"),
    "a wire label": (lambda: P.birthDate, "did you mean birth_date"),
    "nothing to exclude": (lambda: P.select().exclude(), "needs a shape, a condition"),
    "mixed exclusions": (lambda: P.select().exclude(P.name, MOA), "must all be properties"),
    "a node that is none": (lambda: P.select().for_id(3), "a node is needed"),
    "exists of nothing": (lambda: P.exists(None), "needs a node"),
    "sorting by a size": (lambda: P.select().order_by(P.friends.size()), "aggregate"),
    "a subselect that runs": (
        lambda: P.friends.select(P.name).to_json(),
        "is not for a nested select",
    ),
    "where on a subselect": (lambda: P.friends.select(P.name).where(MOA), r"\.where\(\.\.\.\)\."),
    "a field of another shape": (lambda: P.select(M.count), "Metric.count is used where Person"),
    "a cast to no shape": (lambda: P.pets.as_(int), "takes a shape class"),
    "a component of a relation": (
        lambda: P.best_friend.preload(P.friends.select(P.name)),
        "a select of a shape, not of a relation",
    ),
    "a field set of nothing": (lambda: FieldSet(P, 3), "cannot be selected"),
    "a triples read of no node": (lambda: Triples.for_node(None), "absolute IRI"),  # type: ignore[arg-type]
    "a patch of nothing": (lambda: DraftGraph.patch_content("urn:graph:d"), "insert"),
    "a list and a comparison": (lambda: A.keywords == "x", "is a list"),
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
    "a relative path": (lambda: declare(One[str], prop("name")), "no step of a property path"),
    "no path at all": (lambda: declare(One[str], prop()), "path"),
    "an unknown type": (lambda: declare(One[bytes], prop(ex.value)), "bytes"),
    "one of many": (lambda: declare(One[str], prop(ex.value, max_count=3)), "Many"),
    "a list with a count": (lambda: declare(Ordered[str], prop(ex.v, max_count=3)), "is a list"),
    "owned text": (lambda: declare(Many[str], prop(ex.value, owned=True)), "owned"),
    "a taken path": (
        lambda: declare(One[str], prop(rdfs.label)),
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
        declare(One[str], prop(ex.value), package="")


def test_a_property_of_a_context() -> None:
    set_context("someone", entity.p1)
    try:
        assert context("someone")[Person.name] is not None
    finally:
        set_context("someone", None)


def test_a_node_is_an_iri() -> None:
    assert Node("https://example.org/a") == Node("https://example.org/a")
    assert str(ex.a) == "https://example.org/messages/a"
    with pytest.raises(Exception, match="IRI"):
        Node("")
