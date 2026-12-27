"""The shapes of the office."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Literal

from linked import Many, Node, One, Shape, literal_property, object_property
from linked.ontologies import shacl

from .ontologies import billing, schema


class Person(Shape, target_class=schema.Person):
    """Someone the office knows."""

    name: One[str] = literal_property(path=schema.name, required=True, max_length=80)
    email: One[str] = literal_property(path=schema.email, pattern=r"^[^@\s]+@[^@\s]+$")
    birth_date: One[date] = literal_property(path=schema.birthDate)
    homepage: One[Node] = object_property(path=schema.url, node_kind=shacl.IRI)
    nationality: One[Node] = object_property(path=schema.nationality, class_=schema.Country)
    knows: Many[Person] = object_property(path=schema.knows)


class InvoiceLine(Shape, target_class=billing.InvoiceLine, dependent=True):
    """What an invoice asks money for. It is deleted with its invoice."""

    description: One[str] = literal_property(path=billing.description, min_length=3, max_length=200)
    quantity: One[int] = literal_property(path=billing.quantity, min_inclusive=1, max_inclusive=999)
    price: One[Decimal] = literal_property(path=billing.price, required=True, min_exclusive=0)


class Invoice(Shape, target_class=billing.Invoice):
    """An invoice to one person."""

    number: One[str] = literal_property(path=billing.number, required=True, pattern=r"^INV-\d{4}$")
    status: One[Literal["draft", "sent", "paid"]] = literal_property(path=billing.status)
    customer: One[Person] = object_property(path=billing.customer, required=True)
    lines: Many[InvoiceLine] = object_property(path=billing.line, contains=True, min_count=1)
