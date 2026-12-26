//! An app with people in one data server and their invoices in another.
//!
//! `cargo run -p billing-example` starts two small servers with a few prepared answers and talks to
//! them. With `DATA_URL` and `BILLING_URL` in the environment it talks to those instead. With the
//! argument `shapes` it prints its shapes as JSON, for a server that has to know them first.

mod demo;
mod ontologies;
mod shapes;

use linked_core::{expr, fields, iri, prelude::*};
use linked_core::{load_stores, parse_datasets_config, register_ontologies, registry};
use linked_core::{Date, ExecError, LinkedStorage, Prefix};

use ontologies::{billing, schema};
use shapes::{Invoice, InvoiceLine, Person};

type Result<T, E = Box<dyn std::error::Error>> = std::result::Result<T, E>;

/// Names the shapes, the ontologies, and which data lives where.
fn connect(env: impl Fn(&str) -> Option<String>) -> Result<()> {
    registry::register::<(Person, Invoice, InvoiceLine)>()?;
    register_ontologies([schema::ONTOLOGY, billing::ONTOLOGY])?;
    Prefix::load([("schema", schema::NAMESPACE), ("bill", billing::NAMESPACE)])?;

    let config = parse_datasets_config(include_str!("../linked.backend.datasets.json"), env)?;
    let stores = load_stores(&config)?;
    LinkedStorage::set_default_dataset(stores.get("main")?);
    LinkedStorage::set_dataset_for_shapes::<(Invoice, InvoiceLine)>(stores.get("billing")?);
    Ok(())
}

/// Tells each store about the shapes of its data. A shape that did not change is not sent.
async fn sync() -> Result<()> {
    let sync = registry::current().sync_shape_graphs().app_graph("https://example.org/graph/shapes");
    let done = sync.run_routed().await?;
    for (store, shapes) in done.stores {
        println!(
            "{store} got the shapes of {} and has those of {}",
            shapes.written.len(),
            shapes.skipped.len()
        );
    }
    match done.failed.into_iter().next() {
        Some((_, error)) => Err(error.into()),
        None => Ok(()),
    }
}

async fn read() -> Result<()> {
    let people = Person::select(|p| (p.name(), p.email(), p.knows().name()))
        .where_(|p| p.name().equals("Semmy"))
        .await?;
    for person in &people {
        // Each field has the type that the shape gives it.
        let (name, email, friends): &(String, Option<String>, Vec<String>) = &person.fields;
        println!("{name} <{}> knows {}", email.as_deref().unwrap_or("-"), friends.join(" and "));
    }

    // The same words, and another server.
    let invoices = Invoice::select(|i| {
        fields! {
            number: i.number(),
            issued_on: i.issued_on(),
            customer: i.customer(),
            lines: i.lines().select(|l| (l.description(), l.amount())),
        }
    })
    .where_(|i| i.status().equals(billing::Sent) & i.lines().some(|l| l.amount().gt(100)))
    .order_by_desc(|i| i.issued_on())
    .limit(10)
    .await?;
    for invoice in &invoices {
        let total: f64 = invoice.lines.iter().map(|line| line.1).sum();
        println!("{} of {}: {total:.2}", invoice.number, invoice.issued_on);

        let customer = Person::select(|p| p.name()).for_(&invoice.customer).await?;
        println!("  for {}", customer.map_or("somebody we do not know".to_owned(), |person| person.fields));
    }

    // Open invoices of customers who have paid another one.
    let trusted = Invoice::select(|i| i.number())
        .where_(|i| {
            let paid = Invoice::match_(|other| other.status().equals(billing::Paid));
            i.status().equals(billing::Sent) & paid.some(|other| other.customer().equals(i.customer()))
        })
        .await?;
    println!("open, but likely to be paid: {}", trusted.len());

    let groups = Invoice::select(|i| fields! { status: i.status(), number: expr::count() })
        .group_by(["status"])
        .order_by_desc(["number"])
        .await?;
    for group in groups {
        println!("{}: {}", Prefix::to_prefixed_if_possible(&group.status), group.number);
    }
    Ok(())
}

async fn write() -> Result<()> {
    let semmy = iri("https://example.org/people/semmy");
    Person::update(|p| p.email().set("semmy@example.org")).for_(&semmy).await?;

    // Both or neither.
    let created = LinkedStorage::transaction(|tx| async move {
        let line = |text: &str, amount: f64| {
            InvoiceLine::node(|l| (l.description().set(text), l.amount().set(amount)))
        };
        let today = Date::new(2026, 3, 2).expect("a day");
        let created = Invoice::create(|i| {
            (
                i.number().set("2026-003"),
                i.issued_on().set(today),
                i.customer().set(&semmy),
                i.status().set(billing::Sent),
                i.lines().set([line("A bicycle", 640.0), line("A bell", 12.5)]),
            )
        })
        .exec_on(&tx)
        .await?;
        Invoice::update(|i| i.status().set(billing::Paid))
            .where_(|i| i.number().equals("2026-002"))
            .exec_on(&tx)
            .await?;
        Ok::<_, ExecError>(created)
    })
    .await?;
    println!("created {}", created.id);
    Ok(())
}

/// The shapes hold for what this program writes: this does not leave it.
async fn refused() {
    let nobody = Person::create(|p| (p.name().set(""), p.email().set("no address"))).await;
    println!("{}", nobody.expect_err("not a person"));
}

#[tokio::main]
async fn main() -> Result<()> {
    if std::env::args().nth(1).as_deref() == Some("shapes") {
        println!("{}", shapes::as_json());
        return Ok(());
    }
    let demo = demo::start_unless(std::env::var("DATA_URL").is_ok());
    connect(|name| demo.get(name).cloned().or_else(|| std::env::var(name).ok()))?;
    sync().await?;
    read().await?;
    write().await?;
    refused().await;
    Ok(())
}
