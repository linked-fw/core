"""Which shape is in which store."""

from pathlib import Path

from linked import LinkedStorage, load_stores

from .shapes import Invoice, InvoiceLine

CONFIG = Path(__file__).with_name("linked.datasets.json")


def connect() -> None:
    stores = load_stores(CONFIG)
    LinkedStorage.set_default_dataset(stores["people"])
    LinkedStorage.set_dataset_for_shapes(stores["billing"], [Invoice, InvoiceLine])
    LinkedStorage.init()  # fails now, not at the first query, when a server cannot be reached
