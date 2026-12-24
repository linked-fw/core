"""What would give another query than the one written, without a word, is refused."""

from __future__ import annotations

import operator
import re
import subprocess
import sys
from collections.abc import Callable
from datetime import date
from decimal import Decimal
from functools import partial, reduce
from pathlib import Path
from typing import Any

import pytest

from fixtures import entity
from fixtures.field_notes import Article
from fixtures.people import Dog, Metric, Person
from fixtures.shapes_layer import registered
from linked import (
    Content,
    DraftGraph,
    FieldSet,
    Namespace,
    Node,
    One,
    QueryError,
    Shape,
    ShapeError,
    Triples,
    ValidationError,
    change,
    context,
    fn,
    plan_sync,
    prop,
    rdf_list,
    registry,
    sh,
    shapes_to_turtle,
    sync_shapes,
    turtle,
    use_context,
)

__linked_package__ = "silent-mistakes"

ex = Namespace("https://example.org/silent/")

Build = Callable[[], Any]


def refused(message: str, *builds: Build) -> None:
    for build in builds:
        with pytest.raises((QueryError, ShapeError), match=message):
            build().to_json()


def unusable_store() -> Any:
    class Store:
        def send(self, _: str, /) -> None:
            pytest.fail("nothing may be sent")

    return Store()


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
    with use_context(a=entity.a):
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


def test_what_is_not_known_yet_is_no_name_and_no_id() -> None:
    iri: Any = "urn:" + Person.name
    builds: tuple[Build, ...] = (
        lambda: Person.select().for_id(Node(iri)),
        lambda: Person.select().where(Person.id == context(iri)),
        lambda: Person.select().for_id(iri),
        lambda: Person.select().for_ids([iri]),
        lambda: Person.select().from_graphs(iri),
        lambda: Person.select().in_transaction(iri),
        lambda: Person.select(Person.name).group_by(iri),
        lambda: Person.create(id=iri),
        lambda: Person.create(name="a").with_id(iri),
        lambda: Person.create(friends=[Person(id=iri)]),
        lambda: Person.update(name="a").for_id(iri),
        lambda: Person.delete(iri),
        lambda: Person.exists(iri),
        lambda: Triples.for_node(iri),
        lambda: DraftGraph.delete(iri),
        lambda: DraftGraph.replace_content("urn:g", turtle(iri)),
        lambda: DraftGraph.replace_content("urn:g", turtle("a"), content_hash=iri),
    )
    for build in builds:
        with pytest.raises(QueryError):
            build().to_json()
    with pytest.raises(TypeError):
        Person.select(**{iri: Person.name})


def test_one_name_for_two_fields() -> None:
    refused(
        "more than once: Person.name and Person.hobby",
        lambda: Person.select(Person.name, name=Person.hobby),
        lambda: Person.select(FieldSet(Person, x=Person.name), x=Person.hobby),
        lambda: Person.select(FieldSet(Person, x=Person.name).add(x=Person.hobby)),
        lambda: Person.select(
            FieldSet.merge([FieldSet(Person, x=Person.name), FieldSet(Person, x=Person.hobby)])
        ),
    )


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


# --- members and the node outside


def test_another_node_inside_a_condition_on_members() -> None:
    outside: tuple[Any, ...] = (
        Person.friends.any(lambda friend: friend.name == Person.hobby),
        Person.friends.any(lambda friend: friend.friends.any(lambda one: one.name == friend.name)),
        Person.friends.any(lambda friend: friend.friends.any(Person.name == friend.name)),
        ~Person.friends.any(lambda friend: Person.friends.any(Person.name == "a")),
        (Person.name == "a") & Person.friends.none(lambda friend: Person.name.contains("a")),
    )
    assert where(outside[0]) == '{"friends.some":{"name":{"@path":"hobby"}}}'
    for condition in outside:
        assert where(condition)
        refused(
            "reads another node",
            partial(Person.update(name="a").where, condition),
            partial(Person.delete_where, condition),
            partial(Person.delete_where(Person.name == "b").where, condition),
        )
    inside: tuple[Any, ...] = (
        Person.friends.any(Person.name == Person.hobby),
        Person.friends.any(lambda friend: friend.name == friend.hobby),
        Person.friends.any(lambda friend: friend.friends.any(Person.name == "a")),
        Person.friends.all(lambda friend: friend.best_friend == friend.id),
    )
    for condition in inside:
        assert Person.delete_where(condition).to_json()


def test_a_member_is_not_compared_with_the_node_outside() -> None:
    refused(
        "cannot be compared",
        lambda: Person.select().where(Person.friends.any(lambda one: one.id == Person.id)),
        lambda: Person.select().where(Person.friends.any(lambda x: x.id == Person.best_friend.id)),
        lambda: Person.select(Person.friends.where(lambda one: Person.best_friend == one.id)),
        lambda: Person.select().where(Person.friends == Person.best_friend.id),
    )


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


# --- a node known by name


def test_what_is_read_of_a_context_stays_with_it() -> None:
    user = context("user")
    refused("needs its node", lambda: user[Person.name], lambda: user._read(Person.best_friend))
    with use_context(user=entity.p1):
        several: tuple[Any, ...] = (Person.friends, Article.keywords)
        refused("is several values", *(partial(user._read, values) for values in several))
        names: Any = user._read(Person.nick_names)
        refused("have no", names.size, names.max, names.min)
        chess: Any = Person.friends.where(Person.hobby == "Chess").name
        refused(r"leave out the \.where", lambda: user[chess])
        # One node is read as one.
        friend: Any = user._read(Person.best_friend)
        assert where(friend == entity.a) == (
            '["=",{"@ctx":"user","@path":"bestFriend"},{"@id":"linked://tmp/entities/a"}]'
        )


# --- values


class Measured(Shape):
    share: One[Any] = prop(ex.share, node_kind=sh.Literal, min_inclusive=0.1, max_inclusive=0.3)
    step: One[Any] = prop(ex.step, node_kind=sh.Literal, in_=[0.1, 0.2])


def test_numbers_are_checked_as_they_are_written() -> None:
    for share in (0.1, Decimal("0.1"), 0.3, Decimal("0.3")):
        assert Measured.create(share=share).to_json().endswith(f'"share":{share}}}}}')
    for step in (0.1, Decimal("0.1"), 0.2, Decimal("0.2")):
        assert Measured.create(step=step).to_json().endswith(f'"step":{step}}}}}')
    with pytest.raises(ValidationError, match="at most"):
        Measured.create(share=0.1 + 0.2)
    refused(
        "must be finite",
        lambda: Measured.create(share=10**400),
        lambda: Measured.create(share=Decimal("NaN")),
    )


def test_lists_are_copied_when_given() -> None:
    names = ["a"]
    person = Person(nick_names=names)
    query = Person.create(friends=[person])
    names.append("b")
    assert '"nickNames":{"@list":["a"]}' in query.to_json()
    assert '"nickNames":{"@list":["a"]}' in Person.create(friends=[person]).to_json()


def test_a_field_set_in_a_field_set() -> None:
    nested = FieldSet(Person, {"friends": {"bestFriend": ["name", "hobby"]}})
    assert nested.paths == ("friends.bestFriend.name", "friends.bestFriend.hobby")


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


def test_content_keeps_the_order_of_its_keys() -> None:
    text_first: Any = {"text": "x", "mediaType": "text/turtle"}
    type_first: Any = {"mediaType": "text/turtle", "text": "x"}
    one, other = '{"text":"x","mediaType":"text/turtle"}', '{"mediaType":"text/turtle","text":"x"}'
    patch = DraftGraph.patch_content("urn:g", delete=text_first, insert=type_first)
    assert patch.to_json().endswith(f'"patch":{{"delete":{one},"insert":{other}}}}}')
    update = DraftGraph.update().for_id("urn:g").replace_content(text_first, content_hash="")
    assert update.to_json().endswith(f'"content":{one}}}')
    created = DraftGraph.create(id="urn:g").with_content(text_first)
    assert created.to_json().endswith(f'"content":{one}}}')


@pytest.mark.parametrize(
    "content",
    [
        *("x", None, {"text": "x"}, {"text": 1, "mediaType": "text/turtle"}),
        *({"text": "x", "mediaType": "text/html"}, {"text": "x", "mediaType": ["text/turtle"]}),
        Content(1),  # type: ignore[arg-type]
    ],
)
def test_content_is_checked(content: Any) -> None:
    with pytest.raises(QueryError, match="content"):
        DraftGraph.replace_content("urn:g", content)


def test_nobody_is_taken_back_only_by_a_context_without_a_node() -> None:
    nobody = Person.select(Person.name).for_id(None)
    user = context("user")
    assert "nullSubject" not in nobody.for_id(user).to_json()
    assert "nullSubject" not in nobody.for_id(user).for_id(entity.a).to_json()
    assert "nullSubject" not in nobody.for_id(user).count().to_json()
    assert "nullSubject" in nobody.for_id(entity.a).for_all().to_json()
    assert "nullSubject" in nobody.for_id(user).for_id(None).to_json()
    with use_context(user=entity.a):
        assert "nullSubject" in nobody.for_id(user).to_json()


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


def test_a_property_that_would_be_ignored() -> None:
    class Plain:
        code: One[str] = prop(ex.code)

    with pytest.raises(ShapeError, match="which is no shape"):

        class Mixed(Plain, Shape):
            pass

    with pytest.raises(ShapeError, match="needs a declaration"):

        class Unfinished(Shape):
            code: One[str] = ex.code  # type: ignore[assignment]

    class Later(Shape):
        pass

    with pytest.raises(ShapeError, match="inside the class"):
        Later.code = prop(ex.code)  # type: ignore[attr-defined]


def test_a_sync_does_not_leave_out_what_it_cannot_read() -> None:
    class Partly(Shape):
        code: One[Missing] = prop(ex.code)  # type: ignore[name-defined]  # noqa: F821

    try:
        for orphans in ("none", "owned_namespaces", "all"):
            with pytest.raises(ShapeError, match="'Missing', which is not declared"):
                sync_shapes(unusable_store(), orphans=orphans)
    finally:
        registry.restore(Partly.__iri__, None)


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
@pytest.mark.parametrize("force", [False, True])
def test_a_sync_without_shapes_does_not_delete_all(sync: Any, force: bool) -> None:
    with registered([]), pytest.raises(ShapeError, match="delete every stored shape"):
        sync(None, orphans="all", force=force)


@pytest.mark.parametrize("orphans", ["none", "owned_namespaces"])
def test_a_sync_without_shapes_writes_the_built_in_ones(orphans: Any) -> None:
    class Store:
        def send(self, envelope: str, /) -> object:
            return [{"id": "https://linked.cm/shape/core/Gone"}, {"id": "urn:other:Shape"}]

    with registered([]):
        plan = plan_sync(Store(), orphans=orphans)
        assert [task.shape for task in plan] == [shape.__iri__ for shape in registry.shapes()]
    assert {task.action for task in plan} == {"write"}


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


def test_every_way_to_nest_too_deeply() -> None:
    def deep(start: Any, step: Callable[[Any], Any]) -> Any:
        return reduce(lambda inner, _: step(inner), range(2_000), start)

    def any_in_any() -> Any:
        return deep(Person.name == "a", lambda condition: Person.best_friend.friends.any(condition))

    by_hobby = Person.select(hobby=Person.hobby, n=fn.count())
    builds: tuple[Build, ...] = (
        lambda: Person.select().where(deep(Person.name == "a", operator.invert)),
        lambda: Person.select().where(any_in_any()),
        lambda: Person.select().exclude(any_in_any()),
        lambda: Person.delete_where(any_in_any()),
        lambda: Person.select(deep(Person.name, lambda name: name + "a")),
        lambda: Person.select().order_by(deep(Person.name, lambda name: name + "a")),
        lambda: Person.update(name=deep(Person.name, lambda name: name + "a")).for_all(),
        lambda: deep(by_hobby, lambda query: query.where(Person.name == "a")).group_by("hobby"),
        lambda: by_hobby.group_by("hobby").having(deep(fn.count(), lambda n: n + 1) > 1),
        lambda: Person.create(best_friend=deep(Person(), lambda one: Person(best_friend=one))),
        lambda: deep(Person.best_friend.select(), Person.best_friend.select),
        lambda: FieldSet(Person, deep(["name"], lambda inner: {"bestFriend": inner})),
    )
    for build in builds:
        with pytest.raises(QueryError, match="nested too deeply"):
            build().to_json()
        with pytest.raises(QueryError, match="nested too deeply"):
            repr(build())


def test_a_query_shows_its_json() -> None:
    query = Person.select(Person.name)
    assert repr(query) == f"<Select {query.to_json()}>"
    assert repr(Person.update(name="a")).startswith("<Update incomplete: say which nodes")
