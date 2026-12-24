"""The ontology of the office itself: invoices. Its data is in `billing.ttl`."""

from linked import create_name_space

NAMESPACE = "https://acme.example.org/ont/billing/"
ns = create_name_space(NAMESPACE)

Invoice = ns("Invoice")
InvoiceLine = ns("InvoiceLine")

number = ns("number")
status = ns("status")
customer = ns("customer")
line = ns("line")
description = ns("description")
quantity = ns("quantity")
price = ns("price")
