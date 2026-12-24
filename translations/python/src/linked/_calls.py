"""Where a program called the library: warnings point there, also when a thread does the work."""

from __future__ import annotations

import asyncio
import sys
import warnings
from collections.abc import Callable, Coroutine
from contextvars import ContextVar
from pathlib import Path
from types import FrameType
from typing import Any, ParamSpec, TypeVar

ParamsT = ParamSpec("ParamsT")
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
    function: Callable[ParamsT, ResultT], *args: ParamsT.args, **kwargs: ParamsT.kwargs
) -> Coroutine[Any, Any, ResultT]:
    """Calls a function in a thread, with the context variables of the task."""
    caller = _find_caller()

    async def run() -> ResultT:
        before = _caller.set(caller)
        try:
            return await asyncio.to_thread(function, *args, **kwargs)
        finally:
            _caller.reset(before)

    return run()
