"""Datasets from `linked.datasets.json`."""

from __future__ import annotations

import json
import traceback
from pathlib import Path
from typing import Any

import pytest

import contract
from linked import Dataset, DatasetError, RemoteDataset, load_stores, parse_datasets_config
from stores import Stub

REMOTE = "@_linked/server/shapes/quadstores/RemoteDataset"


def entry(**config: Any) -> dict[str, Any]:
    return {"store": REMOTE, "config": config}


def test_a_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    file = tmp_path / "linked.datasets.json"
    main = entry(url="${DATA_URL:-http://localhost:4000}", token="${DATA_TOKEN}", _why="...")
    file.write_text(json.dumps({"_note": "${NOT_READ}", "datasets": {"main": main}}))
    monkeypatch.setenv("DATA_TOKEN", "s3cret")
    monkeypatch.delenv("DATA_URL", raising=False)
    store = load_stores(file)["main"]
    assert isinstance(store, RemoteDataset)
    assert store.url == "http://localhost:4000"
    assert store._token.reveal() == "s3cret"


@pytest.mark.parametrize(
    ("text", "env", "want"),
    [
        ("${A}", {"A": "1"}, "1"),
        ("${A}-${B:-2}", {"A": "1"}, "1-2"),
        ("${B:-2}", {"B": ""}, "2"),
        ("${B:-}", {}, ""),
        ("${B:-a:-b c}", {}, "a:-b c"),
        ("${a} $A {A}", {"a": "1", "A": "2"}, "${a} $A {A}"),
        ("${A}", {"A": "${B}"}, "${B}"),
    ],
)
def test_variables(text: str, env: dict[str, str], want: str) -> None:
    raw = {"datasets": {"a": {"store": "x", "config": {"deep": [{"_no": 1, "b": text}]}}}}
    assert parse_datasets_config(raw, env)["datasets"]["a"]["config"] == {"deep": [{"b": want}]}


@pytest.mark.parametrize("env", [{}, {"TOKEN": ""}])
def test_a_variable_that_is_not_set(env: dict[str, str]) -> None:
    with pytest.raises(DatasetError, match="TOKEN, which is not set"):
        parse_datasets_config({"datasets": {"a": entry(token="${TOKEN}")}}, env)


@pytest.mark.parametrize(
    ("raw", "message"),
    [
        (None, "a JSON object"),
        ([], "a JSON object"),
        ({}, '"datasets"'),
        ({"datasets": []}, '"datasets"'),
        ({"datasets": {"a": 1}}, "'a' must be an object"),
        ({"datasets": {"a": {}}}, "'a' needs a text \"store\""),
        ({"datasets": {"a": {"store": ""}}}, "'a' needs a text \"store\""),
        ({"datasets": {"a": {"store": "x", "config": []}}}, '"config" must be an object'),
    ],
)
def test_a_wrong_config(raw: Any, message: str) -> None:
    with pytest.raises(DatasetError, match=message):
        parse_datasets_config(raw)


@pytest.mark.parametrize(
    ("config", "message"),
    [
        ({}, 'needs a text "url"'),
        ({"url": "http://a", "token": 5}, '"token" must be a text'),
        ({"url": "http://a", "timeout": "soon"}, '"timeout" must be'),
    ],
)
def test_a_wrong_store(config: dict[str, Any], message: str) -> None:
    with pytest.raises(DatasetError, match=f"dataset 'a' .*{message}"):
        load_stores(parse_datasets_config({"datasets": {"a": entry(**config)}}))


def test_what_is_not_read_is_told() -> None:
    config = parse_datasets_config({"datasets": {"a": entry(url="http://a", tokn="x", id="1")}})
    with pytest.warns(UserWarning, match="does not read tokn"):
        load_stores(config)
    graphs = {**entry(url="http://a", shapeGraph="default"), "graphs": {}}
    config = parse_datasets_config({"datasets": {"a": graphs}})
    with pytest.warns(UserWarning, match='"graphs"'), pytest.warns(UserWarning, match="shapeG"):
        load_stores(config)


def test_a_store_of_the_program() -> None:
    made: list[Any] = []

    def make(config: Any) -> Dataset:
        made.append(config)
        return Stub()

    config = parse_datasets_config({"datasets": {"a": {"store": "os/system"}}})
    assert isinstance(load_stores(config, {"os/system": make})["a"], Stub)
    assert made == [{}]
    # A name in a file is never code to load.
    with pytest.raises(DatasetError, match="'os/system' is not known"):
        load_stores(config)


def test_a_file_that_is_not_json_does_not_show_its_text(tmp_path: Path) -> None:
    file = tmp_path / "linked.datasets.json"
    file.write_text('{"token": "s3cret",,}')
    with pytest.raises(DatasetError, match="is not JSON") as raised:
        load_stores(file)
    assert "s3cret" not in "".join(traceback.format_exception(raised.value))


CASES = {
    id: case
    for id, case in contract.layer("config").items()
    # Where a sync writes ontologies and shapes, which nothing here reads yet.
    if case["id"].partition("/")[0] != "config.graph-targets"
}


@pytest.mark.parametrize("id", CASES)
def test_cases(id: str) -> None:
    case = CASES[id]
    if "error" in case or id == "config.refused/config-null":  # a library may refuse that one
        with pytest.raises(DatasetError):
            parse_datasets_config(case["file"], case["env"])
    else:
        assert parse_datasets_config(case["file"], case["env"]) == case["result"]
