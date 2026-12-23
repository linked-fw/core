"""Syncing shapes with a dataset whose `send` is a coroutine function: `await aio.sync_shapes(...)`.

Queries need nothing special: `await query.run(dataset)`.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Any, Literal

from .nodes import Node
from .query import Dataset
from .shape import Shape
from .sync import Orphans, Report, ResultT, Steps, planning, syncing


@dataclass(frozen=True, slots=True)
class SyncTask:
    """One shape to write or delete. Nothing happens before `run()`."""

    #: The IRI of the shape.
    shape: str
    action: Literal["write", "delete"]
    _dataset: Dataset[Awaitable[Any]] = field(repr=False)
    _steps: Callable[[], Steps[None]] = field(repr=False)

    async def run(self) -> None:
        """Does it. What the store raises comes through."""
        await _send_all(self._steps(), self._dataset)


async def sync_shapes(
    dataset: Dataset[Awaitable[Any]], *, force: bool = False, orphans: Orphans = "none"
) -> list[str]:
    """As `linked.sync_shapes()`, one shape after the other."""
    report = Report()
    for task in await plan_sync(dataset, force=force, orphans=orphans):
        with report.on(task.shape):
            await task.run()
    return report.done()


async def plan_sync(
    dataset: Dataset[Awaitable[Any]], *, force: bool = False, orphans: Orphans = "none"
) -> list[SyncTask]:
    """As `linked.plan_sync()`. The tasks may run at the same time."""
    plan = await _send_all(planning(force=force, orphans=orphans), dataset)
    return [SyncTask(step.shape, step.action, dataset, step.steps) for step in plan]


async def sync_shape(
    shape: type[Shape] | str | Node, dataset: Dataset[Awaitable[Any]], *, force: bool = False
) -> bool:
    """As `linked.sync_shape()`."""
    return await _send_all(syncing(shape, force=force), dataset)


async def _send_all(steps: Steps[ResultT], dataset: Dataset[Awaitable[Any]]) -> ResultT:
    answer = None
    while True:
        try:
            query = steps.send(answer)
        except StopIteration as end:
            result: ResultT = end.value
            return result
        answer = await query.run(dataset)
