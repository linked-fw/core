"""The corpus' own shapes: every option of a shape and of a property is used once."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING, Any

from linked import (
    Many,
    Node,
    One,
    Ordered,
    Prefix,
    Shape,
    TypedLiteral,
    disallowed,
    linked_property,
    literal_property,
    object_property,
    paths,
)
from linked.ontologies import shacl, xsd

from . import Terms
from .span import Span

if TYPE_CHECKING:
    from .people import Person

__linked_package__ = "@example/Field_Notes"

field = Terms("https://example.org/field/")
Prefix.load({"field": "https://example.org/field/", "ex": "https://data.example.org/"})


class Topic(Shape, target_class=field.Topic, description="A subject a note is about."):
    name: One[str] = literal_property(path=field.topicName)
    broader: Many[Topic] = object_property(path=field.broader)


class Section(Shape, target_class=field.Section, dependent=True):
    heading: One[str] = literal_property(path=field.heading, datatype=xsd.string, required=True)
    position: One[int] = literal_property(path=field.position)
    subsections: Many[Section] = object_property(path=field.subsection, contains=True)


class Entry(
    Shape,
    target_class=field.Entry,
    description="Anything with a code.",
    shared_target_class=True,
):
    code: One[str] = literal_property(
        path="field:code",
        datatype=xsd.string,
        required=True,
        name="Code",
        description="The code printed on the label.",
        pattern=r"^[a-z]{2}-\d+$",
        pattern_flags="i",
        min_length=4,
        max_length=12,
        order=1,
        group=field.IdentityGroup,
        display_rank=1,
    )
    created_at: One[datetime] = literal_property(path=field.createdAt, display_hidden=True)
    remarks: Many[str] = literal_property(path=field.remark, deactivated=True)
    legacy_id: One[str] = literal_property(path=field.legacyId)


class Article(
    Entry, target_class=field.Article, closed=True, ignored_properties=[field.importedFrom]
):
    title: One[str] = literal_property(
        path=field.title, datatype=xsd.string, required=True, min_length=1
    )
    status: One[str] = literal_property(
        path=field.status, in_=["draft", "published", "archived"], default_value="draft"
    )
    rating: One[Decimal | float] = literal_property(
        path=field.rating, datatype=xsd.decimal, min_inclusive=0, max_inclusive=5
    )
    word_count: One[int] = literal_property(
        path=field.wordCount, min_exclusive=0, max_exclusive=1_000_000
    )
    tags: Many[str] = literal_property(path=field.tag, disjoint=field.title)
    published: One[bool] = literal_property(path=field.published)
    published_on: One[date] = literal_property(
        path=field.publishedOn, less_than=field.expiresAt, less_than_or_equals=field.updatedAt
    )
    updated_at: One[datetime] = literal_property(path=field.updatedAt)
    embargo: One[str] = literal_property(path=field.embargo, datatype=xsd.time)
    author: One[Person] = object_property(path=field.author)
    sections: Many[Section] = object_property(
        path=field.section, contains=True, sort_by=field.position
    )
    related: Many[Article] = object_property(path=field.related)
    # Relations that say the class of their nodes, but not their shape.
    topics: Many[Node] = object_property(path=field.topic, class_=field.Topic)
    main_topic: One[Node] = object_property(path=field.mainTopic, class_=field.Topic)
    # Relations that say neither.
    license: One[Node] = object_property(path=field.license, in_=[field.CC0, field["CC-BY"]])
    publisher: One[Node] = object_property(path=field.publisher, has_value=field.FieldPress)
    sources: Many[Node | str] = linked_property(path=field.source)
    location: One[Node] = object_property(path=field.location, node_kind=shacl.BlankNodeOrIRI)
    extra: Many[Any] = linked_property(path=field.extra)
    keywords: Ordered[str] = literal_property(path=field.keyword)
    contributors: Ordered[Node] = object_property(path=field.contributor)
    references: Ordered[Node | str] = linked_property(path=field.reference)


class PressReleaseShape(Article, name="PressRelease", target_class=field.PressRelease):
    title: One[str] = literal_property(max_length=80)
    contacts: Many[str] = literal_property(
        path=field.contact, datatype=xsd.string, min_count=1, max_count=3
    )
    legacy_id = disallowed()


class Booking(Shape, target_class=field.Booking):
    """Has values of an extension, and of a datatype that nothing knows."""

    name: One[str] = literal_property(path=field.name)
    during: One[Span] = literal_property(path=field.during)
    breaks: Many[Span] = literal_property(path=field["break"])
    code: One[TypedLiteral] = literal_property(path=field.bookingCode, datatype=field.code)


class Notice(Shape, target_class=field.Notice):
    blank: One[str] = literal_property(path=field.blank, pattern=r"^\s$")
    digits: One[str] = literal_property(path=field.digits, pattern=r"^\d+$")
    word: One[str] = literal_property(path=field.word, pattern=r"^\w+$")
    unit: One[str] = literal_property(path=field.unit, pattern="^.$")
    point: One[str] = literal_property(path=field.point, pattern="^.$", pattern_flags="u")
    dashed: One[str] = literal_property(path=field.dashed, pattern=r"^[\d-x]+$")
    letter: One[str] = literal_property(path=field.letter, pattern="^[ks]$", pattern_flags="i")
    folded: One[str] = literal_property(path=field.folded, pattern=r"^\w$", pattern_flags="iu")
    edge: One[str] = literal_property(path=field.edge, pattern=r"\bx", pattern_flags="iu")
    line: One[str] = literal_property(path=field.line, pattern="^ok$", pattern_flags="m")
    entries: Many[Entry] = object_property(path=field.entry)
    about: One[Node | str] = linked_property(path=field.about)
    # Literals of any type.
    remarks: Many[Any] = literal_property(path=field.remarks, node_kind=shacl.Literal)
    subtitle: One[Any] = literal_property(path=field.subtitle, node_kind=shacl.Literal)


class Route(Shape, target_class=field.Route):
    iri: One[str] = literal_property(path="https://example.org/field/iri")
    prefixed: One[str] = literal_property(path="field:prefixed")
    sequence: Many[str] = literal_property(path="field:a/field:b")
    sequence_list: Many[str] = literal_property(path=[field.a, field.b, field.c])
    alternative: Many[str] = literal_property(path="field:a|field:b/field:c")
    previous: Many[Route] = object_property(path="^field:next")
    zero_or_more: Many[Route] = object_property(path="field:next*")
    one_or_more: Many[Route] = object_property(path="field:next+")
    zero_or_one: Many[Route] = object_property(path="field:next?")
    negated: Many[Route] = object_property(path="!(field:next|^field:next)")
    grouped: Many[str] = literal_property(path="(field:a|^field:b)/<https://example.org/field/c>+")
    bracketed: One[str] = literal_property(path="<urn:field:d>")
    structured: Many[str] = literal_property(
        path=paths.alt(paths.inverse(field.a), paths.zero_or_one(paths.seq(field.b, field.c)))
    )
    aliases: Many[str] = literal_property(path=field.alias, equals=field.iri)
