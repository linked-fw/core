"""Literals of any datatype, query extensions, and paths that end at the same node."""

from typing import Any, cast

from fixtures import entity
from fixtures.field_notes import Article, Booking, Topic, field
from fixtures.people import Person
from fixtures.span import Span
from linked import Expr, FieldSet, Node, QueryExtension, TypedLiteral, ValueType

from . import cases, refused
from .where import people

A1 = TypedLiteral("A-1", field.code)


def topics(condition: Any) -> Any:
    return Topic.select(lambda t: t.name).where(condition)


def bookings(condition: Any) -> Any:
    return Booking.select(lambda b: b.name).where(condition)


cases(
    "values.typed-literals",
    {
        "equals": lambda: topics(lambda t: t.name.equals(A1)),
        "not-equals": lambda: topics(lambda t: t.name != A1),
        "one-of": lambda: topics(lambda t: t.name.one_of([A1, "x"])),
        "argument": lambda: Topic.select(lambda t: {"x": t.name.default_to(A1)}),  # type: ignore[arg-type]
        "empty": lambda: bookings(lambda b: b.code.equals(TypedLiteral("", field.code))),
        "create": lambda: Booking.create(name="Hall", code=A1),
        "create-with-id": lambda: Booking.create(id=entity.b2, code=A1),
        "fields": lambda: Booking.select(lambda b: [b.name, b.code]),
        "update": lambda: Booking.update(code=A1).for_(entity.b1),
        "list": lambda: Article.update(keywords=[A1, "b"]).for_(entity.a1),  # type: ignore[list-item]
    },
)
refused(
    "values.typed-literals",
    {
        "no-datatype": lambda: bookings(lambda b: b.code.equals(TypedLiteral("A-1", ""))),
        "other-datatype": lambda: Article.update(title=A1).for_(entity.a1),  # type: ignore[call-overload]
    },
)

# --- extensions

ONE_TO_FIVE = Span("1..5")

cases(
    "extensions.calls",
    {
        "field": lambda: Booking.select(lambda b: {"long": b.during.measure()}),
        "chain": lambda: Booking.select(lambda b: {"long": b.during.widen(2).measure().round()}),
        "condition": lambda: bookings(lambda b: b.during.overlaps(ONE_TO_FIVE)),
        "comparison": lambda: bookings(lambda b: b.during.measure() > 3),
        "equals": lambda: bookings(lambda b: b.during == ONE_TO_FIVE),
        "path-argument": lambda: bookings(lambda b: b.during.overlaps(b.during)),
        "aggregate": lambda: Booking.select(lambda b: {"all": b.breaks.hull()}),
        "grouped": lambda: Booking.select(
            lambda b: {"name": b.name, "all": b.during.hull(), "n": Expr.count()}
        ).group_by("name"),
        "sort": lambda: Booking.select(lambda b: b.name).order_by(lambda b: b.during.measure()),
        "minus": lambda: Booking.select(lambda b: b.name).minus(
            lambda b: b.during.overlaps(ONE_TO_FIVE)
        ),
        "match": lambda: Booking.select(
            lambda b: {
                "others": Booking.match(lambda o: o.during.overlaps(b.during)).select(
                    lambda o: [o.name]
                )
            }
        ),
        "with-min": lambda: Booking.select(
            lambda b: {"first": b.name.min(), "long": b.during.measure()}
        ),
        "value-only": lambda: Booking.select(lambda b: [b.name, b.during]),
        "count": lambda: bookings(lambda b: b.during.overlaps(ONE_TO_FIVE)).count(),
        "ask": lambda: bookings(lambda b: b.during.overlaps(ONE_TO_FIVE)).exists(),
        "create": lambda: Booking.create(name="Hall", during=ONE_TO_FIVE, breaks=[Span("2..3")]),
        "update": lambda: Booking.update(lambda b: {"during": b.during.widen(1)}).for_(entity.b1),
        "update-where": lambda: Booking.update(name="Hall").where(lambda b: b.during.measure() > 3),
        "upsert": lambda: (
            cast("Any", Booking).upsert(lambda b: {"during": b.during.widen(1)}).for_(entity.b1)
        ),
        "transaction": lambda: Booking.delete_where(
            lambda b: b.during.measure() > 3
        ).in_transaction("tx-1"),
        "delete": lambda: Booking.delete_where(lambda b: b.during.measure() > 3),
    },
)
refused(
    "extensions.calls",
    {"set-method": lambda: Booking.select(lambda b: {"x": b.breaks.measure()})},  # type: ignore[attr-defined]
)
X = Node("https://example.org/field/x")


class OtherSpan(ValueType[Any, Any], datatype=field.span):
    """Of a datatype that `span` has."""


refused(
    "extensions.register",
    {
        "name": lambda: QueryExtension("Span2"),
        "name-dash": lambda: QueryExtension("time-span"),
        "name-of-core": lambda: QueryExtension("min"),
        "member": lambda: QueryExtension("other", functions={"a.b": X}),
        "member-twice": lambda: QueryExtension("other", functions={"x": X}, aggregates={"x": X}),
        "relative-iri": lambda: QueryExtension("other", functions={"x": "x"}),
        "datatype-taken": lambda: QueryExtension("other", values=[OtherSpan]),
    },
)

# --- paths that end at the same node


def matching() -> Any:
    def fields(person: type[Person]) -> list[object]:
        hobby = person.best_friend.hobby.shared_as("hobby")
        return [person.name, hobby, person.hobby.shared_with(hobby)]

    return Person.select(fields)  # type: ignore[arg-type]


def two_hobbies() -> Any:
    return Person.select(
        lambda p: [p.hobby.shared_as("hobby"), p.best_friend.hobby.shared_as("hobby")]
    )


HOBBIES: list[Any] = [
    {"path": "bestFriend.hobby", "as": "hobby"},
    {"path": "hobby", "as": "hobby"},
]

cases("fieldset.compose", {"shared-nodes": lambda: FieldSet.for_(Person, HOBBIES)})
cases(
    "select.shared-nodes",
    {
        "texts": lambda: Person.select(
            lambda p: [
                p.name,
                p.best_friend.hobby.shared_as("hobby"),
                p.hobby.shared_as("hobby"),
            ]
        ),
        "matches": matching,
        "through-set": lambda: Person.select(
            lambda p: [p.name, p.friends.hobby.shared_as("hobby"), p.hobby.shared_as("hobby")]
        ),
        "labels": lambda: Person.select(["name", *HOBBIES]),
        "named": lambda: Person.select(
            lambda p: {
                "theirs": p.best_friend.hobby.shared_as("hobby"),
                "own": p.hobby.shared_as("hobby"),
            }
        ),
        "relations": lambda: Person.select(
            lambda p: [p.friends.shared_as("mate"), p.best_friend.shared_as("mate")]
        ),
        "subselect": lambda: Person.select(
            lambda p: [
                p.friends.shared_as("mate").select(lambda f: [f.name]),
                p.best_friend.shared_as("mate"),
            ]
        ),
        "filtered": lambda: Person.select(
            lambda p: [
                p.friends.where(lambda f: f.name.equals("Moa")).shared_as("mate"),
                p.best_friend.shared_as("mate"),
            ]
        ),
        "nested": lambda: Person.select(
            lambda p: [
                p.hobby.shared_as("hobby"),
                p.friends.select(lambda f: [f.hobby.shared_as("hobby")]),
            ]
        ),
        "set": lambda: Person.select(
            lambda p: [p.nick_names.shared_as("nick"), p.friends.name.shared_as("nick")]
        ),
        "set-matches": lambda: Person.select(
            lambda p: [p.name.shared_as("nick"), p.nick_names.shared_with(p.name.shared_as("nick"))]
        ),
        "one": lambda: Person.select(lambda p: [p.name, p.hobby.shared_as("hobby")]),
        "with-min": lambda: Person.select(
            lambda p: {
                "a": p.hobby.shared_as("hobby"),
                "b": p.best_friend.hobby.shared_as("hobby"),
                "first": p.friends.name.min(),
            }
        ),
        "grouped": lambda: Person.select(
            lambda p: {
                "hobby": p.hobby.shared_as("hobby"),
                "mates": p.best_friend.hobby.shared_as("hobby"),
                "n": Expr.count(),
            }
        ).group_by("hobby", "mates"),
        "in-condition": lambda: people(lambda p: p.hobby.shared_as("hobby").equals("Go")),
    },
)
refused(
    "select.shared-nodes",
    {
        "onwards": lambda: Person.select(
            lambda p: [p.friends.shared_as("mate").name, p.best_friend.shared_as("mate")]
        ),
        "subject": lambda: Person.select(lambda p: [p.shared_as("me"), p.name]),
        "empty-name": lambda: Person.select(lambda p: [p.hobby.shared_as("")]),
        "matches-unnamed": lambda: Person.select(
            lambda p: [p.hobby, p.hobby.shared_with(p.best_friend.hobby)]
        ),
        "count": lambda: two_hobbies().count(),
        "exists": lambda: two_hobbies().exists(),
    },
)
