"""Datasets from a file, `linked.datasets.json`: what is different each time a program is deployed.

```json
{
  "datasets": {
    "main": {
      "store": "@_linked/server/shapes/quadstores/RemoteDataset",
      "config": {"url": "${DATA_URL:-http://localhost:4000}", "token": "${DATA_TOKEN}"}
    }
  }
}
```

Which shape goes where is not in the file, but in code: `LinkedStorage.set_dataset_for_shapes()`.
"""

from __future__ import annotations

import os
import re
import warnings
from collections.abc import Callable, Iterable, Mapping
from pathlib import Path
from typing import Any, TypeAlias

from ._answers import loads
from .dataset import Dataset
from .errors import DatasetError
from .remote import RemoteDataset

#: Makes a dataset from the `config` of its entry.
StoreFactory: TypeAlias = Callable[[Mapping[str, Any]], Dataset]

_BUILT_IN: Mapping[str, StoreFactory] = {
    "@_linked/server/shapes/quadstores/RemoteDataset": RemoteDataset.from_config
}
_PLACEHOLDER = re.compile(r"\$\{([A-Z0-9_]+)(?::-([^}]*))?\}")


def parse_datasets_config(raw: object, env: Mapping[str, str] | None = None) -> dict[str, Any]:
    """Checks a config that was read as JSON, and fills it in.

    `${VAR}` in a text is replaced from `env`, and so is `${VAR:-default}`, which has a value for
    when the variable is unset or empty. Without one that is an error. Keys that start with `_` are
    comments and left out. Sections and keys this library does not know stay.
    """
    if not isinstance(raw, dict):
        raise DatasetError("the datasets config must be a JSON object")
    try:
        config: dict[str, Any] = _filled(raw, env or {})
    except RecursionError:
        raise DatasetError("the datasets config is nested too deep") from None
    _entries(config)
    return config


def load_stores(
    config: str | Path | Mapping[str, Any],
    stores: Mapping[str, StoreFactory] | None = None,
) -> dict[str, Dataset]:
    """The datasets of a config, by name.

    The config is a file, whose `${VAR}` are read from the environment, or what
    `parse_datasets_config()` gives.

    `stores` has the kinds of store of your own, by the name the file has for them:
    `{"acme/Store": lambda config: AcmeStore(config["path"])}`. A name is only looked up, so a
    file can not make a program load code.
    """
    if isinstance(config, (str, Path)):
        config = parse_datasets_config(_read(Path(config)), os.environ)
    known = {**_BUILT_IN, **(stores or {})}
    loaded = {}
    for name, entry in _entries(config):
        store = entry["store"]
        _tell_ignored(name, entry)
        make = known.get(store)
        if make is None:
            raise DatasetError(
                f"dataset {name!r}: the store {store!r} is not known; give what makes it, "
                f"load_stores(config, {{{store!r}: ...}})"
            )
        try:
            loaded[name] = make(entry["config"])
        except Exception as error:
            raise DatasetError(f"dataset {name!r} ({store}): {error}") from error
    return loaded


def _read(file: Path) -> Any:
    try:
        return loads(file.read_text(encoding="utf-8"))
    except ValueError as error:
        # Without the cause, which has the whole text and the tokens in it.
        raise DatasetError(f"{file} is not JSON: {error}") from None


def _entries(config: Mapping[str, Any]) -> Iterable[tuple[str, dict[str, Any]]]:
    datasets = config.get("datasets")
    if not isinstance(datasets, dict):
        raise DatasetError('the datasets config needs an object "datasets"')
    for name, entry in datasets.items():
        _check(name, entry)
    return datasets.items()


def _check(name: str, entry: Any) -> None:
    if not isinstance(entry, dict):
        raise DatasetError(f"dataset {name!r} must be an object")
    store = entry.get("store")
    if not isinstance(store, str) or not store:
        raise DatasetError(f'dataset {name!r} needs a text "store", the name of a kind of store')
    if not isinstance(entry.setdefault("config", {}), dict):
        raise DatasetError(f'dataset {name!r}: "config" must be an object')


def _tell_ignored(name: str, entry: Mapping[str, Any]) -> None:
    if "graphs" in entry:
        warnings.warn(
            f'dataset {name!r}: "graphs" is not read; which shape goes to which dataset is said in '
            "code, with LinkedStorage.set_dataset_for_shapes()",
            stacklevel=3,
        )
    for key in ("ontologyGraph", "shapeGraph"):
        if key in entry["config"]:
            warnings.warn(f"dataset {name!r}: {key!r} is not read in its config", stacklevel=3)


def _filled(value: Any, env: Mapping[str, str]) -> Any:
    if isinstance(value, str):
        return _PLACEHOLDER.sub(lambda match: _variable(match, env), value)
    if isinstance(value, list):
        return [_filled(item, env) for item in value]
    if isinstance(value, dict):
        return {k: _filled(item, env) for k, item in value.items() if not k.startswith("_")}
    return value


def _variable(match: re.Match[str], env: Mapping[str, str]) -> str:
    found = env.get(match[1]) or match[2]
    if found is None:
        raise DatasetError(f"the datasets config needs the variable {match[1]}, which is not set")
    return found
