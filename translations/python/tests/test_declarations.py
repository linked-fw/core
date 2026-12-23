"""Declaring shapes: names, forward references, inheritance and the mistakes people make."""

from __future__ import annotations

import sys
from datetime import datetime
from types import ModuleType
from typing import Any, Literal

import pytest

from linked import (
    Many,
    Namespace,
    One,
    Ordered,
    Package,
    Shape,
    ShapeError,
    UnknownPropertyError,
    ValidationError,
    disallowed,
    prop,
    shape_by_iri,
    shapes,
    xsd,
)
from linked.registry import package_of_module
from linked.shape import _TAKEN, ShapeMeta

__linked_package__ = "declarations"

ex = Namespace("https://example.org/declared/")


class Author(Shape, target_class=ex.Author):
    full_name: One[str] = prop(ex.name)
    mentor: One[Author] = prop(ex.mentor)
    # `Book` is declared further down.
    books: Many[Book] = prop(ex.book)
    url: One[str] = prop(ex.homepage, label="homepageURL")


class Book(Shape, target_class=ex.Book):
    title: One[str] = prop(ex.title, required=True)
    author: One[Author] = prop(ex.author)
    published: One[datetime] = prop(ex.published)


class Novel(Book, target_class=ex.Novel):
    genre: One[str] = prop(ex.genre)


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
    assert '"fields":["homepageURL"]' in Author.select(Author.url).to_json()


def test_shapes_can_name_themselves_and_later_shapes() -> None:
    query = Author.select(Author.mentor.mentor.full_name, Author.books.author.full_name)
    assert '"fields":["mentor.mentor.fullName","books.author.fullName"]' in query.to_json()


def test_shapes_in_a_function_find_each_other() -> None:
    class Parent(Shape):
        child: One[Child] = prop(ex.child)

    class Child(Shape):
        parent: One[Parent] = prop(ex.parent)

    assert '["child.parent.child"]' in Parent.select(Parent.child.parent.child).to_json()


def test_a_shape_that_does_not_exist_is_named() -> None:
    class Lonely(Shape):
        friend: One[Missing] = prop(ex.friend)  # type: ignore[name-defined]  # noqa: F821

    with pytest.raises(ShapeError, match="Lonely: friend uses 'Missing', which is not declared"):
        Lonely.select(Lonely.friend)


def test_inherited_attributes_belong_to_the_subclass() -> None:
    query = Novel.select(Novel.title).where(Novel.title == "Emma").order_by(Novel.title)
    assert query.to_json().startswith(
        '{"v":"1.10","shape":"https://linked.cm/shape/declarations/Novel"'
    )
    assert Novel.__shape__.find("title") == Book.__shape__.find("title")


def test_an_inherited_attribute_of_the_parent_works_in_the_subclass() -> None:
    assert Novel.select(Book.title).to_json() == Novel.select(Novel.title).to_json()


def test_the_attributes_of_a_subclass_do_not_work_in_the_parent() -> None:
    with pytest.raises(Exception, match="Novel"):
        Book.select(Novel.genre)


def test_names_that_shapes_use_themselves_are_refused() -> None:
    with pytest.raises(ShapeError, match="call the attribute select_, its label stays 'select'"):

        class Bad(Shape):
            select: One[str] = prop(ex.select)


def test_every_method_of_a_shape_is_reserved() -> None:
    methods = {name for name in dir(ShapeMeta) if not name.startswith("_")}
    assert methods <= _TAKEN


def test_a_trailing_underscore_is_left_out_of_the_label() -> None:
    class Choice(Shape):
        select_: One[str] = prop(ex.select)
        from_: One[str] = prop(ex.from_)

    assert Choice.__shape__.labels[:2] == ("select", "from")


@pytest.mark.parametrize("missing", ["declaration", "type"])
def test_half_a_property_is_refused(missing: str) -> None:
    if missing == "declaration":
        with pytest.raises(ShapeError, match=r"name needs a declaration: = prop\(\.\.\.\)"):

            class NoDeclaration(Shape):
                name: One[str]
    else:
        with pytest.raises(ShapeError, match="name needs a type: One"):

            class NoType(Shape):
                name = prop(ex.name)


def test_a_refused_shape_can_be_declared_again() -> None:
    def declare(path: Any) -> type[Shape]:
        class Again(Shape):
            name: One[str] = prop(path)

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


def test_disallowed_values() -> None:
    class Anonymous(Author):
        full_name: One[str] = disallowed()

    info = Anonymous.__shape__.find("fullName")
    assert info is not None
    assert info.max_count == 0


def test_choices_in_the_type_are_the_allowed_values() -> None:
    class Draft(Shape):
        status: One[Literal["draft", "done"]] = prop(ex.status)

    info = Draft.__shape__.find("status")
    assert info is not None
    assert info.in_ == ("draft", "done")
    assert Draft.create(status="done").to_json()


def test_a_list_has_one_value() -> None:
    class Playlist(Shape):
        songs: Ordered[str] = prop(ex.song)

    info = Playlist.__shape__.find("songs")
    assert info is not None
    assert info.max_count == 1


def test_the_package_of_a_module() -> None:
    assert package_of_module(__name__).name == "declarations"
    package = Package("urn-shapes", base_uri="https://shapes.example.org/")

    class Tag(Shape, package=package):
        name: One[str] = prop(ex.name)

    assert Tag.__iri__.startswith("https://shapes.example.org/")


def test_an_unknown_attribute_names_the_known_ones() -> None:
    with pytest.raises(UnknownPropertyError, match="Author has no property nam"):
        Author.nam  # type: ignore[attr-defined]  # noqa: B018
    assert not hasattr(Author, "nam")


def module_with(name: str, source: str) -> Any:
    """A module `name` with these shapes, as if it was imported."""
    module = ModuleType(name)
    sys.modules[name] = module
    header = "from __future__ import annotations\nfrom linked import *\n"
    exec(f"{header}ex = Namespace('https://example.org/{name}/')\n{source}", vars(module))
    return module


def test_a_later_shape_is_not_mistaken_for_one_of_another_module() -> None:
    # `PathNode` is a shape of the library too, and `Address` one of another module.
    module_with("other_app", "class Address(Shape):\n    street: One[str] = prop(ex.street)")
    app = module_with(
        "some_app",
        """
class Customer(Shape):
    home: One[Address] = prop(ex.home)
    wishes: Many[PathNode] = prop(ex.wish)
class Regular(Customer):
    card: One[str] = prop(ex.card)
class Address(Shape):
    city: One[str] = prop(ex.city)
class PathNode(Shape):
    title: One[str] = prop(ex.title)
""",
    )
    query = app.Regular.select(app.Regular.home.city, app.Regular.wishes.title)
    assert '"fields":["home.city","wishes.title"]' in query.to_json()


def test_a_name_that_two_modules_have_needs_an_import() -> None:
    for name in ("first_shop", "second_shop"):
        module_with(name, "class Till(Shape):\n    code: One[str] = prop(ex.code)")
    clerk = module_with("clerks", "class Clerk(Shape):\n    till: One[Till] = prop(ex.till)").Clerk
    with pytest.raises(ShapeError, match="shape of first_shop and second_shop"):
        clerk.select(clerk.till)


def test_a_property_that_core_does_not_disallow_gives_a_warning() -> None:
    class Notice(Shape):
        title: One[str] = prop(ex.title)
        tags: Many[str] = prop(ex.tag)

    class Bare(Notice):
        title = disallowed()

    with pytest.raises(ValidationError, match="disallowed"):
        Bare.create(title="x").to_json()

    with pytest.warns(UserWarning, match="Tagless.tags stays allowed") as given:

        class Tagless(Notice):
            tags = disallowed()

    assert given[0].filename == __file__
    assert Tagless.create(tags=["x"]).to_json()
