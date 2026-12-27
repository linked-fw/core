//! The first program of README.md.

use linked_core::{ontology, prelude::*, ExecError, LinkedStorage, RemoteDataset};

ontology! {
    mod schema = "https://schema.org/" { Person, name, email }
}

#[derive(Shape)]
#[shape(target_class = schema::Person)]
struct Person {
    #[property(path = schema::name)]
    name: String,
    #[property(path = schema::email)]
    email: Option<String>,
}

#[tokio::main]
async fn main() -> Result<(), ExecError> {
    let server = RemoteDataset::new("http://localhost:4000").with_token("the token of the server");
    LinkedStorage::set_default_dataset(server);

    let moa = Person::create(|p| (p.name().set("Moa"), p.email().set("moa@example.org"))).await?;
    println!("{} is there", moa.id);

    let people = Person::select(|p| (p.name(), p.email())).where_(|p| p.name().contains("M")).await?;
    for person in &people {
        let (name, email) = &person.fields;
        println!("{name} <{}>", email.as_deref().unwrap_or("-"));
    }
    Ok(())
}
