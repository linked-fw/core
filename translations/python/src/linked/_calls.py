"""Where a program called the library: warnings point there, also when a thread does the work."""

from __future__ import annotations

import asyncio
import sys
import warnings
from collections.abc import Callable, Coroutine
from concurrent.futures import ThreadPoolExecutor
from contextlib import AbstractContextManager, nullcontext
from contextvars import Context, ContextVar, copy_context
from pathlib import Path
from typing import Any, NamedTuple, TypeVar

ResultT = TypeVar("ResultT")

_OWN = str(Path(__file__).parent)


class _Caller(NamedTuple):
    """A line of the program. Not its frame, which would keep all variables of the caller."""

    file: str
    line: int
    module: dict[str, Any]


#: The caller, for work that is done in another thread than the one of the caller.
_caller: ContextVar[_Caller | None] = ContextVar("linked_caller", default=None)


def _find_caller() -> _Caller:
    frame = sys._getframe(1)
    while frame.f_code.co_filename.startswith(_OWN) and frame.f_back is not None:
        frame = frame.f_back
    return _Caller(frame.f_code.co_filename, frame.f_lineno, frame.f_globals)


def warn(message: str) -> None:
    """A warning at the line of the program that called the library."""
    file, line, module = _caller.get() or _find_caller()
    warnings.warn_explicit(
        message,
        UserWarning,
        file,
        line,
        module.get("__name__", "<unknown>"),
        module.setdefault("__warningregistry__", {}),
    )


def _start(function: Callable[[], ResultT], context: Context) -> asyncio.Future[ResultT]:
    def in_new_thread() -> ResultT:
        # The threads of asyncio are used again, and may still have the `threading.local` of another
        # user, which a hook such as `headers` would read.
        with ThreadPoolExecutor(1, thread_name_prefix="linked") as thread:
            return thread.submit(context.run, function).result()

    # In its executor, as `asyncio.run()` waits for that one before it ends.
    return asyncio.get_running_loop().run_in_executor(None, in_new_thread)


def _context_of(caller: _Caller) -> Context:
    context = copy_context()
    context.run(_caller.set, caller)
    return context


def in_thread(
    function: Callable[[], ResultT], around: AbstractContextManager[None] | None = None
) -> Coroutine[Any, Any, ResultT]:
    """Calls a function in a thread, with the context variables of whoever calls this, and not of
    whoever awaits it. `around` is entered by the task that waits for it."""
    context = _context_of(_find_caller())

    async def run() -> ResultT:
        with around or nullcontext():
            return await _start(function, context)

    return run()


async def finished(function: Callable[[], None]) -> None:
    """Calls a function in a thread, all of it, also when the task that waits is cancelled."""
    work = _start(function, _context_of(_find_caller()))
    # A failure that nobody waits for any more is not one to report.
    work.add_done_callback(lambda done: done.cancelled() or done.exception())
    await asyncio.shield(work)
