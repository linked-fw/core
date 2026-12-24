"""The corpus' own shapes: every option of a shape and of a property is used once."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING, Any

from linked import (
    Many,
    Namespace,
    Node,
    One,
    Ordered,
    Shape,
    disallowed,
    paths,
    prefixes,
    prop,
    sh,
    xsd,
)

if TYPE_CHECKING:
    from .people import Person

__linked_package__ = "@example/Field_Notes"

field = Namespace("https://example.org/field/")
prefixes["field"] = "https://example.org/field/"
prefixes["ex"] = "https://data.example.org/"


class Topic(Shape, target_class=field.Topic, description="A subject a note is about."):
    name: One[str] = prop(field.topicName)
    broader: Many[Topic] = prop(field.broader)


class Section(Shape, target_class=field.Section, dependent=True):
    heading: One[str] = prop(field.heading, datatype=xsd.string, required=True)
    position: One[int] = prop(field.position)
    subsections: Many[Section] = prop(field.subsection, owned=True)


class Entry(
    Shape,
    target_class=field.Entry,
    description="Anything with a code.",
    shared_target_class=True,
):
    code: One[str] = prop(
        "field:code",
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
    created_at: One[datetime] = prop(field.createdAt, display_hidden=True)
    remarks: Many[str] = prop(field.remark, deactivated=True)
    legacy_id: One[str] = prop(field.legacyId)


class Article(
    Entry, target_class=field.Article, closed=True, ignored_properties=[field.importedFrom]
):
    title: One[str] = prop(field.title, datatype=xsd.string, required=True, min_length=1)
    status: One[str] = prop(field.status, in_=["draft", "published", "archived"], default="draft")
    rating: One[Decimal | float] = prop(
        field.rating, datatype=xsd.decimal, min_inclusive=0, max_inclusive=5
    )
    word_count: One[int] = prop(field.wordCount, min_exclusive=0, max_exclusive=1_000_000)
    tags: Many[str] = prop(field.tag, disjoint=field.title)
    published: One[bool] = prop(field.published)
    published_on: One[date] = prop(
        field.publishedOn, less_than=field.expiresAt, less_than_or_equals=field.updatedAt
    )
    updated_at: One[datetime] = prop(field.updatedAt)
    embargo: One[str] = prop(field.embargo, datatype=xsd.time)
    author: One[Person] = prop(field.author)
    sections: Many[Section] = prop(field.section, owned=True, sort_by=field.position)
    related: Many[Article] = prop(field.related)
    # Relations that say the class of their nodes, but not their shape.
    topics: Many[Node] = prop(field.topic, class_=field.Topic)
    main_topic: One[Node] = prop(field.mainTopic, class_=field.Topic)
    # Relations that say neither.
    license: One[Node] = prop(field.license, in_=[field.CC0, field["CC-BY"]])
    publisher: One[Node] = prop(field.publisher, has_value=field.FieldPress)
    sources: Many[Node | str] = prop(field.source)
    location: One[Node] = prop(field.location, node_kind=sh.BlankNodeOrIRI)
    extra: Many[Any] = prop(field.extra)
    keywords: Ordered[str] = prop(field.keyword)
    contributors: Ordered[Node] = prop(field.contributor)
    references: Ordered[Node | str] = prop(field.reference)


class PressReleaseShape(Article, name="PressRelease", target_class=field.PressRelease):
    title: One[str] = prop(max_length=80)
    contacts: Many[str] = prop(field.contact, datatype=xsd.string, min_count=1, max_count=3)
    legacy_id = disallowed()


class Notice(Shape, target_class=field.Notice):
    blank: One[str] = prop(field.blank, pattern=r"^\s$")
    digits: One[str] = prop(field.digits, pattern=r"^\d+$")
    word: One[str] = prop(field.word, pattern=r"^\w+$")
    unit: One[str] = prop(field.unit, pattern="^.$")
    point: One[str] = prop(field.point, pattern="^.$", pattern_flags="u")
    dashed: One[str] = prop(field.dashed, pattern=r"^[\d-x]+$")
    letter: One[str] = prop(field.letter, pattern="^[ks]$", pattern_flags="i")
    folded: One[str] = prop(field.folded, pattern=r"^\w$", pattern_flags="iu")
    edge: One[str] = prop(field.edge, pattern=r"\bx", pattern_flags="iu")
    line: One[str] = prop(field.line, pattern="^ok$", pattern_flags="m")
    entries: Many[Entry] = prop(field.entry)
    about: One[Node | str] = prop(field.about)
    # Literals of any type.
    remarks: Many[Any] = prop(field.remarks, node_kind=sh.Literal)
    subtitle: One[Any] = prop(field.subtitle, node_kind=sh.Literal)


class Route(Shape, target_class=field.Route):
    iri: One[str] = prop("https://example.org/field/iri")
    prefixed: One[str] = prop("field:prefixed")
    sequence: Many[str] = prop("field:a/field:b")
    sequence_list: Many[str] = prop([field.a, field.b, field.c])
    alternative: Many[str] = prop("field:a|field:b/field:c")
    previous: Many[Route] = prop("^field:next")
    zero_or_more: Many[Route] = prop("field:next*")
    one_or_more: Many[Route] = prop("field:next+")
    zero_or_one: Many[Route] = prop("field:next?")
    negated: Many[Route] = prop("!(field:next|^field:next)")
    grouped: Many[str] = prop("(field:a|^field:b)/<https://example.org/field/c>+")
    bracketed: One[str] = prop("<urn:field:d>")
    structured: Many[str] = prop(
        paths.alt(paths.inverse(field.a), paths.zero_or_one(paths.seq(field.b, field.c)))
    )
    aliases: Many[str] = prop(field.alias, equals=field.iri)
