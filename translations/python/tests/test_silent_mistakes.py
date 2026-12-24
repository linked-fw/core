"""What would give another query than the one written, without a word, is refused."""

from __future__ import annotations

import re
import subprocess
import sys
from collections.abc import Callable
from datetime import date
from functools import reduce
from pathlib import Path
from typing import Any

import pytest

from fixtures import entity
from fixtures.field_notes import Article
from fixtures.people import Dog, Metric, Person
from fixtures.shapes_layer import registered
from linked import (
    DraftGraph,
    FieldSet,
    Namespace,
    One,
    QueryError,
    Shape,
    ShapeError,
    Triples,
    change,
    context,
    fn,
    plan_sync,
    prop,
    rdf_list,
    shapes_to_turtle,
    sync_shapes,
    turtle,
)

__linked_package__ = "silent-mistakes"

ex = Namespace("https://example.org/silent/")

Build = Callable[[], Any]


def refused(message: str, *builds: Build) -> None:
    for build in builds:
        with pytest.raises((QueryError, ShapeError), match=message):
            build().to_json()


def where(condition: Any) -> str:
    text = Person.select().where(condition).to_json()
    return text[text.index('"where":') + 8 : -1]


# --- conditions


def test_a_boolean_property_is_a_condition_only_where_core_takes_it() -> None:
    real: Any = Person.is_real_person
    moa = Person.name == "Moa"
    refused(
        r"write \(Person\.is_real_person == True\) or \.is_\(True\)",
        lambda: Person.select().where(real),
        lambda: Person.select().where(moa & real),
        lambda: Person.select().where((real & moa) | real),
        lambda: Person.select().where(~real & real),
        lambda: Person.select(x=moa | real),
        lambda: Person.select().where(real & Person.friends.any(moa)),
        lambda: Person.select().where(Person.friends.any(real)),
        lambda: Person.select(Person.friends.where(real).name),
    )
    refused("alone is no condition", lambda: Person.select().where(moa & context("a")[real]))
    assert where(moa & (real == True)) == '{"name":"Moa","isRealPerson":true}'  # noqa: E712
    assert where(moa & real.is_(True)) == '{"name":"Moa","isRealPerson":true}'
    assert where(real & real) == '{"and":[{"@path":"isRealPerson"},{"@path":"isRealPerson"}]}'


def test_missing_parentheses() -> None:
    name, hobby, friend = Person.name, Person.hobby, Person.best_friend
    conditions: list[Build] = [
        lambda: name == "a" & hobby == "b",  # type: ignore[operator]
        lambda: name == "a" | hobby == "b",  # type: ignore[operator]
        lambda: (name == "a") & hobby == "b",  # type: ignore[operator]
        lambda: name == hobby & hobby == "b",  # type: ignore[operator]
        lambda: name == "a" & friend == entity.a,  # type: ignore[operator]
        lambda: name == "a" & Person.nick_names == "b",  # type: ignore[operator]
        lambda: name == "a" & Person.friends.any(name == "b"),  # type: ignore[operator]
        lambda: ~name == "a",  # type: ignore[operator]
    ]
    for condition in conditions:
        with pytest.raises(QueryError, match="Put each comparison in parentheses"):
            condition()


def test_what_is_not_known_yet_is_no_python_text() -> None:
    values = [
        Person.name,
        Person.friends,
        Person.nick_names,
        Article.keywords,
        Person.name == "a",
        Person.friends.any(Person.name == "a"),
        context("user"),
    ]
    for value in values:
        with pytest.raises(QueryError, match="Python string"):
            f"{value}"
        with pytest.raises(QueryError, match="Python string"):
            str(value)
        assert repr(value)
    with pytest.raises(QueryError, match=r"\.concat\(\)"):
        Person.select().where(Person.name == f"{Person.hobby}!")


# --- casts


def test_a_computed_value_loses_a_cast_only_where_core_does() -> None:
    level = Person.first_pet.as_(Dog).guard_dog_level
    length = Person.name.length()
    refused(
        r"Person\.first_pet\.guard_dog_level is found with \.as_\(\)",
        lambda: Person.select(x=length + level),
        lambda: Person.select(x=length * 2 > level),
        lambda: Person.select(x=fn.if_else(Person.name == "a", level, 1)),
        lambda: Person.select(x=fn.coalesce(1, level)),
        lambda: Person.select(x=length.in_([level])),
        lambda: Person.select().order_by(length + level),
        lambda: Person.update(hobby=fn.coalesce(1, level)).for_all(),
    )
    refused(
        r"found with \.as_\(\)",
        # Core cannot follow these casts.
        lambda: Person.select(x=Person.friends.first_pet.as_(Dog).guard_dog_level.max()),
        lambda: Person.select(
            x=Person.pets.as_(Dog).best_friend.as_(Dog).guard_dog_level.max(),
        ),
    )
    path = '{"@path":"firstPet.guardDogLevel"}'
    written: list[tuple[Any, str]] = [
        (level + 1, f'["+",{path},1]'),
        (level + level, f'["+",{path},{path}]'),
        (level**3, f'["*",["*",{path},{path}],{path}]'),
        (length + (level + 1), f'["+",["STRLEN",{{"@path":"name"}}],["+",{path},1]]'),
        (level.max(), f'["max",{path}]'),
    ]
    for expression, value in written:
        assert f'"value":{value}' in Person.select(expression).to_json()
    # A condition has room for the cast.
    assert "firstPet.as(Dog).guardDogLevel" in where(length > level)


# --- counts


def test_a_count_does_not_lose_a_filter() -> None:
    chess = Person.friends.where(Person.hobby == "Chess")
    refused(
        "would leave out the filter",
        lambda: Person.select(chess.friends.size()),
        lambda: Person.select(chess.nick_names.size()),
        lambda: Person.select(Person.nick_names.where(lambda name: name == "a").size()),
    )
    refused(
        "would leave out the .where",
        lambda: Person.select().where(chess.size() > 1),
        lambda: Person.select(more=chess.size() + 1),
        lambda: Person.select().order_by(chess.size()),
        lambda: Person.update(name=chess.size().to_str()).for_all(),
    )
    refused(
        r"\.size\(\)",
        lambda: Person.select().where(Person.best_friend.in_([Person.friends.size()])),  # type: ignore[list-item]
        lambda: Metric.select(Metric.count + Metric.scores.size()),
    )


# --- values


def test_sets_have_no_order_to_write() -> None:
    names: Any = {"a", "b"}
    nodes: Any = frozenset({entity.a})
    refused(
        "a set has no fixed order",
        lambda: Person.create(name="Moa", nick_names=names),
        lambda: Article.update(keywords=names).for_all(),
        lambda: Person.update(friends=change(add=nodes)).for_all(),
        lambda: Person.update(friends=change(remove=nodes)).for_all(),
        lambda: Person.select().where(Person.name.in_(names)),
        lambda: Person.select().where(Person.id.not_in(nodes)),
        lambda: Person.select().for_ids(nodes),
        lambda: Triples.to_node(nodes),
        lambda: FieldSet(Person, {"friends": names}),
        lambda: rdf_list(names),
        lambda: prop(ex.a, in_=names),
    )


def test_an_iterator_is_read_once_and_used_often() -> None:
    more = change(add=(node for node in [entity.a]), remove=iter([entity.b]))
    first, second = (Person.update(friends=more).for_id(entity.p1).to_json() for _ in range(2))
    assert first == second
    assert '"@add":[{"@id":' in first
    assert f'"@remove":["{entity.b}"]' in first


def test_the_order_of_a_patch_is_kept() -> None:
    insert, delete = turtle("<urn:a> <urn:b> 1 ."), turtle("<urn:a> <urn:b> 2 .")
    one = DraftGraph.patch_content("urn:g", delete=delete, insert=insert).to_json()
    other = DraftGraph.update().for_id("urn:g").patch_content(insert=insert, delete=delete)
    assert one.index('"delete"') < one.index('"insert"')
    assert other.to_json().index('"insert"') < other.to_json().index('"delete"')
    with pytest.raises(QueryError, match="insert= and delete="):
        DraftGraph.patch_content("urn:g", add=insert)  # type: ignore[call-arg]


def test_a_name_in_the_result_is_not_empty() -> None:
    refused(
        "a name that is not empty",
        lambda: Person.select(**{"": Person.name}),
        lambda: Person.select(Person.friends.select(**{"": Person.name})),
        lambda: FieldSet(Person, **{"": Person.name}),
    )


def test_any_name_can_be_in_the_result() -> None:
    query = Person.select(cls=Person.name, self=Person.hobby).select(self=Person.name)
    assert '"customKey":"self"' in query.to_json()


# --- transactions


def test_a_transaction_comes_last() -> None:
    query = Person.select(Person.name).in_transaction("t")
    refused(
        "comes last",
        lambda: query.limit(3),
        lambda: query.where(Person.name == "a"),
        lambda: query.count(),
        lambda: query.exists(),
        lambda: Person.select(n=Person.name).in_transaction("t").group_by("n"),
        lambda: Person.update(name="a").in_transaction("t").for_all(),
        lambda: Person.create(name="a").in_transaction("t").with_id("urn:a"),
    )
    refused(
        "not for a nested select",
        lambda: Person.select(Person.friends.select(Person.name).in_transaction("t")),
    )


# --- shapes


def test_two_attributes_need_two_labels() -> None:
    with pytest.raises(ShapeError, match=r"Same\.a_b and Same\.aB have the same label, 'aB'"):

        class Same(Shape):
            a_b: One[str] = prop(ex.a)
            aB: One[str] = prop(ex.b)  # noqa: N815

    class Parent(Shape):
        a_b: One[str] = prop(ex.a)

    with pytest.raises(ShapeError, match=r"inherited property a_b, 'aB'; redeclare it under"):

        class Child(Parent):
            aB: One[str] = prop()  # noqa: N815


def test_a_name_that_would_be_hidden() -> None:
    with pytest.raises(ShapeError, match="leading underscore"):

        class Hidden(Shape):
            _path: One[str] = prop(ex.a)


def test_a_pattern_is_not_python() -> None:
    for pattern in (re.compile("a"), re.compile(r"\A a \Z", re.VERBOSE)):
        with pytest.raises(ShapeError, match="text of a JavaScript regular expression"):
            prop(ex.a, pattern=pattern)  # type: ignore[arg-type]


def test_two_shapes_from_one_function() -> None:
    def make(path: Any) -> type[Shape]:
        class Made(Shape):
            value: One[str] = prop(path)

        return Made

    first = make(ex.a)
    make(ex.a)  # the same shape again
    with pytest.raises(ShapeError, match=r"two different shapes .*Made have the IRI"):
        make(ex.b)
    assert "silent/a" in shapes_to_turtle([first])


@pytest.mark.parametrize("sync", [plan_sync, sync_shapes])
def test_a_sync_without_shapes(sync: Callable[[Any], Any]) -> None:
    with registered([]), pytest.raises(ShapeError, match="import the modules"):
        sync(None)


SCRIPT = """
from linked import One, Shape, prop
class Thing(Shape):
    name: One[str] = prop("https://example.org/name")
if __name__ == "__main__":
    print(Thing.__iri__)
"""


def test_the_package_does_not_depend_on_how_a_program_starts(tmp_path: Path) -> None:
    def run(*args: str) -> subprocess.CompletedProcess[str]:
        path = {"PYTHONPATH": str(Path(__file__).parent.parent / "src")}
        command = [sys.executable, *args]
        return subprocess.run(command, cwd=tmp_path, env=path, capture_output=True, text=True)

    (tmp_path / "things.py").write_text(SCRIPT)
    imported = run("-c", "import things; print(things.Thing.__iri__)").stdout
    assert imported == "https://linked.cm/shape/things/Thing\n"
    assert run("-m", "things").stdout == imported
    failed = run("things.py")
    assert failed.returncode == 1
    assert '__linked_package__ = "my-app"' in failed.stderr
    (tmp_path / "things.py").write_text('__linked_package__ = "things"\n' + SCRIPT)
    assert run("things.py").stdout == imported


# --- size


def test_long_and_deep_input() -> None:
    names = [str(number) for number in range(10_000)]
    assert '"9999"]' in Person.create(name="Moa", nick_names=names).to_json()
    assert '"9999"]' in where(Person.name.in_(names))

    def any_of(count: int) -> Any:
        born = (Person.birth_date == date(2000, 1, 1) for _ in range(count))
        return reduce(lambda left, right: left | right, born)

    assert where(any_of(500)).count("birthDate") == 500
    refused("nested too deeply", lambda: Person.select().where(any_of(10_000)))


def test_a_query_shows_its_json() -> None:
    query = Person.select(Person.name)
    assert repr(query) == f"<Select {query.to_json()}>"
    assert repr(Person.update(name="a")).startswith("<Update incomplete: say which nodes")
