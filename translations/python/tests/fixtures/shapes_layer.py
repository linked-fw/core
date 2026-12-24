"""The shapes that only the cases about shapes themselves use, and registries to use them in."""

from __future__ import annotations

import warnings
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import replace
from datetime import date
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
    paths,
    prop,
    registry,
    sh,
    xsd,
)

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
    scope: One[str] = prop(field.scope)


class IndexCard(Shape, target_class=field.Trail):
    heading: One[str] = prop(field.heading)


class Trail(Shape, target_class=field.Trail):
    iri: One[str] = prop("https://example.org/field/iri")
    prefixed: One[str] = prop("field:prefixed")
    sequence: Many[str] = prop("field:a/field:b")
    sequence_list: Many[str] = prop([field.a, field.b, field.c])
    alternative: Many[str] = prop("field:a|field:b/field:c")
    previous: Many[Trail] = prop("^field:next")
    zero_or_more: Many[Trail] = prop("field:next*")
    one_or_more: Many[Trail] = prop("field:next+")
    zero_or_one: Many[Trail] = prop("field:next?")
    grouped: Many[str] = prop("(field:a|^field:b)/<https://example.org/field/c>+")
    structured: Many[str] = prop(
        paths.alt(paths.inverse(field.a), paths.zero_or_one(paths.seq(field.b, field.c)))
    )
    single: Many[str] = prop(paths.seq(field.single), equals=field.iri)
    stops: Many[Trail] = prop([field.stage, field.stop], owned=True)


class Specimen(
    Shape,
    target_class=field.Specimen,
    description='Line one.\nA "quoted" word, a back\\slash, a\ttab: é ☕ 🎉',
):
    amount: Many[Decimal | float] = prop(
        field.amount, datatype=xsd.decimal, min_inclusive=-0.5, max_exclusive=1e21, default=1e-7
    )
    levels: Many[int | float] = prop(
        field.level, datatype=xsd.integer, in_=[3, 1, 2.5], has_value=3
    )
    active: One[bool] = prop(field.active, default=False, has_value=True)
    seen_on: One[date] = prop(field.seenOn, default=date(2024, 2, 29))
    opens_at: One[str] = prop(field.opensAt, datatype=xsd.time, default="09:30:00")
    marks: Many[str] = prop(field.mark, in_=["b", "a", "b", "", field.Mark, True])
    code: Many[str] = prop(
        field.code, pattern=r'^\d+\/"[\\w]"$', order=0, display_rank=2, display_hidden=False
    )
    habitats: Many[Node] = prop(
        field.habitat, node_kind=sh.BlankNode, class_=field.Habitat, min_count=0
    )
    awkward: Many[Node] = prop(
        field["a/b"], has_value=field["ends-with."], default=Node(str(field))
    )


class Crate(Shape, package=ACME):
    lids: Many[Crate] = prop(field.lid, owned=True)


class Patterns(Shape, target_class=field.Patterns):
    slash: Many[str] = prop(field.slash, pattern="^a/b$")
    slash_escaped: Many[str] = prop(field.slashEscaped, pattern=r"^a\/b$")
    slash_in_class: Many[str] = prop(field.slashInClass, pattern=r"[[/\]/]/\[/")
    line_ends: Many[str] = prop(field.lineEnds, pattern="a\nb\r[\n]\u2028\u2029\t")
    line_end_escaped: Many[str] = prop(field.lineEndEscaped, pattern="a\\\nb\\\\\n")
    empty: Many[str] = prop(field.empty, pattern="")


class Unsealed(Shape, target_class=field.Unsealed):
    stated: Many[str] = prop(field.stated, max_count=3)
    unlimited: Many[str] = prop(field.unlimited)
    listed: Ordered[str] = prop(field.listed)
    narrowed: Many[str] = prop(field.narrowed, max_count=2)


class HalfSealed(Unsealed, target_class=field.HalfSealed):
    narrowed: Many[str] = prop(field.narrowed, max_length=9)


with warnings.catch_warnings():
    warnings.simplefilter("ignore")  # three of these stay allowed

    class Sealed(HalfSealed, target_class=field.Sealed):
        stated = disallowed()
        unlimited = disallowed()
        listed = disallowed()
        narrowed = disallowed()


class Restated(Unsealed, target_class=field.Restated):
    unlimited: Many[str] = prop(max_count=5)


class Resealed(Restated, target_class=field.Resealed):
    unlimited = disallowed()


class Reopened(Sealed, target_class=field.Reopened):
    stated: Many[str] = prop(max_length=4)


class Blank(Shape, target_class=field.Blank, description=""):
    defaults: Many[str] = prop(field.defaults, default="")
    has: Many[str] = prop(field.has, has_value="")
    texts: Many[str] = prop(field.texts, name="", description="")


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
    severity=sh.Warning,
    and_shapes=(Topic.__iri__, Entry.__iri__),
    xone_shapes=(Section.__iri__,),
    not_shape=Route.__iri__,
    properties=(
        PropertyInfo(
            id="https://linked.cm/shape/field-notes/Extended.summary",
            label="summary",
            path=field.summary,
            node_kind=sh.Literal,
            min_count=0,
            language_in=("nl", "en-GB"),
            unique_lang=True,
            flags="i",
            pattern=r"^\S",
            pattern_flags="i",
            deactivated=True,
            message=("No summary",),
            severity=sh.Info,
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

# Those that only their own cases register come last.
ALL: dict[str, type[Shape]] = {
    shape.__shape__.name: shape
    for shape in (
        *(Person, Employee, Pet, Dog, Metric),
        *(Topic, Section, Entry, Article, PressReleaseShape, Route, Part),
        *(SubTopic, IndexCard, Trail, Specimen, Crate),
        *(Clash, Patterns, Unsealed, HalfSealed, Sealed, Restated, Resealed, Reopened, Blank),
    )
}
#: The shapes that cases have one by one.
SHAPES: tuple[type[Shape] | ShapeInfo, ...] = (
    *(shape for shape in ALL.values() if shape not in (Clash, Unsealed, HalfSealed, Restated)),
    Extended,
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
