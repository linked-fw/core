"""Where a program called the library: warnings point there, also when a thread does the work."""

from __future__ import annotations

import asyncio
import sys
import warnings
from collections.abc import Callable, Coroutine
from contextlib import AbstractContextManager, nullcontext
from contextvars import ContextVar, copy_context
from pathlib import Path
from types import FrameType
from typing import Any, TypeVar

ResultT = TypeVar("ResultT")

_OWN = str(Path(__file__).parent)
#: The caller, for work that is done in another thread than the one of the caller.
_caller: ContextVar[FrameType | None] = ContextVar("linked_caller", default=None)


def _find_caller() -> FrameType | None:
    frame = sys._getframe(1)
    while frame.f_code.co_filename.startswith(_OWN) and frame.f_back is not None:
        frame = frame.f_back
    return frame


def warn(message: str) -> None:
    """A warning at the line of the program that called the library."""
    frame = _caller.get() or _find_caller()
    assert frame is not None
    warnings.warn_explicit(
        message,
        UserWarning,
        frame.f_code.co_filename,
        frame.f_lineno,
        frame.f_globals.get("__name__", "<unknown>"),
        frame.f_globals.setdefault("__warningregistry__", {}),
    )


def in_thread(
    function: Callable[[], ResultT], around: AbstractContextManager[None] | None = None
) -> Coroutine[Any, Any, ResultT]:
    """Calls a function in a thread, with the context variables of the task. `around` is entered
    by the task that waits for it."""
    caller = _find_caller()

    async def run() -> ResultT:
        before = _caller.set(caller)
        try:
            with around or nullcontext():
                return await asyncio.to_thread(function)
        finally:
            _caller.reset(before)

    return run()


async def finished(function: Callable[[], None]) -> None:
    """Calls a function in a thread, all of it, also when the task that waits is cancelled."""
    before = _caller.set(_find_caller())
    try:
        context = copy_context()
    finally:
        _caller.reset(before)
    work = asyncio.get_running_loop().run_in_executor(None, context.run, function)
    # A failure that nobody waits for any more is not one to report.
    work.add_done_callback(lambda done: done.cancelled() or done.exception())
    await asyncio.shield(work)
