"""Patterns mean what they mean in JavaScript, which wrote the expected answers."""

from __future__ import annotations

from typing import Any

import pytest

from fixtures import node
from fixtures.field_notes import Topic, field
from linked import (
    Many,
    Node,
    One,
    Shape,
    ValidationError,
    linked_property,
    literal_property,
    shapes_to_turtle,
)
from linked._patterns import matches
from linked.errors import ShapeError
from linked.ontologies import shacl, xsd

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
        (r"^(a)?b\1$", "", "b", True),
        (r"^(a)?b\1$", "", "aba", True),
        (r"^(a)?b\1$", "", "ab", False),
        (r"^(?<x>a)?b\k<x>+$", "", "b", True),
        (r"^([(](a)?)b\2c$", "", "(bc", True),
        (r"(?<x>a)\k<x>", "", "aa", True),
        (r"^A$", "i", "a", True),
        (r"^\xe9$", "i", "\xc9", True),
        ("^\xb5$", "i", "\u03bc", True),
        ("^\xe5$", "i", "\u212b", False),  # the \xc5ngstr\xf6m sign is its own upper case
        ("^\xe5$", "iu", "\u212b", True),
        ("^[i]$", "i", "\u0130", False),
        ("^[a-k]$", "iu", "\u212a", True),
        (r"^\W$", "i", "\u017f", True),
        (r"^\w$", "iu", "\u017f", True),
        (r"^[^k]$", "i", "K", False),
        (r"^(?<First>a)\k<First>$", "i", "Aa", True),
        (r"^[\d-x]$", "", "5", True),
        (r"^[x-\d]$", "", "-", True),
        (r"^[\s--a]$", "", ".", False),
        (r"^[\101\b]$", "", "A", True),
        (r"^[[\]]$", "", "[", True),
        (r"^\ud83c\udf89$", "u", "\U0001f389", True),
        (r"^[\ud83c\udf89]$", "u", "\U0001f389", True),
    ],
)
def test_meaning(pattern: str, flags: str, text: str, found: bool) -> None:
    assert matches(pattern, flags, text) is found


class Letters(Shape):
    letters: One[str] = literal_property(path=field.letters, pattern=r"^\p{L}+$", pattern_flags="u")


def test_a_pattern_that_python_cannot_run_accepts_and_warns() -> None:
    with pytest.warns(UserWarning, match="Python cannot run"):
        Letters.create(letters="1")


@pytest.mark.parametrize("pattern", ["[a", "[b-a]"])
def test_a_class_that_no_engine_can_read(pattern: str) -> None:
    with pytest.warns(UserWarning, match="Python cannot run"):
        assert matches(pattern, "", "a")


def test_sets_of_the_flag_v() -> None:
    with pytest.warns(UserWarning, match="Python cannot run"):
        assert matches("[[a-z]--[b]]", "v", "b")


class Mixed(Shape):
    one: One[Node | str] = linked_property(path=field.one)
    many: Many[Node | str] = linked_property(path=field.many)
    typed: Many[Node | str] = linked_property(path=field.typed, datatype=xsd.string)
    person: Many[Topic | str] = linked_property(
        path=field.person, shape=Topic, node_kind=shacl.IRIOrLiteral
    )
    blank: Many[Node | str] = linked_property(path=field.blank, node_kind=shacl.BlankNodeOrLiteral)


def test_values_that_can_be_literals_compare_with_literals() -> None:
    p: Any = node(Mixed)
    conditions: tuple[tuple[Any, str], ...] = (
        (p.one.equals("x"), '{"one":"x"}'),
        (p.many.equals("x"), '{"many.as(Shape).some":{"":"x"}}'),
        (p.typed.equals("x"), '{"typed":"x"}'),
        (p.typed.equals(field.x), '{"typed":{"@id":"https://example.org/field/x"}}'),
        (p.person.equals("x"), '{"person.some":{"":"x"}}'),
        (p.blank.equals("x"), '{"blank":"x"}'),
    )
    for condition, expected in conditions:
        assert Mixed.select().where(lambda p: condition).to_json().endswith(f'"where":{expected}}}')


def test_turtle_refuses_half_a_character() -> None:
    class Broken(Shape, description="\ud800"):
        pass

    with pytest.raises(ShapeError, match="half a character"):
        shapes_to_turtle([Broken])


def test_a_pattern_is_checked_on_data() -> None:
    class Code(Shape):
        code: One[str] = literal_property(path=field.code, pattern="^a/b$")

    assert Code.create(code="a/b").to_json()
    with pytest.raises(ValidationError, match="must match"):
        Code.create(code="a-b").to_json()
