"""Runs the example: `python -m office`, in the folder `examples`."""

import asyncio
from decimal import Decimal

from linked import ValidationError

from .shapes import Invoice, InvoiceLine, Person
from .stores import connect


def friends_of_semmy() -> list[Person]:
    people = (
        Person.select(lambda p: [p.name, p.birth_date, p.knows.name])
        .where(lambda p: p.knows.some(lambda k: k.name.equals("Semmy")))
        .order_by(lambda p: p.name)
        .exec()  # goes to the store of people
    )
    for person in people:
        # A `Person`: `birth_date` is a date or None, `knows` a list of `Person`.
        names = [friend.name for friend in person.knows]
        print(person.name, person.birth_date, names)
    return people


def who_know_a_compatriot() -> None:
    people = (
        Person.select(lambda p: p.name)
        .where(lambda p: p.knows.some(lambda k: k.nationality.equals(p.nationality)))
        .exec()
    )
    print("know somebody of their own country:", [person.name for person in people])


def bill(customer: Person) -> Invoice:
    invoice = Invoice.create(
        number="INV-0042",
        status="sent",
        customer=customer,
        lines=[
            InvoiceLine(description="Tuning a piano", quantity=2, price=Decimal("85.50")),
            InvoiceLine(description="Travel", quantity=1, price=Decimal("12.25")),
        ],
    ).exec()  # goes to the store of invoices
    print("made", invoice.number, "for", customer.name)
    return invoice


def refuse(customer: Person) -> None:
    try:
        Invoice.create(number="42", customer=customer, lines=[InvoiceLine(price=Decimal(0))]).exec()
    except ValidationError as error:  # nothing was sent
        for problem in error.problems:
            print("refused:", problem)


async def total_of(invoice: Invoice) -> Decimal:
    found = await Invoice.select(lambda i: [i.lines.quantity, i.lines.price]).for_(invoice)
    total = Decimal(0)
    for line in found.lines if found else []:
        total += (line.price or 0) * (line.quantity or 1)
    return total


def main() -> None:
    connect()
    customer, *_ = friends_of_semmy()
    who_know_a_compatriot()
    refuse(customer)
    invoice = bill(customer)
    print("total", asyncio.run(total_of(invoice)))

    Invoice.update(status="paid").for_(invoice).exec()
    paid = Invoice.select(lambda i: {"status": i.status, "lines": i.lines.size()}).for_(invoice)
    print(paid.exec())  # the fields have names, so this is a dict
    print("deleted", Invoice.delete(invoice).exec().count)


if __name__ == "__main__":
    main()
