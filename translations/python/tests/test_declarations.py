"""Declaring shapes: names, forward references, inheritance and the mistakes people make."""

from __future__ import annotations

import sys
from datetime import date, datetime, time
from decimal import Decimal
from types import ModuleType
from typing import Any, Literal

import pytest

from fixtures import Terms
from fixtures.field_notes import field
from fixtures.span import Span
from linked import (
    Many,
    Node,
    One,
    Ordered,
    Package,
    Shape,
    ShapeError,
    TypedLiteral,
    UnknownPropertyError,
    ValidationError,
    change,
    disallowed,
    linked_property,
    literal_property,
    object_property,
    shape_by_iri,
    shapes,
)
from linked.metadata import PropertyInfo
from linked.ontologies import xsd
from linked.registry import package_of_module
from linked.shape import TAKEN, ShapeMeta

__linked_package__ = "declarations"

ex = Terms("https://example.org/declared/")


class Author(Shape, target_class=ex.Author):
    full_name: One[str] = literal_property(path=ex.name)
    mentor: One[Author] = object_property(path=ex.mentor)
    # `Book` is declared further down.
    books: Many[Book] = object_property(path=ex.book)
    url: One[str] = literal_property(path=ex.homepage, label="homepageURL")


class Book(Shape, target_class=ex.Book):
    title: One[str] = literal_property(path=ex.title, required=True)
    author: One[Author] = object_property(path=ex.author)
    published: One[datetime] = literal_property(path=ex.published)


class Novel(Book, target_class=ex.Novel):
    genre: One[str] = literal_property(path=ex.genre)


def test_attributes_are_snake_case_and_labels_camel_case() -> None:
    assert Author.__shape__.labels == (
        "fullName",
        "mentor",
        "books",
        "homepageURL",
        "label",
        "type",
    )


def test_a_label_can_be_chosen() -> None:
    assert '"fields":["homepageURL"]' in Author.select(lambda p: p.url).to_json()


def test_shapes_can_name_themselves_and_later_shapes() -> None:
    query = Author.select(lambda p: [p.mentor.mentor.full_name, p.books.author.full_name])
    assert '"fields":["mentor.mentor.fullName","books.author.fullName"]' in query.to_json()


def test_shapes_in_a_function_find_each_other() -> None:
    class Parent(Shape):
        child: One[Child] = object_property(path=ex.child)

    class Child(Shape):
        parent: One[Parent] = object_property(path=ex.parent)

    assert '["child.parent.child"]' in Parent.select(lambda p: p.child.parent.child).to_json()


def test_a_shape_that_does_not_exist_is_named() -> None:
    class Lonely(Shape):
        friend: One[Missing] = object_property(path=ex.friend)  # type: ignore[name-defined]  # noqa: F821

    with pytest.raises(ShapeError, match="Lonely: friend uses 'Missing', which is not declared"):
        Lonely.select(lambda p: p.friend)


def test_inherited_attributes_belong_to_the_subclass() -> None:
    query = (
        Novel.select(lambda p: p.title)
        .where(lambda p: p.title.equals("Emma"))
        .order_by(lambda p: p.title)
    )
    assert query.to_json().startswith(
        '{"v":"1.11","shape":"https://linked.cm/shape/declarations/Novel"'
    )
    assert Novel.__shape__.find("title") == Book.__shape__.find("title")


def test_an_inherited_attribute_of_the_parent_works_in_the_subclass() -> None:
    assert Novel.select(lambda p: p.title).to_json() == Novel.select(lambda p: p.title).to_json()


def test_the_attributes_of_a_subclass_do_not_work_in_the_parent() -> None:
    with pytest.raises(Exception, match="Book has no property genre"):
        Book.select(lambda p: p.genre)  # type: ignore[attr-defined]


def test_names_that_shapes_use_themselves_are_refused() -> None:
    with pytest.raises(ShapeError, match="call the attribute select_, its label stays 'select'"):

        class Bad(Shape):
            select: One[str] = literal_property(path=ex.select)


def test_every_method_of_a_shape_is_reserved() -> None:
    methods = {name for name in dir(ShapeMeta) if not name.startswith("_")}
    assert methods <= TAKEN


def test_a_trailing_underscore_is_left_out_of_the_label() -> None:
    class Choice(Shape):
        select_: One[str] = literal_property(path=ex.select)
        from_: One[str] = literal_property(path=ex.from_)

    assert Choice.__shape__.labels[:2] == ("select", "from")


@pytest.mark.parametrize("missing", ["declaration", "type"])
def test_half_a_property_is_refused(missing: str) -> None:
    if missing == "declaration":
        with pytest.raises(
            ShapeError, match=r"name needs a declaration: = literal_property\(path="
        ):

            class NoDeclaration(Shape):
                name: One[str]
    else:
        with pytest.raises(ShapeError, match="name needs a type: One"):

            class NoType(Shape):
                name = literal_property(path=ex.name)


def test_a_refused_shape_can_be_declared_again() -> None:
    def declare(path: Any) -> type[Shape]:
        class Again(Shape):
            name: One[str] = literal_property(path=path)

        return Again

    with pytest.raises(ShapeError):
        declare("not a prefix")
    assert shape_by_iri(declare(ex.name).__iri__)


def test_two_shapes_cannot_have_one_iri() -> None:
    def declare(package: str) -> None:
        exec(
            "class Twin(Shape, package=package):\n    pass",
            {"Shape": Shape, "package": package, "__name__": __name__},
        )

    declare("twins")
    with pytest.raises(ShapeError, match="Twin"):
        exec(
            "class Other(Shape, package='twins', name='Twin'):\n    pass",
            {"Shape": Shape, "__name__": __name__},
        )


def test_shapes_lists_what_is_declared() -> None:
    declared = set(shapes())
    assert {Author, Book, Novel, Shape} <= declared
    assert shape_by_iri(Author.__iri__) is Author


def test_metadata_is_data() -> None:
    title = Book.__shape__.find("title")
    assert title is not None
    assert (title.min_count, title.max_count, title.datatype) == (1, 1, None)
    published = Book.__shape__.find("published")
    assert published is not None
    assert published.datatype == xsd.dateTime


def test_the_datatype_follows_from_the_type() -> None:
    class Typed(Shape, target_class=ex.Typed):
        whole: One[int] = literal_property(path=ex.whole)
        wholes: Many[int] = literal_property(path=ex.wholes)
        binary: One[float] = literal_property(path=ex.binary)
        exact: One[Decimal] = literal_property(path=ex.exact)
        flag: One[bool] = literal_property(path=ex.flag)
        day: One[date] = literal_property(path=ex.day)
        moment: One[datetime] = literal_property(path=ex.moment)
        text: One[str] = literal_property(path=ex.text)
        choice: One[Literal["a", "b"]] = literal_property(path=ex.choice)
        mixed: One[int | str] = literal_property(path=ex.mixed)
        named: One[int] = literal_property(path=ex.named, datatype=xsd.long)

    class Retyped(Typed, target_class=ex.Retyped):
        named: One[int] = literal_property(path=ex.named, max_inclusive=9)

    assert {prop.label: prop.datatype for prop in Typed.__shape__.properties} == {
        "whole": xsd.integer,
        "wholes": xsd.integer,
        "binary": xsd.double,
        "exact": xsd.decimal,
        "flag": xsd.boolean,
        "day": xsd.date,
        "moment": xsd.dateTime,
        "text": None,
        "choice": None,
        "mixed": None,
        "named": xsd.long,
    }
    # What is declared again keeps the datatype that was named before.
    again = Retyped.__shape__.find("named")
    assert again
    assert again.datatype == xsd.long
    with pytest.raises(ShapeError, match="cannot have values of the type"):

        class Timed(Shape, target_class=ex.Timed):
            at: One[time] = literal_property(path=ex.at)


def test_disallowed_values() -> None:
    class Anonymous(Author):
        full_name: One[str] = disallowed()

    info = Anonymous.__shape__.find("fullName")
    assert info is not None
    assert info.max_count == 0


def test_choices_in_the_type_are_the_allowed_values() -> None:
    class Draft(Shape):
        status: One[Literal["draft", "done"]] = literal_property(path=ex.status)

    info = Draft.__shape__.find("status")
    assert info is not None
    assert info.in_ == ("draft", "done")
    assert Draft.create(status="done").to_json()


def test_a_list_has_one_value() -> None:
    class Playlist(Shape):
        songs: Ordered[str] = literal_property(path=ex.song)

    info = Playlist.__shape__.find("songs")
    assert info is not None
    assert info.max_count == 1


def test_the_package_of_a_module() -> None:
    assert package_of_module(__name__).name == "declarations"
    package = Package("urn-shapes", base_uri="https://shapes.example.org/")

    class Tag(Shape, package=package):
        name: One[str] = literal_property(path=ex.name)

    assert Tag.__iri__.startswith("https://shapes.example.org/")


def test_an_unknown_attribute_names_the_known_ones() -> None:
    with pytest.raises(UnknownPropertyError, match="Author has no property nam"):
        Author.select(lambda p: p.nam)  # type: ignore[attr-defined]
    assert not hasattr(Author, "nam")


def module_with(name: str, source: str) -> Any:
    """A module `name` with these shapes, as if it was imported."""
    module = ModuleType(name)
    sys.modules[name] = module
    header = "from __future__ import annotations\nfrom linked import *\n"
    exec(f"{header}ex = create_name_space('https://example.org/{name}/')\n{source}", vars(module))
    return module


def test_a_later_shape_is_not_mistaken_for_one_of_another_module() -> None:
    # `PathNode` is a shape of the library too, and `Address` one of another module.
    module_with(
        "other_app",
        'class Address(Shape):\n    street: One[str] = literal_property(path=ex("street"))',
    )
    app = module_with(
        "some_app",
        """
class Customer(Shape):
    home: One[Address] = object_property(path=ex("home"))
    wishes: Many[PathNode] = object_property(path=ex("wish"))
class Regular(Customer):
    card: One[str] = literal_property(path=ex("card"))
class Address(Shape):
    city: One[str] = literal_property(path=ex("city"))
class PathNode(Shape):
    title: One[str] = literal_property(path=ex("title"))
""",
    )
    query = app.Regular.select(lambda p: [p.home.city, p.wishes.title])
    assert '"fields":["home.city","wishes.title"]' in query.to_json()


def test_a_name_that_two_modules_have_needs_an_import() -> None:
    for name in ("first_shop", "second_shop"):
        module_with(
            name, 'class Till(Shape):\n    code: One[str] = literal_property(path=ex("code"))'
        )
    clerk = module_with(
        "clerks", 'class Clerk(Shape):\n    till: One[Till] = object_property(path=ex("till"))'
    ).Clerk
    with pytest.raises(ShapeError, match="shape of first_shop and second_shop"):
        clerk.select(lambda p: p.till)


def test_a_disallowed_property_takes_no_value() -> None:
    class Notice(Shape):
        title: One[str] = literal_property(path=ex.title)
        tags: Many[str] = literal_property(path=ex.tag)
        steps: Ordered[str] = literal_property(path=ex.step)
        related: Many[Shape] = object_property(path=ex.related)

    class Bare(Notice):
        title = disallowed()
        tags = disallowed()
        steps = disallowed()
        related = disallowed()

    class Barest(Bare):
        tags: Many[str] = literal_property(max_length=3)

    for shape in (Bare, Barest):
        wrong: tuple[dict[str, Any], ...] = (
            {"title": "x"},
            {"tags": "x"},
            {"tags": ["x"]},
            {"steps": ["x"]},
            {"steps": []},
            {"related": change(add=[ex.a])},
        )
        for value in wrong:
            with pytest.raises(ValidationError, match="is disallowed on this shape"):
                shape.update(**value).for_(ex.a).to_json()
        shape.update(title=None, tags=[], steps=None).for_(ex.a).to_json()
        shape.update(related=change(remove=[ex.a])).for_(ex.a).to_json()


def test_the_flags_of_a_pattern() -> None:
    def flags(given: str) -> str:
        class Coded(Shape):
            code: One[str] = literal_property(path=ex.code, pattern="a", pattern_flags=given)

        (code,) = Coded.__shape__.properties
        return code.pattern_flags

    assert flags("sgi") == "gis"
    for wrong in ("x", "ii"):
        with pytest.raises(ShapeError, match="flags of a pattern"):
            flags(wrong)


# --- an override and the type of its annotation


class Stock(Shape, target_class=ex.Stock):
    code: One[str] = literal_property(path=ex.code)
    typed: One[str] = literal_property(path=ex.typed, datatype=xsd.string)
    amount: One[int] = literal_property(path=ex.amount)
    weight: One[int | Decimal] = literal_property(path=ex.weight)
    day: One[date] = literal_property(path=ex.day)
    tags: Many[str] = literal_property(path=ex.tag)
    first: Many[str] = literal_property(path=ex.first, max_count=1)
    maker: One[Author] = object_property(path=ex.maker)
    near: Many[Node] = object_property(path=ex.near)
    about: One[Node | str] = linked_property(path=ex.about)
    free: One[Any] = literal_property(path=ex.free)
    long: One[Any] = literal_property(path=ex.long, datatype=xsd.integer)
    span: One[Span] = literal_property(path=ex.span)
    other: One[TypedLiteral] = literal_property(path=ex.other, datatype=field.span)


def override(name: str, annotation: Any, **options: Any) -> PropertyInfo:
    of = annotation.__args__[0]
    is_node = isinstance(of, type) and issubclass(of, (Shape, Node))
    declare = object_property if is_node else literal_property
    if of == Node | str:
        declare = linked_property
    body = {
        "__annotations__": {name: annotation},
        "__module__": __name__,
        name: declare(**options),
    }
    made = ShapeMeta("Copied", (Stock,), body, target_class=ex.Copied)
    found = made.__shape__.find(name)
    assert found is not None
    return found


@pytest.mark.parametrize(
    ("name", "annotation", "problem"),
    [
        ("code", Many[str], "Many"),
        ("amount", Many[int], "Many"),
        ("maker", Many[Author], "Many"),
        ("code", One[int], "int"),
        ("code", One[bool], "bool"),
        ("code", One[TypedLiteral], "TypedLiteral"),
        ("code", One[Author], "Author"),
        ("code", One[Node | str], "Node"),
        ("typed", One[int], "int"),
        ("amount", One[str], "str"),
        ("amount", One[bool], "bool"),
        ("amount", One[float], "float"),
        ("amount", One[int | Decimal], "Decimal"),
        ("weight", One[float], "float"),
        ("day", One[datetime], "datetime"),
        ("maker", One[str], "str"),
        ("maker", One[Node], "Node"),
        ("tags", One[int], "int"),
        ("long", One[str], "str"),
        ("long", One[Decimal], "Decimal"),
        ("span", One[str], "str"),
        ("span", One[TypedLiteral], "TypedLiteral"),
        ("amount", One[Literal["a", "b"]], "str"),
    ],
)
def test_an_override_of_another_type(name: str, annotation: Any, problem: str) -> None:
    with pytest.raises(ShapeError, match=rf"Copied\.{name} overrides .*\b{problem}\b"):
        override(name, annotation)


def test_a_count_does_not_make_many_of_one() -> None:
    with pytest.raises(ShapeError, match="is Many"):
        override("code", Many[str], max_count=1)


@pytest.mark.parametrize(
    ("name", "annotation"),
    [
        ("code", One[str]),
        ("code", One[Literal["a", "b"]]),
        ("weight", One[int]),
        ("tags", One[str]),
        ("tags", Many[str]),
        ("first", Many[str]),
        ("maker", One[Author]),
        ("near", Many[Author]),
        ("near", One[Node]),
        ("about", One[str]),
        ("about", One[Author]),
        ("free", One[int]),
        ("long", One[int]),
        ("other", One[Span]),
    ],
)
def test_an_override_that_narrows_the_type(name: str, annotation: Any) -> None:
    assert override(name, annotation).attribute == name


def test_an_override_that_leaves_the_type_open() -> None:
    assert override("amount", One[Any]).python_type is int
    assert override("typed", One[Any]).python_type is str


def test_a_type_is_kept_through_the_shapes_between() -> None:
    class Between(Stock, target_class=ex.Between):
        code: One[Any] = literal_property(required=True)
        tags: One[str] = literal_property()  # type: ignore[assignment]

    with pytest.raises(ShapeError, match=r"Wrong\.code overrides .* its type is str"):

        class Wrong(Between, target_class=ex.Wrong):
            code: One[int] = literal_property()

    with pytest.raises(ShapeError, match=r"Widened\.tags overrides .* is One"):

        class Widened(Between, target_class=ex.Widened):
            tags: Many[str] = literal_property()  # type: ignore[assignment]


def test_a_property_of_several_types_can_be_disallowed() -> None:
    class Weightless(Stock, target_class=ex.Weightless):
        weight = disallowed()

    found = Weightless.__shape__.find("weight")
    assert found is not None
    assert found.max_count == 0
