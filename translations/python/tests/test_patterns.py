"""Patterns mean what they mean in JavaScript, which wrote the expected answers."""

from __future__ import annotations

from typing import Any

import pytest

from fixtures.field_notes import Topic, field
from linked import Many, Node, One, Shape, ValidationError, prop, sh, shapes_to_turtle, xsd
from linked._patterns import matches
from linked.errors import ShapeError

__linked_package__ = "patterns"


@pytest.mark.parametrize(
    ("pattern", "flags", "text", "found"),
    [
        (r"^\d+$", "", "\u0663", False),
        (r"^\w$", "", "\xe9", False),
        (r"^\s$", "", "\ufeff", True),
        (r"^\s$", "", "\x85", False),
        (r"^[\s\S]$", "", "\x85", True),
        (r"^[^\D]$", "", "\u0663", False),
        (r"^.$", "", "\r", False),
        (r"^.$", "s", "\u2028", True),
        (r"a$", "", "a\n", False),
        (r"^b", "m", "a\rb", True),
        (r"a$", "m", "a\u2028b", True),
        (r"^.$", "", "\U0001f389", False),
        (r"^..$", "", "\U0001f389", True),
        (r"^.$", "u", "\U0001f389", True),
        (r"^[^]$", "", "\n", True),
        (r"[]", "", "a", False),
        (r"^a{,2}$", "", "a{,2}", True),
        (r"^\a$", "", "a", True),
        (r"^\cA$", "", "\x01", True),
        (r"(?<x>a)\k<x>", "", "aa", True),
        (r"^A$", "i", "a", True),
    ],
)
def test_meaning(pattern: str, flags: str, text: str, found: bool) -> None:
    assert matches(pattern, flags, text) is found


class Letters(Shape):
    letters: One[str] = prop(field.letters, pattern=r"^\p{L}+$", pattern_flags="u")


def test_a_pattern_that_python_cannot_run_accepts_and_warns() -> None:
    with pytest.warns(UserWarning, match="Python cannot run"):
        Letters.create(letters="1")


class Mixed(Shape):
    one: One[Node | str] = prop(field.one)
    many: Many[Node | str] = prop(field.many)
    typed: Many[Node | str] = prop(field.typed, datatype=xsd.string)
    person: Many[Topic | str] = prop(field.person, shape=Topic, node_kind=sh.IRIOrLiteral)
    blank: Many[Node | str] = prop(field.blank, node_kind=sh.BlankNodeOrLiteral)


def test_values_that_can_be_literals_compare_with_literals() -> None:
    conditions: tuple[tuple[Any, str], ...] = (
        (Mixed.one == "x", '{"one":"x"}'),
        (Mixed.many == "x", '{"many.as(Shape).some":{"":"x"}}'),
        (Mixed.typed == "x", '{"typed":"x"}'),
        (Mixed.typed == field.x, '{"typed":{"@id":"https://example.org/field/x"}}'),
        (Mixed.person == "x", '{"person.some":{"":"x"}}'),
        (Mixed.blank == "x", '{"blank":"x"}'),
    )
    for condition, expected in conditions:
        assert Mixed.select().where(condition).to_json().endswith(f'"where":{expected}}}')


def test_turtle_refuses_half_a_character() -> None:
    class Broken(Shape, description="\ud800"):
        pass

    with pytest.raises(ShapeError, match="half a character"):
        shapes_to_turtle([Broken])


def test_a_pattern_is_checked_on_data() -> None:
    class Code(Shape):
        code: One[str] = prop(field.code, pattern="^a/b$")

    assert Code.create(code="a/b").to_json()
    with pytest.raises(ValidationError, match="must match"):
        Code.create(code="a-b")
