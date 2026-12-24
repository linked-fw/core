"""A shape of a package with its own base IRI."""

from __future__ import annotations

from linked import One, Package, Shape, literal_property

from .field_notes import field

__linked_package__ = Package("acme.inventory", base_uri="https://acme.example.org/")


class Part(Shape):
    sku: One[str] = literal_property(path=field.sku)
