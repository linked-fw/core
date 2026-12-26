"""The shapes that only the cases about shapes themselves use, and registries to use them in."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import replace
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from linked import (
    Many,
    Node,
    One,
    Ordered,
    Package,
    PropertyInfo,
    Shape,
    ShapeInfo,
    disallowed,
    literal_property,
    object_property,
    paths,
    registry,
)
from linked.ontologies import shacl, xsd

from .field_notes import (
    Article,
    Entry,
    PressReleaseShape,
    Route,
    Section,
    Topic,
    field,
)
from .inventory import Part
from .people import Dog, Employee, Metric, Person, Pet

__linked_package__ = "@example/Field_Notes"

ACME = Package("acme.inventory", base_uri="https://acme.example.org/")


class SubTopic(Topic):
    scope: One[str] = literal_property(path=field.scope)


class IndexCard(Shape, target_class=field.Trail):
    heading: One[str] = literal_property(path=field.heading)


class Trail(Shape, target_class=field.Trail):
    iri: One[str] = literal_property(path="https://example.org/field/iri")
    prefixed: One[str] = literal_property(path="field:prefixed")
    sequence: Many[str] = literal_property(path="field:a/field:b")
    sequence_list: Many[str] = literal_property(path=[field.a, field.b, field.c])
    alternative: Many[str] = literal_property(path="field:a|field:b/field:c")
    previous: Many[Trail] = object_property(path="^field:next")
    zero_or_more: Many[Trail] = object_property(path="field:next*")
    one_or_more: Many[Trail] = object_property(path="field:next+")
    zero_or_one: Many[Trail] = object_property(path="field:next?")
    grouped: Many[str] = literal_property(path="(field:a|^field:b)/<https://example.org/field/c>+")
    structured: Many[str] = literal_property(
        path=paths.alt(paths.inverse(field.a), paths.zero_or_one(paths.seq(field.b, field.c)))
    )
    single: Many[str] = literal_property(path=paths.seq(field.single), equals=field.iri)
    stops: Many[Trail] = object_property(path=[field.stage, field.stop], contains=True)


class Specimen(
    Shape,
    target_class=field.Specimen,
    description='Line one.\nA "quoted" word, a back\\slash, a\ttab: é ☕ 🎉',
):
    amount: Many[Decimal | float] = literal_property(
        path=field.amount,
        datatype=xsd.decimal,
        min_inclusive=-0.5,
        max_exclusive=1e21,
        default_value=1e-7,
    )
    levels: Many[int | float] = literal_property(
        path=field.level, datatype=xsd.integer, in_=[3, 1, 2.5], has_value=3
    )
    active: One[bool] = literal_property(path=field.active, default_value=False, has_value=True)
    seen_on: One[date] = literal_property(path=field.seenOn, default_value=date(2024, 2, 29))
    opens_at: One[str] = literal_property(
        path=field.opensAt, datatype=xsd.time, default_value="09:30:00"
    )
    marks: Many[str] = literal_property(path=field.mark, in_=["b", "a", "b", "", field.Mark, True])
    code: Many[str] = literal_property(
        path=field.code, pattern=r'^\d+\/"[\\w]"$', order=0, display_rank=2, display_hidden=False
    )
    habitats: Many[Node] = object_property(
        path=field.habitat, node_kind=shacl.BlankNode, class_=field.Habitat, min_count=0
    )
    awkward: Many[Node] = object_property(
        path=field["a/b"],
        has_value=field["ends-with."],
        default_value=Node("https://example.org/field/"),
    )


class Crate(Shape, package=ACME):
    lids: Many[Crate] = object_property(path=field.lid, contains=True)


class Patterns(Shape, target_class=field.Patterns):
    slash: Many[str] = literal_property(path=field.slash, pattern="^a/b$")
    slash_escaped: Many[str] = literal_property(path=field.slashEscaped, pattern=r"^a\/b$")
    slash_in_class: Many[str] = literal_property(path=field.slashInClass, pattern=r"[[/\]/]/\[/")
    line_ends: Many[str] = literal_property(path=field.lineEnds, pattern="a\nb\r[\n]\u2028\u2029\t")
    line_end_escaped: Many[str] = literal_property(
        path=field.lineEndEscaped, pattern="a\\\nb\\\\\n"
    )
    empty: Many[str] = literal_property(path=field.empty, pattern="")


class NativeTypes(Shape, target_class=field.NativeTypes):
    whole: One[int] = literal_property(path=field.whole)
    wholes: Many[int] = literal_property(path=field.wholes)
    binary: One[float] = literal_property(path=field.binary)
    exact: One[Decimal] = literal_property(path=field.exact)
    flag: One[bool] = literal_property(path=field.flag)
    day: One[date] = literal_property(path=field.day)
    moment: One[datetime] = literal_property(path=field.moment)
    text: One[str] = literal_property(path=field.text)
    named: One[int] = literal_property(path=field.named, datatype=xsd.long)


class Unsealed(Shape, target_class=field.Unsealed):
    stated: Many[str] = literal_property(path=field.stated, max_count=3)
    unlimited: Many[str] = literal_property(path=field.unlimited)
    listed: Ordered[str] = literal_property(path=field.listed)
    narrowed: Many[str] = literal_property(path=field.narrowed, max_count=2)


class HalfSealed(Unsealed, target_class=field.HalfSealed):
    narrowed: Many[str] = literal_property(path=field.narrowed, max_length=9)


class Sealed(HalfSealed, target_class=field.Sealed):
    stated = disallowed()
    unlimited = disallowed()
    listed = disallowed()
    narrowed = disallowed()


class Restated(Unsealed, target_class=field.Restated):
    unlimited: Many[str] = literal_property(max_count=5)


class Resealed(Restated, target_class=field.Resealed):
    unlimited = disallowed()


class Reopened(Sealed, target_class=field.Reopened):
    stated: Many[str] = literal_property(max_length=4)


class Dormant(Shape, target_class=field.Dormant):
    """Has a property that is switched off, though it says what it needs."""

    idle: Many[str] = literal_property(
        path=field.idle,
        min_count=1,
        has_value="x",
        equals=field.note,
        max_length=9,
        deactivated=True,
    )


class Awake(Dormant, target_class=field.Awake):
    idle = disallowed()


class Blank(Shape, target_class=field.Blank, description=""):
    defaults: Many[str] = literal_property(path=field.defaults, default_value="")
    has: Many[str] = literal_property(path=field.has, has_value="")
    texts: Many[str] = literal_property(path=field.texts, name="", description="")


class Translated(Shape, target_class=field.Translated):
    title: Many[str] = literal_property(
        path=field.title, language_in=["nl", "en-GB"], unique_lang=True
    )
    code: Many[str] = literal_property(path=field.code, pattern="^a.b$", pattern_flags="sgmi")


class Clash(Shape, name="Section.subsections.singleOwner", target_class=field.Clash):
    """Has the IRI that a sync gives to a constraint of `Section`."""


#: A shape made as data, with what no option of a class sets.
Extended = replace(
    Entry.__shape__,
    id="https://linked.cm/shape/field-notes/Extended",
    name="Extended",
    parent=Entry.__shape__,
    description=None,
    target_class=field.Extended,
    dependent=True,
    shared_target_class=True,
    closed=False,
    display_name="Extended entry",
    target_subjects_of=(field.extends, field.code),
    deactivated=False,
    message=("Not an extended entry", 'Zie de "regels"'),
    severity=shacl.Warning,
    and_shapes=(Topic.__iri__, Entry.__iri__),
    xone_shapes=(Section.__iri__,),
    not_shape=Route.__iri__,
    properties=(
        PropertyInfo(
            id="https://linked.cm/shape/field-notes/Extended.summary",
            label="summary",
            path=field.summary,
            node_kind=shacl.Literal,
            min_count=0,
            language_in=("nl", "en-GB"),
            unique_lang=True,
            flags="i",
            pattern=r"^\S",
            pattern_flags="i",
            deactivated=True,
            message=("No summary",),
            severity=shacl.Info,
            qualified_min_count=1,
            properties=("https://linked.cm/shape/field-notes/Entry.code",),
        ),
        PropertyInfo(
            id="https://linked.cm/shape/field-notes/Extended.nothing",
            label="nothing",
            path=field.nothing,
            language_in=(),
            in_=(),
        ),
    ),
)

#: Another, with empty texts, empty lists, false marks and noughts.
Sparse = ShapeInfo(
    id="https://linked.cm/shape/field-notes/Sparse",
    name="Sparse",
    package="@example/Field_Notes",
    description="",
    target_class=field.Sparse,
    closed=False,
    display_name="",
    deactivated=False,
    properties=(
        PropertyInfo(
            id="https://linked.cm/shape/field-notes/Sparse.texts",
            label="texts",
            path=field.texts,
            name="",
            description="",
            default_value="",
            has_value="",
            pattern="",
            flags="",
            in_=("",),
            language_in=("",),
            message=("",),
        ),
        PropertyInfo(
            id="https://linked.cm/shape/field-notes/Sparse.lists",
            label="lists",
            path=field.lists,
            in_=(),
            language_in=(),
        ),
        PropertyInfo(
            id="https://linked.cm/shape/field-notes/Sparse.marks",
            label="marks",
            path=field.marks,
            display_hidden=False,
            unique_lang=False,
            deactivated=False,
            default_value=False,
            has_value=False,
        ),
        PropertyInfo(
            id="https://linked.cm/shape/field-notes/Sparse.counts",
            label="counts",
            path=field.counts,
            min_count=0,
            max_count=0,
            order=0,
            display_rank=0,
            min_length=0,
            max_length=0,
            min_inclusive=0,
            max_inclusive=0,
            qualified_min_count=0,
            default_value=0,
        ),
    ),
)

# Those that only their own cases register come last.
ALL: dict[str, type[Shape]] = {
    shape.__shape__.name: shape
    for shape in (
        *(Person, Employee, Pet, Dog, Metric),
        *(Topic, Section, Entry, Article, PressReleaseShape, Route, Part),
        *(SubTopic, IndexCard, Trail, Specimen, Crate),
        *(Clash, Patterns, Unsealed, HalfSealed, Sealed, Restated, Resealed, Reopened, Blank),
        *(Dormant, Awake, Translated, NativeTypes),
    )
}
APART = (Clash, Unsealed, HalfSealed, Restated, Dormant)
#: The shapes that cases have one by one.
SHAPES: tuple[type[Shape] | ShapeInfo, ...] = (
    *(shape for shape in ALL.values() if shape not in APART),
    Extended,
    Sparse,
)


@contextmanager
def registered(names: list[str]) -> Iterator[None]:
    """A registry with the built-in shapes and these, in this order."""
    every: dict[str, Any] = registry._shapes
    registry._shapes = {
        **{iri: shape for iri, shape in every.items() if registry.is_built_in(shape)},
        **{ALL[name].__iri__: ALL[name] for name in names},
    }
    try:
        yield
    finally:
        registry._shapes = every
