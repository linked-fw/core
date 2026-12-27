"""What every test starts with."""

from collections.abc import Iterator

import pytest

from linked import query_context


@pytest.fixture(autouse=True)
def without_contexts() -> Iterator[None]:
    """No context has a node, also when a query of the contract set one in the test before."""
    before = query_context._nodes.set({})
    yield
    query_context._nodes.reset(before)
