"""What would give another query than the one written, without a word, is refused."""

from __future__ import annotations

import operator
import re
import subprocess
import sys
from collections.abc import Callable
from datetime import date
from decimal import Decimal
from functools import reduce
from pathlib import Path
from typing import Any

import pytest

from fixtures import Terms, entity, node
from fixtures.field_notes import Article
from fixtures.people import Dog, Employee, Person
from fixtures.shapes_layer import registered
from linked import (
    Content,
    DraftGraph,
    Expr,
    FieldSet,
    Node,
    One,
    QueryError,
    Shape,
    ShapeError,
    TriplesBuilder,
    ValidationError,
    change,
    get_query_context,
    literal_property,
    object_property,
    plan_sync,
    rdf_list,
    registry,
    shapes_to_turtle,
    sync_shapes,
    turtle,
)
from linked.ontologies import shacl
from stores import Stub

__linked_package__ = "silent-mistakes"

ex = Terms("https://example.org/silent/")
p, article = node(Person), node(Article)

Build = Callable[[], Any]


def refused(message: str, *builds: Build) -> None:
    for build in builds:
        with pytest.raises((QueryError, ShapeError), match=message):
            build().to_json()


def unusable_store() -> Any:
    return Stub()


def where(condition: Any) -> str:
    text = Person.select().where(lambda _: condition).to_json()
    return text[text.index('"where":') + 8 : -1]


# --- conditions


def test_a_boolean_property_is_a_condition() -> None:
    real, moa = p.is_real_person, p.name.equals("Moa")
    mine = get_query_context("a", Person).is_real_person
    path, named = '{"@path":"isRealPerson"}', '{"@ctx":"a","@path":"isRealPerson"}'
    is_moa = '["=",{"@path":"name"},"Moa"]'
    assert where(real) == f'["and",{path}]'
    assert where(mine) == f'["and",{named}]'
    assert where(real & real) == f'["and",{path},{path}]'
    assert where(~real) == f'["not",{path}]'
    assert where(moa & mine) == f'["and",{is_moa},{named}]'
    assert where(mine & moa) == f'["and",{named},{is_moa}]'
    assert where(~mine) == f'["not",{named}]'
    assert where((real & moa) | real) == f'["or",["and",{path},{is_moa}],{path}]'
    assert where(moa & real.equals(True)) == '{"name":"Moa","isRealPerson":true}'
    assert where(real & p.friends.some(lambda f: f.is_real_person)) == (
        f'{{"and":[{{"friends.some":["and",{path}]}},["and",{path}]]}}'
    )


def test_what_holds_no_truth_is_no_condition() -> None:
    words: Any = article.word_count
    refused(
        "and is no condition; compare it",
        lambda: Person.select().where(lambda p: p.name),  # type: ignore[arg-type, return-value]
        lambda: Person.select().where(lambda p: p.birth_date),  # type: ignore[arg-type, return-value]
        lambda: Article.select().where(lambda _: words),
        lambda: Article.select().where(lambda _: Expr.not_(words)),
        lambda: Expr.if_then(words, 1, 2),
        lambda: p.is_real_person.and_(p.birth_date),  # type: ignore[call-overload]
        lambda: p.friends.some(lambda f: f.name.equals("a")).or_(p.best_friend),  # type: ignore[arg-type]
    )
    refused("is a value and is no", lambda: Person.select().where(lambda p: p.name.ucase()))  # type: ignore[arg-type, return-value]


def test_missing_parentheses() -> None:
    name, hobby, friend = p.name, p.hobby, p.best_friend
    conditions: list[Build] = [
        lambda: name == "a" & hobby == "b",  # type: ignore[operator]
        lambda: name == "a" | hobby == "b",  # type: ignore[operator]
        lambda: (name == "a") & hobby == "b",  # type: ignore[operator]
        lambda: name == hobby & hobby == "b",  # type: ignore[operator]
        lambda: name == "a" & friend == entity.a,  # type: ignore[operator]
        lambda: name == "a" & p.nick_names == "b",  # type: ignore[operator]
        lambda: name == "a" & p.friends.some(lambda f: f.name == "b"),  # type: ignore[operator]
        lambda: ~name == "a",  # type: ignore[operator]
    ]
    for condition in conditions:
        with pytest.raises(QueryError, match="Put each comparison in parentheses"):
            condition()


def test_what_is_not_known_yet_is_no_python_text() -> None:
    values = [
        p.name,
        p.friends,
        p.nick_names,
        article.keywords,
        (p.name.equals("a")),
        p.friends.some(lambda f: f.name.equals("a")),
        get_query_context("user"),
    ]
    for value in values:
        with pytest.raises(QueryError, match="Python string"):
            f"{value}"
        with pytest.raises(QueryError, match="Python string"):
            str(value)
        assert repr(value)
    with pytest.raises(QueryError, match=r"\.concat\(\)"):
        Person.select().where(lambda p: p.name.equals(f"{p.hobby}!"))


def test_what_is_not_known_yet_is_no_name_and_no_id() -> None:
    iri: Any = "urn:" + p.name
    builds: tuple[Build, ...] = (
        lambda: Person.select().for_(Node(iri)),
        lambda: Person.select().where(lambda p: p.id.equals(get_query_context(iri))),
        lambda: Person.select().for_(iri),
        lambda: Person.select().for_all([iri]),
        lambda: Person.select().from_(iri),
        lambda: Person.select().in_transaction(iri),
        lambda: Person.select(lambda p: p.name).group_by(iri),
        lambda: Person.create(id=iri),
        lambda: Person.create(name="a").with_id(iri),
        lambda: Person.create(friends=[Person(id=iri)]),
        lambda: Person.update(name="a").for_(iri),
        lambda: Person.delete(iri),
        lambda: Person.exists(iri),
        lambda: TriplesBuilder.for_node(iri),
        lambda: DraftGraph.delete(iri),
        lambda: DraftGraph.replace_content("urn:g", turtle(iri)),
        lambda: DraftGraph.replace_content("urn:g", turtle("a"), content_hash=iri),
    )
    for build in builds:
        with pytest.raises(QueryError):
            build().to_json()
    with pytest.raises(TypeError):
        Person.select(lambda p: {iri: p.name})


def test_one_name_for_two_fields() -> None:
    refused(
        "more than once: Person.name and Person.hobby",
        lambda: Person.select(
            lambda p: [p.name, FieldSet.for_(Person, lambda p: {"name": p.hobby})]
        ),
        lambda: Person.select(
            lambda p: [
                FieldSet.for_(Person, lambda p: {"x": p.name}),
                FieldSet.for_(Person, lambda p: {"x": p.hobby}),
            ]
        ),
        lambda: Person.select(
            FieldSet.for_(Person, lambda p: {"x": p.name}).add(lambda p: {"x": p.hobby})
        ),
        lambda: Person.select(
            FieldSet.merge(
                [
                    FieldSet.for_(Person, lambda p: {"x": p.name}),
                    FieldSet.for_(Person, lambda p: {"x": p.hobby}),
                ]
            )
        ),
    )


# --- casts


def test_a_cast_is_written_wherever_a_path_is() -> None:
    level = p.first_pet.as_(Dog).guard_dog_level
    length = p.name.strlen()
    path = '{"@path":"firstPet.as(Dog).guardDogLevel"}'
    long = '["STRLEN",{"@path":"name"}]'
    written: list[tuple[Any, str]] = [
        (level + 1, f'["+",{path},1]'),
        (level**3, f'["*",["*",{path},{path}],{path}]'),
        (length + (level + 1), f'["+",{long},["+",{path},1]]'),
        (length + level, f'["+",{long},{path}]'),
        (length > level, f'[">",{long},{path}]'),
        (Expr.first_defined(1, level), f'["COALESCE",1,{path}]'),
        (length.one_of([level]), f'["in",{long},{path}]'),
    ]
    for expression, value in written:
        assert f'"value":{value}' in Person.select(lambda p: expression).to_json()
        assert f'"value":{value}' in Person.select().order_by(lambda p: expression).to_json()
        assert f'"hobby":{value}' in Person.update(hobby=expression).for_all().to_json()
    assert f'"value":["max",{path}]' in Person.select(lambda p: level.max()).to_json()
    assert where(length > level) == f'[">",{long},{path}]'


# --- members and the node outside


def test_a_node_of_another_query() -> None:
    kept: list[Any] = []

    def keep(node: Any) -> Any:
        kept.append(node)
        return node.name.equals("a")

    Person.select().where(keep)
    Person.select().where(lambda p: p.friends.some(keep))
    for gone in kept:
        _refused_with(gone)


def _refused_with(gone: Any) -> None:
    refused(
        "of a node that is not there any more",
        lambda: Person.select(lambda p: gone.name),
        lambda: Person.select(lambda p: {"x": p.name.concat(gone.name)}),
        lambda: Person.select(lambda p: p.friends.select(lambda f: gone.name)),
        lambda: Person.select(lambda p: p.friends.where(lambda f: gone.equals(f))),
        lambda: Person.select().where(lambda p: gone.name.equals("a")),
        lambda: Person.select().where(lambda p: gone.friends.some()),
        lambda: Person.select().where(lambda p: p.friends.equals(gone)),
        lambda: Person.select().minus(lambda p: gone.hobby),
        lambda: Person.select().order_by(lambda p: gone.name),
        lambda: Person.select().preload(lambda p: gone.friends, FieldSet.all(Person)),
        lambda: FieldSet.for_(Person, lambda p: gone.name),
        lambda: Person.delete_where(lambda p: p.name.equals(gone.name)),
        lambda: Person.update(lambda p: {"name": gone.name.ucase()}).for_all(),
    )


def test_a_nested_select_does_not_sort_by_a_node_around_it() -> None:
    refused(
        "sorts by properties of its members",
        lambda: Person.select(lambda p: p.friends.select().order_by(lambda f: p.name)),
    )


def test_match_is_about_the_innermost_function() -> None:
    refused("on its own it is Article.select", Article.match, lambda: Article.match(lambda a: a.id))  # type: ignore[arg-type, return-value]
    refused("written as a function", lambda: Person.select(lambda p: Article.match(None)))  # type: ignore[arg-type, return-value]
    refused(
        "sorts by properties of its members",
        lambda: Person.select(lambda p: p.friends.select().order_by(lambda f: Article.match())),
    )
    # Made at one node and used further in, it stays with that node.
    made = Person.select().where(
        lambda p: (lambda all_: p.friends.some(lambda f: all_.some()))(Article.match())
    )
    assert '"^.match(Article).some"' in made.to_json()
    # A function that fails leaves nothing behind.
    with pytest.raises(ZeroDivisionError):
        Person.select(lambda p: [1 // 0])  # type: ignore[arg-type, return-value]
    refused("on its own it is Article.select", Article.match)
    # The same for a shape further down, whose own functions work as before.
    employees = Employee.select(articles_of).to_json()
    assert employees == Person.select(articles_of).to_json().replace("Person", "Employee")


def articles_of(p: type[Person]) -> dict[str, Any]:
    return {"by": Article.match(lambda a: a.author.equals(p)).select(lambda a: a.title)}


#: Everything that takes a value of the query, with a text, a number, a moment and a node to start.
WITH_A_TEXT: tuple[Callable[[Any, Any], Any], ...] = (
    *(lambda x, y: x == y, lambda x, y: x != y, lambda x, y: x < y, lambda x, y: x >= y),
    lambda x, y: x.equals(y),
    lambda x, y: x.not_equals(y),
    lambda x, y: x.lt(y),
    lambda x, y: x.lte(y),
    lambda x, y: x.gt(y),
    lambda x, y: x.gte(y),
    lambda x, y: x.one_of(["a", y]),
    lambda x, y: x.not_one_of([y]),
    lambda x, y: x.default_to(y).equals("a"),
    lambda x, y: x.concat("a", y).equals("a"),
    lambda x, y: (x + y).equals("a"),
    lambda x, y: x.contains(y),
    lambda x, y: x.starts_with(y),
    lambda x, y: x.ends_with(y),
    lambda x, y: x.matches(y),
    lambda x, y: x.replace("a", y).equals("a"),
    lambda x, y: x.before(y).equals("a"),
    lambda x, y: x.after(y).equals("a"),
    lambda x, y: x.ucase().concat(y).equals("a"),
    lambda x, y: Expr.concat("a", y).equals(x),
    lambda x, y: Expr.first_defined("a", y).equals(x),
    lambda x, y: Expr.if_then(x.equals("a"), y, 1).equals(2),
    lambda x, y: x.is_defined().and_(y.equals("a")),
)
WITH_A_NUMBER: tuple[Callable[[Any, Any], Any], ...] = (
    *(lambda x, y: (x + y) > 1, lambda x, y: (x - y) > 1, lambda x, y: (x * y) > 1),
    *(lambda x, y: (x / y) > 1, lambda x, y: x.plus(y) > 1, lambda x, y: x.minus(y) > 1),
    *(lambda x, y: x.times(y) > 1, lambda x, y: x.divide(y) > 1, lambda x, y: x.lt(y.abs())),
)
WITH_A_NODE: tuple[Callable[[Any, Any], Any], ...] = (
    lambda x, y: x.best_friend == y,
    lambda x, y: x.best_friend.equals(y),
    lambda x, y: x.best_friend.id.equals(y.id),
    lambda x, y: x.equals(y),
    lambda x, y: x.best_friend.one_of([y]),
    lambda x, y: x.not_one_of([y]),
    lambda x, y: Expr.first_defined(x.best_friend, y).equals(1),
)


def _of_a_friend(build: Callable[[Any, Any], Any]) -> str:
    """The JSON of a condition on a friend `f` of `p`."""
    return Person.select().where(lambda p: p.friends.some(lambda f: build(p, f))).to_json()


@pytest.mark.parametrize("build", WITH_A_TEXT)
def test_a_text_that_is_given_keeps_its_node(build: Callable[[Any, Any], Any]) -> None:
    assert "^.name" in _of_a_friend(lambda p, f: build(f.hobby, p.name))
    assert "^.bestFriend.name" in _of_a_friend(lambda p, f: build(f.hobby, p.best_friend.name))
    own = _of_a_friend(lambda p, f: build(f.hobby, f.name))
    assert "^" not in own
    assert '"name' in own


@pytest.mark.parametrize("build", WITH_A_NUMBER)
def test_a_number_that_is_given_keeps_its_node(build: Callable[[Any, Any], Any]) -> None:
    text = _of_a_friend(lambda p, f: build(f.name.strlen(), p.first_pet.as_(Dog).guard_dog_level))
    assert "^.firstPet.as(Dog).guardDogLevel" in text


@pytest.mark.parametrize("build", WITH_A_NODE)
def test_a_node_that_is_given_keeps_its_node(build: Callable[[Any, Any], Any]) -> None:
    assert "^.bestFriend" in _of_a_friend(lambda p, f: build(f, p.best_friend))
    assert '"^"' in _of_a_friend(lambda p, f: build(f, p))


# --- counts


def test_a_count_does_not_lose_a_filter() -> None:
    chess = p.friends.where(lambda f: f.hobby.equals("Chess"))
    counted = Person.select(lambda p: [chess.size(), chess.friends.size()]).to_json()
    assert counted.count('"where":{"hobby":"Chess"},"whereIndex":0') == 2
    refused(
        "cannot have a filter on its values",
        lambda: Person.select(lambda p: p.nick_names.where(lambda name: name.equals("a")).size()),
    )
    refused(
        "would leave out the .where",
        lambda: Person.select().where(lambda p: chess.size() > 1),
        lambda: Person.select(lambda p: {"more": chess.size() + 1}),
        lambda: Person.select().order_by(lambda p: chess.size()),
        lambda: Person.update(name=chess.size().str()).for_all(),
    )
    refused(
        "node",
        lambda: Person.select().where(lambda p: p.best_friend.one_of([p.friends.size()])),  # type: ignore[list-item]
        lambda: Person.select().where(lambda p: p.best_friend.equals(p.friends.size())),  # type: ignore[arg-type]
    )


# --- a node known by name


def test_what_is_read_of_a_context_stays_with_it() -> None:
    known: Any = get_query_context("user", Person)
    writer: Any = get_query_context("user", Article)
    refused(
        "is several values",
        lambda: writer.keywords,
        lambda: known.friends.name,
        lambda: known.friends.equals(entity.a),
        lambda: known.friends == entity.a,
    )
    refused(
        "cannot be selected|not selected|condition is needed",
        lambda: Person.select(lambda p: {"friends": known.friends}),
        lambda: Person.select(lambda p: {"friends": known.friends.size()}),
        lambda: Person.select().where(lambda p: known.friends),
    )
    assert where(known.nick_names.size().gt(1)) == (
        '[">",["count",{"@ctx":"user","@path":"nickNames"}],1]'
    )
    refused("is no property", lambda: known.some, lambda: known.id)
    refused("two steps from a context", lambda: known.best_friend.name)
    names = known.nick_names
    refused("have no", names.max, names.min)
    refused("can hold several values", lambda: Person.select(lambda p: {"names": names}))
    # One node is read as one.
    assert where(known.best_friend == entity.a) == (
        '["=",{"@ctx":"user","@path":"bestFriend"},{"@id":"linked://tmp/entities/a"}]'
    )


# --- values


class Measured(Shape):
    share: One[Any] = literal_property(
        path=ex.share, node_kind=shacl.Literal, min_inclusive=0.1, max_inclusive=0.3
    )
    step: One[Any] = literal_property(path=ex.step, node_kind=shacl.Literal, in_=[0.1, 0.2])


def test_numbers_are_checked_as_they_are_written() -> None:
    for share in (0.1, Decimal("0.1"), 0.3, Decimal("0.3")):
        assert Measured.create(share=share).to_json().endswith(f'"share":{share}}}}}')
    for step in (0.1, Decimal("0.1"), 0.2, Decimal("0.2")):
        assert Measured.create(step=step).to_json().endswith(f'"step":{step}}}}}')
    with pytest.raises(ValidationError, match="at most"):
        Measured.create(share=0.1 + 0.2).to_json()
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
    nested = FieldSet.for_(Person, [{"friends": {"bestFriend": ["name", "hobby"]}}])
    assert nested.paths() == ("friends.bestFriend.name", "friends.bestFriend.hobby")


def test_sets_have_no_order_to_write() -> None:
    names: Any = {"a", "b"}
    nodes: Any = frozenset({entity.a})
    refused(
        "a set has no fixed order",
        lambda: Person.create(name="Moa", nick_names=names),
        lambda: Article.update(keywords=names).for_all(),
        lambda: Person.update(friends=change(add=nodes)).for_all(),
        lambda: Person.update(friends=change(remove=nodes)).for_all(),
        lambda: Person.select().where(lambda p: p.name.one_of(names)),
        lambda: Person.select().where(lambda p: p.id.not_one_of(nodes)),
        lambda: Person.select().for_all(nodes),
        lambda: TriplesBuilder.to_node(nodes),
        lambda: FieldSet.for_(Person, [{"friends": names}]),
        lambda: rdf_list(names),
        lambda: literal_property(path=ex.a, in_=names),
    )


def test_an_iterator_is_read_once_and_used_often() -> None:
    more = change(add=(node for node in [entity.a]), remove=iter([entity.b]))
    first, second = (Person.update(friends=more).for_(entity.p1).to_json() for _ in range(2))
    assert first == second
    assert '"@add":[{"@id":' in first
    assert f'"@remove":["{entity.b}"]' in first


def test_the_order_of_a_patch_is_kept() -> None:
    insert, delete = turtle("<urn:a> <urn:b> 1 ."), turtle("<urn:a> <urn:b> 2 .")
    one = DraftGraph.patch_content("urn:g", delete=delete, insert=insert).to_json()
    other = DraftGraph.update().for_("urn:g").patch_content(insert=insert, delete=delete)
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
    update = DraftGraph.update().for_("urn:g").replace_content(text_first, content_hash="")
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


def test_nobody_is_taken_back_by_every_other_target() -> None:
    nobody = Person.select(lambda p: p.name).for_(None)
    user = get_query_context("user")
    targets: tuple[Any, ...] = (nobody.for_(user), nobody.for_(entity.a), nobody.for_all())
    for query in targets:
        assert "nullSubject" not in query.to_json()
        assert "nullSubject" not in query.count().to_json()
        assert "nullSubject" in query.for_(None).to_json()
    assert '"subjects":["linked' in nobody.for_all([entity.a]).to_json()


def test_a_name_in_the_result_is_not_empty() -> None:
    refused(
        "a name that is not empty",
        lambda: Person.select(lambda p: {"": p.name}),
        lambda: Person.select(lambda p: p.friends.select(lambda f: {"": f.name})),
        lambda: FieldSet.for_(Person, lambda p: {"": p.name}),
    )


def test_any_name_can_be_in_the_result() -> None:
    query = Person.select(lambda p: {"cls": p.name, "self": p.hobby}).select(
        lambda p: {"self": p.name}
    )
    assert '"customKey":"self"' in query.to_json()


# --- transactions


def test_a_transaction_stays_with_the_query() -> None:
    query = Person.select(lambda p: {"n": p.name}).in_transaction("t")
    steps: tuple[Any, ...] = (
        query.limit(3),
        query.count(),
        query.exists(),
        query.group_by("n"),
        query.where(lambda m: m.name.equals("a")),
        query.for_(entity.a),
        Person.update(name="a").in_transaction("t").for_all(),
        Person.create(name="a").in_transaction("t").with_id("urn:a"),
    )
    for step in steps:
        assert step.to_json().endswith('"txId":"t"}')
    refused(
        "not for a nested select",
        lambda: Person.select(lambda p: p.friends.select(lambda f: f.name).in_transaction("t")),
    )


# --- shapes


def test_two_attributes_need_two_labels() -> None:
    with pytest.raises(ShapeError, match=r"Same\.a_b and Same\.aB have the same label, 'aB'"):

        class Same(Shape):
            a_b: One[str] = literal_property(path=ex.a)
            aB: One[str] = literal_property(path=ex.b)  # noqa: N815

    class Parent(Shape):
        a_b: One[str] = literal_property(path=ex.a)

    with pytest.raises(ShapeError, match=r"inherited property a_b, 'aB'; redeclare it under"):

        class Child(Parent):
            aB: One[str] = literal_property()  # noqa: N815


def test_a_property_that_would_be_ignored() -> None:
    class Plain:
        code: One[str] = literal_property(path=ex.code)

    with pytest.raises(ShapeError, match="which is no shape"):

        class Mixed(Plain, Shape):
            pass

    with pytest.raises(ShapeError, match="needs a declaration"):

        class Unfinished(Shape):
            code: One[str] = ex.code  # type: ignore[assignment]

    class Later(Shape):
        pass

    with pytest.raises(ShapeError, match="inside the class"):
        Later.code = literal_property(path=ex.code)  # type: ignore[attr-defined]


def test_a_sync_does_not_leave_out_what_it_cannot_read() -> None:
    class Partly(Shape):
        code: One[Missing] = object_property(path=ex.code)  # type: ignore[name-defined]  # noqa: F821

    try:
        for orphans in ("none", "owned_namespaces", "all"):
            with pytest.raises(ShapeError, match="'Missing', which is not declared"):
                sync_shapes(unusable_store(), orphans=orphans)
    finally:
        registry.restore(Partly.__iri__, None)


def test_a_name_that_would_be_hidden() -> None:
    with pytest.raises(ShapeError, match="leading underscore"):

        class Hidden(Shape):
            _path: One[str] = literal_property(path=ex.a)


def test_a_pattern_is_not_python() -> None:
    for pattern in (re.compile("a"), re.compile(r"\A a \Z", re.VERBOSE)):
        with pytest.raises(ShapeError, match="text of a JavaScript regular expression"):
            literal_property(path=ex.a, pattern=pattern)  # type: ignore[arg-type]


def test_two_shapes_from_one_function() -> None:
    def make(path: Any) -> type[Shape]:
        class Made(Shape):
            value: One[str] = literal_property(path=path)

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
    class Store(Stub):
        def answer(self, wire: str) -> object:
            return [{"id": "https://linked.cm/shape/core/Gone"}, {"id": "urn:other:Shape"}]

    with registered([]):
        plan = plan_sync(Store(), orphans=orphans)
        assert [task.shape for task in plan] == [shape.__iri__ for shape in registry.shapes()]
    assert {task.action for task in plan} == {"write"}


SCRIPT = """
from linked import One, Shape, literal_property
class Thing(Shape):
    name: One[str] = literal_property(path="https://example.org/name")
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
    assert '"9999"]' in where(p.name.one_of(names))

    def any_of(count: int) -> Any:
        born = ((p.birth_date.equals(date(2000, 1, 1))) for _ in range(count))
        return reduce(lambda left, right: left | right, born)

    assert where(any_of(500)).count("birthDate") == 500
    refused("nested too deeply", lambda: Person.select().where(lambda p: any_of(10000)))


def test_every_way_to_nest_too_deeply() -> None:
    def deep(start: Any, step: Callable[[Any], Any]) -> Any:
        return reduce(lambda inner, _: step(inner), range(2_000), start)

    def any_in_any(p: Any, depth: int = 2_000) -> Any:
        inner = depth - 1
        return p.friends.some(lambda f: any_in_any(f, inner)) if depth else p.name.equals("a")

    def nested(p: Any, depth: int) -> Any:
        return p.best_friend.select(lambda f: nested(f, depth - 1)) if depth else p.name

    by_hobby = Person.select(lambda p: {"hobby": p.hobby, "n": Expr.count()})
    builds: tuple[Build, ...] = (
        lambda: Person.select().where(lambda p: deep(p.name.equals("a"), operator.invert)),
        lambda: Person.select().where(lambda p: any_in_any(p)),
        lambda: Person.select().minus(lambda p: any_in_any(p)),
        lambda: Person.delete_where(lambda p: any_in_any(p)),
        lambda: Person.select(lambda p: deep(p.name, lambda name: name + "a")),
        lambda: Person.select().order_by(lambda p: deep(p.name, lambda name: name + "a")),
        lambda: Person.update(lambda p: {"name": deep(p.name, lambda name: name + "a")}).for_all(),
        lambda: deep(by_hobby, lambda query: query.where(lambda m: m.name.equals("a"))).group_by(
            "hobby"
        ),
        lambda: by_hobby.group_by("hobby").having(
            "n", lambda n: deep(n.gt(1), lambda test: test.not_())
        ),
        lambda: Person.create(best_friend=deep(Person(), lambda one: Person(best_friend=one))),
        lambda: Person.select(lambda p: nested(p, 2_000)),
        lambda: FieldSet.for_(Person, [deep(["name"], lambda inner: {"bestFriend": inner})]),
    )
    for build in builds:
        with pytest.raises(QueryError, match="nested too deeply"):
            build().to_json()
        try:
            shown = repr(build())
        except QueryError as error:
            shown = str(error)
        assert "nested too deeply" in shown


def test_a_query_shows_its_json() -> None:
    query = Person.select(lambda p: p.name)
    assert repr(query) == f"<Select {query.to_json()}>"
    assert repr(Person.update(name="a")).startswith("<Update incomplete: say which nodes")


def test_a_deactivated_property_is_not_checked() -> None:
    class Loose(Shape):
        old: One[Any] = literal_property(path=ex.old, max_count=0, deactivated=True)

    for value in ("x", Expr.now()):
        assert '"old"' in Loose.update(old=value).for_(entity.a).to_json()
