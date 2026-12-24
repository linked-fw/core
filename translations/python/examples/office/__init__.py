"""An office: its people are in one store, its invoices in another."""

from linked import OntologyDeclaration, Package

from .ontologies import billing

__linked_package__ = Package("acme.office", base_uri="https://acme.example.org/")
__linked_package__.register_ontologies(
    [
        OntologyDeclaration(
            name="billing",
            namespace=billing.NAMESPACE,
            terms=billing,
            data=["ontologies/billing.ttl"],
            suggested_prefix="billing",
        )
    ],
    __file__,
)
