"""Datasets are told apart by identity: one of a program may be a dataclass, which has no hash, or
be equal to another."""

from __future__ import annotations

from collections.abc import Iterable, Iterator, MutableMapping
from typing import TypeVar

KeyT = TypeVar("KeyT")
ValueT = TypeVar("ValueT")


class ByIdentity(MutableMapping[KeyT, ValueT]):
    """A dict whose keys are the same only when they are one object."""

    def __init__(self) -> None:
        self._items: dict[int, tuple[KeyT, ValueT]] = {}

    def __getitem__(self, key: KeyT) -> ValueT:
        return self._items[id(key)][1]

    def __setitem__(self, key: KeyT, value: ValueT) -> None:
        self._items[id(key)] = key, value

    def __delitem__(self, key: KeyT) -> None:
        del self._items[id(key)]

    def __contains__(self, key: object) -> bool:
        return id(key) in self._items

    def __iter__(self) -> Iterator[KeyT]:
        return (key for key, _ in self._items.values())

    def __len__(self) -> int:
        return len(self._items)


def unique(items: Iterable[KeyT]) -> tuple[KeyT, ...]:
    """Each object once, in order."""
    return tuple({id(item): item for item in items}.values())
