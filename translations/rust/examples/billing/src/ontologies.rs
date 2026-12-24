//! The words that the data of this app is written in.

use linked_core::ontology;

ontology! {
    /// The part of schema.org that we use.
    #[ontology(suggested_prefix = "schema")]
    pub mod schema = "https://schema.org/" { Person, Country, name, email, knows, nationality }
}

ontology! {
    /// Our own words for bills.
    #[ontology(suggested_prefix = "bill", data = ["../data/billing.ttl"])]
    pub mod billing = "https://example.org/ont/billing/" {
        /// A bill for one customer.
        Invoice,
        InvoiceLine,
        Status, Draft, Sent, Paid,
        number, issuedOn, customer, status, line,
        description, amount,
    }
}
