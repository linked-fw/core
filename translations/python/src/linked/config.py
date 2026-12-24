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
from collections.abc import Callable, Mapping
from dataclasses import dataclass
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


@dataclass(frozen=True, slots=True)
class DatasetEntry:
    """One entry of `datasets`: the name of a store, and what to make it with."""

    store: str
    #: Not in the `repr`, since it can have a token.
    config: Mapping[str, Any]

    def __repr__(self) -> str:
        return f"DatasetEntry(store={self.store!r}, config=...)"


def parse_datasets_config(
    raw: object, env: Mapping[str, str] | None = None
) -> dict[str, DatasetEntry]:
    """The entries of a file that was read as JSON, by name.

    `${VAR}` in a text is replaced from `env`, and `${VAR:-default}` too when the variable is unset
    or empty. Without a default that is an error. Keys that start with `_` are comments.
    """
    if not isinstance(raw, dict):
        raise DatasetError("the datasets config must be a JSON object")
    datasets = _filled(raw, env or {}).get("datasets")
    if not isinstance(datasets, dict):
        raise DatasetError('the datasets config needs an object "datasets"')
    return {name: _entry(name, entry) for name, entry in datasets.items()}


def load_stores(
    config: str | Path | Mapping[str, DatasetEntry],
    stores: Mapping[str, StoreFactory] | None = None,
) -> dict[str, Dataset]:
    """The datasets of a config, by name. A path is a file, with its `${VAR}` from the environment.

    `stores` has the kinds of store of your own, by the name the file has for them:
    `{"acme/Store": lambda config: AcmeStore(config["path"])}`. A name is only looked up, so a
    file can not make a program load code.
    """
    if isinstance(config, (str, Path)):
        config = parse_datasets_config(_read(Path(config)), os.environ)
    known = {**_BUILT_IN, **(stores or {})}
    loaded = {}
    for name, entry in config.items():
        make = known.get(entry.store)
        if make is None:
            raise DatasetError(
                f"dataset {name!r}: the store {entry.store!r} is not known; give what makes it, "
                f"load_stores(config, {{{entry.store!r}: ...}})"
            )
        try:
            loaded[name] = make(entry.config)
        except Exception as error:
            raise DatasetError(f"dataset {name!r} ({entry.store}): {error}") from error
    return loaded


def _read(file: Path) -> Any:
    try:
        return loads(file.read_text(encoding="utf-8"))
    except ValueError as error:
        # Without the cause, which has the whole text and the tokens in it.
        raise DatasetError(f"{file} is not JSON: {error}") from None


def _entry(name: str, entry: Any) -> DatasetEntry:
    if not isinstance(entry, dict):
        raise DatasetError(f"dataset {name!r} must be an object")
    store, config = entry.get("store"), entry.get("config", {})
    if not isinstance(store, str) or not store:
        raise DatasetError(f'dataset {name!r} needs a text "store", the name of a kind of store')
    if not isinstance(config, dict):
        raise DatasetError(f'dataset {name!r}: "config" must be an object')
    if "graphs" in entry:
        warnings.warn(
            f'dataset {name!r} has "graphs", which is not read from the config', stacklevel=3
        )
    return DatasetEntry(store, config)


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
