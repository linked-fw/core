"""Syncing. `sync.one` writes one shape, `sync.all` plans the writes of all of them."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from fixtures.field_notes import Route, Section, Topic
from fixtures.people import Person
from fixtures.shapes_layer import ALL, Clash
from linked import Shape

from . import REGISTERED, cases

TOPIC = "https://linked.cm/shape/field-notes/Topic"


class Unregistered:
    pass


def forced(name: str) -> Callable[[Any], Any]:
    return lambda sync: sync.one(ALL[name], force=True)


cases(
    "shape-sync.data",
    {
        name: forced(name)
        for name in (
            *("Topic", "Section", "Entry", "Article", "PressRelease", "Part"),
            *("SubTopic", "IndexCard", "Trail", "Specimen", "Crate"),
        )
    },
)

cases(
    "shape-sync.one",
    {
        "new": lambda sync: sync.one(Topic),
        "by-iri": lambda sync: sync.one(TOPIC),
        "unchanged": lambda sync: sync.one(Topic),
        "changed": lambda sync: sync.one(Topic),
        "no-hash": lambda sync: sync.one(Topic),
        "no-answer": lambda sync: sync.one(Topic),
        "other-rows": lambda sync: sync.one(Topic),
        "force": lambda sync: sync.one(Topic, force=True),
    },
)

cases(
    "shape-sync.all",
    {
        "empty-store": lambda sync: sync.all(),
        "unchanged": lambda sync: sync.all(),
        "one-changed": lambda sync: sync.all(),
        "order": lambda sync: sync.all(),
        "core-package": lambda sync: sync.all(),
        "orphan-left": lambda sync: sync.all(),
        "force": lambda sync: sync.all(force=True),
    },
)

cases(
    "shape-sync.orphans",
    {
        "all": lambda sync: sync.all(orphans="all"),
        "owned": lambda sync: sync.all(orphans="owned"),
        "none": lambda sync: sync.all(orphans="none"),
        "after-writes": lambda sync: sync.all(orphans="all"),
        "force": lambda sync: sync.all(orphans="all", force=True),
    },
)

REGISTERED["shape-sync.failures/generated-iri"] = [Section.__shape__.name, Clash.__shape__.name]

cases(
    "shape-sync.failures",
    {
        "unknown-iri": lambda sync: sync.one("https://linked.cm/shape/field-notes/Nothing"),
        "no-shape": lambda sync: sync.one(Unregistered),
        "core-package": lambda sync: sync.one(Person),
        "built-in": lambda sync: sync.one(Shape),
        "generated-iri": lambda sync: sync.one(Section),
        "generated-iri-all": lambda sync: sync.all(),
        "negated-path": lambda sync: sync.one(Route),
        "negated-path-all": lambda sync: sync.all(),
        "negated-path-force": lambda sync: sync.all(force=True),
        "read-fails": lambda sync: sync.one(Topic),
        "read-fails-all": lambda sync: sync.all(),
        "delete-fails": lambda sync: sync.one(Topic),
        "create-fails": lambda sync: sync.one(Topic),
        "one-task-fails": lambda sync: sync.all(),
    },
)
