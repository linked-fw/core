"""Cases of the newer contract. They go to their feature when the pinned version has them."""

from __future__ import annotations

from datetime import UTC, datetime

from fixtures import entity
from fixtures.people import Metric

from . import newer

# Instants, as core has them. A `datetime` with the offset is refused: see test_failures.py.
newer(
    {
        "values.dates/date-only-local": lambda: Metric.create(
            joined_on=datetime(2024, 12, 30, 22, tzinfo=UTC)
        ).with_id(entity.m3),
        "where.equals/date-only-local": lambda: Metric.select(lambda x: x.count).where(
            lambda x: x.joined_on.equals(datetime(2024, 2, 28, 22, tzinfo=UTC))
        ),
    }
)
