//! `RemoteDataset` against a real server on a local port: what the contract has no cases for.
#![cfg(feature = "remote")]

use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::Duration;

use http::{closed, Reply, Server};
use linked_core::{expr::count, fields, prelude::*, Dataset, ExecError, RemoteDataset, RemoteDatasetError};
use linked_core::{Storage, TransactionError, TransactionState, UserToken};
use serde_json::{json, Value};

#[path = "support/http.rs"]
mod http;

const TOKEN: &str = "s3cret-token";

#[derive(Shape)]
struct Person {
    #[property(path = "https://example.org/name", min_length = 1)]
    name: String,
    #[property(path = "https://example.org/friend")]
    friends: Vec<Person>,
}

#[derive(Shape)]
struct Invoice {
    #[property(path = "https://example.org/total")]
    total: f64,
}

#[derive(Shape)]
#[shape(extends = Invoice)]
struct CreditNote {}

/// A server of one app, that knows a few answers.
fn backend(name: &'static str) -> Server {
    Server::start(move |request| {
        let body: Value = serde_json::from_str(&request.body).expect("JSON");
        let id = format!("https://example.org/{name}");
        match request.path.rsplit('/').next().expect("a method") {
            "ping" => Reply::json(200, json!({"ok": true, "supports": ["transactions"]})),
            "readQuery" if body["args"][0]["op"] == "count" => Reply::json(200, 1),
            "readQuery" => Reply::json(200, json!([{"id": id, "name": name, "total": 2.5}])),
            "createQuery" | "updateQuery" => Reply::json(200, json!({"id": id})),
            "deleteQuery" => Reply::json(200, json!({"deleted": [{"id": id}], "count": 1})),
            "beginTransaction" => Reply::json(200, json!(format!("tx-{name}"))),
            _ => Reply::json(200, "null"),
        }
    })
}

fn methods(server: &Server) -> Vec<String> {
    let method = |request: http::Received| request.path.rsplit('/').next().expect("a method").to_owned();
    server.received().into_iter().map(method).collect()
}

fn remote(error: &ExecError) -> &RemoteDatasetError {
    error.dataset_error().unwrap_or_else(|| panic!("no error of the server: {error:?}"))
}

async fn failure(server: &Server) -> ExecError {
    let store = RemoteDataset::new(&server.url).with_token(TOKEN).with_timeout(Duration::from_millis(300));
    let error = Person::select(|p| p.name()).exec_on(&store).await.expect_err("an error");
    for text in [error.to_string(), format!("{error:?}"), format!("{error:#?}"), format!("{store:?}")] {
        assert!(!text.contains(TOKEN), "{text}");
    }
    error
}

#[tokio::test]
async fn two_backends_get_the_queries_of_their_own_shapes() {
    let (data, billing) = (backend("data"), backend("billing"));
    let storage = Storage::default();
    storage.set_default_dataset(RemoteDataset::new(&data.url).with_token(TOKEN));
    storage.set_dataset_for_shapes::<Invoice>(RemoteDataset::new(&billing.url).with_token("other"));

    let people = Person::select(|p| p.name()).exec_on(&storage).await.expect("rows");
    assert_eq!((people[0].id.as_str(), people[0].fields.as_str()), ("https://example.org/data", "data"));
    let invoices = Invoice::select(|i| fields! { total: i.total() }).exec_on(&storage).await.expect("rows");
    assert_eq!(invoices[0].total, 2.5);
    assert_eq!(CreditNote::count().exec_on(&storage).await.expect("a count"), 1);
    Person::create(|p| p.name().set("Moa")).exec_on(&storage).await.expect("a node");

    let received = data.received();
    assert_eq!(received.len(), 2);
    for request in &received {
        assert_eq!(request.method, "POST");
        assert_eq!(request.headers["authorization"], format!("Bearer {TOKEN}"));
        assert!(request.body.contains("/Person\""), "{}", request.body);
    }
    let received = billing.received();
    assert_eq!(received.len(), 2);
    assert!(received.iter().all(|request| request.headers["authorization"] == "Bearer other"));
    assert!(received.iter().all(|request| !request.body.contains("/Person\"")));
}

#[tokio::test]
async fn a_transaction_over_the_wire() {
    let server = backend("data");
    let storage = Storage::default();
    let store = Arc::new(RemoteDataset::new(&server.url));
    storage.set_default_dataset(store.clone());
    assert!(store.info().is_none());

    let tx = storage.begin();
    let create = Person::create(|p| p.name().set("Moa")).exec_on(&tx).await.expect("a node");
    assert_eq!(create.id.as_str(), "https://example.org/data");
    Person::delete("https://example.org/kim").exec_on(&tx).await.expect("deleted");
    tx.commit().await.expect("committed");
    assert_eq!(tx.state(), TransactionState::Committed);
    assert_eq!(store.info().expect("asked")["ok"], true);

    let received = server.received();
    let bodies: Vec<&str> = received.iter().map(|request| request.body.as_str()).collect();
    assert_eq!(
        (bodies[0], bodies[1], bodies[4]),
        (r#"{"args":[]}"#, r#"{"args":[]}"#, r#"{"args":["tx-data"]}"#)
    );
    assert!(bodies[2].ends_with(r#","txId":"tx-data"}]}"#) && bodies[3].ends_with(r#","txId":"tx-data"}]}"#));

    let failed = storage
        .transaction(|tx| async move {
            Person::delete("https://example.org/kim").exec_on(&tx).await?;
            Err::<(), ExecError>(ExecError::Dataset("changed my mind".into()))
        })
        .await;
    assert_eq!(failed.expect_err("the error of the function").to_string(), "changed my mind");
    assert_eq!(methods(&server), ["beginTransaction", "deleteQuery", "rollback"]);
}

#[tokio::test]
async fn what_goes_wrong_is_said_once_and_without_the_token() {
    let error = failure(&Server::start(|_| Reply::Silence)).await;
    assert!(remote(&error).is_unreachable() && error.to_string().ends_with("(readQuery): it took too long"));

    let cut = Server::start(|_| Reply::CutOff { status: 200, body: "[".to_owned() });
    assert!(remote(&failure(&cut).await).is_unreachable());
    let closes = Server::start(|_| Reply::Close);
    assert!(remote(&failure(&closes).await).is_unreachable());
    assert_eq!((cut.received().len(), closes.received().len()), (1, 1), "nothing is sent twice");

    // A server that repeats what it was sent.
    let repeats = Server::start(|request| Reply::json(401, &request.headers["authorization"]));
    let error = failure(&repeats).await;
    assert!(remote(&error).is_unauthorized() && error.to_string().ends_with("with 401: Bearer …"));

    let elsewhere = backend("elsewhere");
    let location = ("location".to_owned(), elsewhere.url.clone());
    let redirects = Server::start(move |_| Reply::Answer {
        status: 307,
        headers: vec![location.clone()],
        body: String::new(),
    });
    assert_eq!(remote(&failure(&redirects).await).status(), 307);
    assert!(elsewhere.received().is_empty(), "the token stays with its server");

    let page = Server::start(|_| Reply::json(502, "x".repeat(100_000)));
    assert!(failure(&page).await.to_string().len() < 1000);
    let deep = Server::start(|_| Reply::json(200, format!("{}{}", "[".repeat(200_000), "]".repeat(200_000))));
    assert!(failure(&deep).await.to_string().contains("a body that nests too deep"));
    for (body, problem) in [
        (r#"[{"id": "\ud800"}]"#, "holds half a character"),
        ("[1e400]", "holds a number that is too large"),
        ("<html>", "is not JSON"),
    ] {
        let text = failure(&Server::start(move |_| Reply::json(200, body))).await.to_string();
        assert!(text.contains(&format!("a body that {problem}")), "{text}");
    }
    let nothing = Server::start(|_| Reply::json(200, "null"));
    assert!(matches!(failure(&nothing).await, ExecError::Answer(_)));

    let store = RemoteDataset::new(closed()).with_token("a\nb");
    let error = store.init().await.expect_err("an error").to_string();
    assert!(error.ends_with("the token holds what no header can hold"), "{error}");
}

#[tokio::test]
async fn a_password_in_the_url_is_refused_and_not_shown() {
    let store = RemoteDataset::new("https://moa:hunter2@data.example.org/api/");
    let error = store.init().await.expect_err("refused");
    let shown = format!("{store:?} {error} {error:?} {} {}", store.url(), store.name());
    assert!(shown.contains("takes a token instead") && !shown.contains("hunter2"), "{shown}");
}

#[tokio::test]
async fn a_query_that_is_not_valid_is_not_sent() {
    let server = backend("data");
    let store = RemoteDataset::new(&server.url);
    let refused = Person::create(|p| p.name().set("")).exec_on(&store).await.expect_err("refused");
    assert!(matches!(refused, ExecError::Query(_)), "{refused:?}");
    let refused = linked_core::Triples::for_node("urn:a").exec_on(&store).await.expect_err("refused");
    assert!(matches!(refused, ExecError::Unsupported(_)), "{refused:?}");
    assert!(server.received().is_empty());
}

#[tokio::test]
async fn the_user_token_is_asked_for_every_request() {
    tokio::task_local! { static USER: &'static str; }
    let server = backend("data");
    let asked = Arc::new(AtomicUsize::new(0));
    let count = asked.clone();
    let store = RemoteDataset::new(&server.url).with_user_token(move |request| {
        let number = count.fetch_add(1, Ordering::Relaxed);
        let user = USER.try_with(|user| *user).ok();
        assert!(request.method == "POST" && request.url.ends_with("/call/@_linked/server/readQuery"));
        async move { Ok(user.map(|user| UserToken::new(user, format!("proof-{number}")))) }
    });
    let query = || Person::count().exec_on(&store);
    USER.scope("moa", async { query().await.and(query().await) }).await.expect("a count");
    query().await.expect("a count");
    let headers: Vec<_> = server
        .received()
        .into_iter()
        .map(|mut request| (request.headers.remove("x-linked-user-token"), request.headers.remove("dpop")))
        .collect();
    let of = |proof: &str| (Some("moa".to_owned()), Some(proof.to_owned()));
    assert_eq!(headers, [of("proof-0"), of("proof-1"), (None, None)]);
}

#[tokio::test]
async fn what_the_server_repeats_of_the_user_is_not_shown() {
    let repeats = Server::start(|request| {
        Reply::json(403, format!("{} {}", request.headers["x-linked-user-token"], request.headers["dpop"]))
    });
    let hook = |_| async { Ok(Some(UserToken::new("user-secret", "proof-secret"))) };
    let store = RemoteDataset::new(&repeats.url).with_user_token(hook);
    let error = Person::count().exec_on(&store).await.expect_err("refused");
    assert!(
        error.to_string().ends_with("with 403: … …") && !format!("{error:?}").contains("secret"),
        "{error:?}"
    );
}

/// Grouping depends on the store behind the server, so the server is the one that says no.
#[tokio::test]
async fn a_grouped_query_is_sent_and_a_refusal_shown() {
    let server = Server::start(|_| {
        let message = "this store cannot group";
        Reply::json(501, json!({"error": message, "code": "unsupported-query-feature"}))
    });
    let store = RemoteDataset::new(&server.url);
    let query = Person::select(|p| fields! { name: p.name(), people: count() }).group_by(["name"]);
    let error = query.exec_on(&store).await.expect_err("refused");
    assert_eq!(server.received().len(), 1);
    let refused = remote(&error);
    assert_eq!((refused.status(), refused.code()), (501, Some("unsupported-query-feature")));
    assert!(
        error
            .to_string()
            .ends_with("answered readQuery with 501 (unsupported-query-feature): this store cannot group"),
        "{error}"
    );
}

/// The server has no `keepIncoming`, which replacing a stored shape needs.
#[tokio::test]
async fn a_shape_sync_over_the_wire_says_what_the_server_refused() {
    let server = Server::start(|request| {
        let refused = request.body.contains("keepIncoming");
        match refused {
            true => Reply::json(400, json!({"error": "keepIncoming is not accepted over the wire"})),
            false => Reply::json(200, json!([])),
        }
    });
    let store = RemoteDataset::new(&server.url);
    let registry = linked_core::Registry::new().with::<Person>();
    let tasks = registry.sync_shape(Person::shape().id()).tasks_on(&store).await.expect("tasks");
    let error = tasks[0].run_on(&store).await.expect_err("refused");
    let error = error.to_string();
    assert!(error.contains("answered deleteQuery with 400: keepIncoming is not accepted"), "{error}");
}

/// A connection that was used before and closes before an answer: an HTTP client may take that for a
/// request that never arrived and send it again. A write would be carried out twice.
#[tokio::test]
async fn a_write_on_a_used_connection_is_sent_once() {
    use std::io::{Read, Write};
    let listener = std::net::TcpListener::bind("127.0.0.1:0").expect("a free port");
    let url = format!("http://{}", listener.local_addr().expect("an address"));
    let creates = Arc::new(AtomicUsize::new(0));
    let count = creates.clone();
    std::thread::spawn(move || {
        for stream in listener.incoming() {
            let (mut stream, count) = (stream.expect("a connection"), count.clone());
            std::thread::spawn(move || {
                let mut buffer = [0; 8192];
                loop {
                    // Each request here is short enough for one or two reads.
                    let mut text = String::new();
                    while !text.ends_with("]}") {
                        match stream.read(&mut buffer) {
                            Ok(0) | Err(_) => return,
                            Ok(length) => text += &String::from_utf8_lossy(&buffer[..length]),
                        }
                    }
                    if text.contains("createQuery") {
                        count.fetch_add(1, Ordering::SeqCst);
                        return;
                    }
                    let answer = "HTTP/1.1 200 OK\r\ncontent-length: 1\r\n\r\n3";
                    stream.write_all(answer.as_bytes()).expect("the client waits");
                }
            });
        }
    });
    let store = RemoteDataset::new(url);
    for round in 1..=5 {
        assert_eq!(Person::count().exec_on(&store).await.expect("a count"), 3);
        let error = Person::create(|p| p.name().set("Moa")).exec_on(&store).await.expect_err("no answer");
        assert!(remote(&error).is_unreachable(), "{error}");
        assert_eq!(creates.load(Ordering::SeqCst), round);
    }
}

/// A server that breaks off before its answer to `method`, and lists `supports`.
fn breaks_off(method: &'static str, supports: &'static str) -> Server {
    fails_with(Reply::Close, method, supports)
}

fn fails_with(reply: Reply, method: &'static str, supports: &'static str) -> Server {
    Server::start(move |request| match request.path.rsplit('/').next().unwrap_or_default() {
        last if last == method => reply.clone(),
        "ping" => Reply::json(
            200,
            json!({"ok": true, "supports": serde_json::from_str::<Value>(supports).unwrap()}),
        ),
        "beginTransaction" => Reply::json(200, json!("tx-1")),
        "createQuery" => Reply::json(200, json!({"id": "urn:a"})),
        _ => Reply::json(200, json!({"deleted": [{"id": "urn:a"}], "count": 1})),
    })
}

#[tokio::test]
async fn a_commit_without_an_answer_has_an_unknown_outcome() {
    let server = breaks_off("commit", r#"["transactions"]"#);
    let storage = Storage::default();
    storage.set_default_dataset(RemoteDataset::new(&server.url));
    let tx = storage.begin();
    Person::delete("urn:a").exec_on(&tx).await.expect("deleted");
    let error = tx.commit().await.expect_err("no answer");
    assert!(error.to_string().contains("may have committed the transaction or not"), "{error}");
    assert!(matches!(error, ExecError::Transaction(TransactionError::Unknown { .. })));
    assert_eq!(tx.state(), TransactionState::Unknown);
    let after = tx.rollback().await.expect_err("over").to_string();
    assert!(after.contains("its outcome is not known"), "{after}");
}

/// The warning about such a store comes one time; what happens is the same every time.
#[tokio::test]
async fn a_store_without_transactions_behaves_the_same_each_time() {
    let server = breaks_off("deleteQuery", "[]");
    let storage = Storage::default();
    storage.set_default_dataset(RemoteDataset::new(&server.url));
    for _ in 0..2 {
        let tx = storage.begin();
        Person::create(|p| p.name().set("Moa")).exec_on(&tx).await.expect("created");
        Person::delete("urn:a").exec_on(&tx).await.expect_err("no answer");
        assert_eq!(tx.state(), TransactionState::Unknown);
        let hidden = storage
            .transaction(|tx| async move {
                let _ = Person::delete("urn:a").exec_on(&tx).await;
                Ok::<(), ExecError>(())
            })
            .await;
        assert!(hidden.expect_err("not hidden").to_string().contains("its outcome is not known"));
        let calls = methods(&server);
        assert!(!calls.iter().any(|call| call == "beginTransaction" || call == "rollback"), "{calls:?}");
        assert_eq!(calls.iter().filter(|call| *call == "deleteQuery").count(), 2);
    }
}

/// Whether a commit counted is known when the data server said no, and when nothing reached it.
#[tokio::test]
async fn only_the_data_server_itself_can_say_that_a_commit_failed() {
    let refused = json!({"error": "the disk is full"});
    for (reply, wanted) in [
        (Reply::CutHeaders, TransactionState::Unknown),
        (Reply::json(502, ""), TransactionState::Unknown),
        (Reply::json(504, &refused), TransactionState::Unknown),
        (Reply::json(500, "<h1>Oops</h1>"), TransactionState::Unknown),
        (Reply::json(200, "<h1>Welcome</h1>"), TransactionState::Unknown),
        (Reply::json(500, &refused), TransactionState::RolledBack),
        (Reply::json(409, &refused), TransactionState::RolledBack),
    ] {
        let server = fails_with(reply.clone(), "commit", r#"["transactions"]"#);
        let storage = Storage::default();
        storage.set_default_dataset(RemoteDataset::new(&server.url));
        let tx = storage.begin();
        Person::delete("urn:a").exec_on(&tx).await.expect("deleted");
        tx.commit().await.expect_err("not committed");
        assert_eq!(tx.state(), wanted, "{reply:?}");
    }
}

#[tokio::test]
async fn a_write_without_an_answer_may_have_been_carried_out() {
    let create = Person::create(|p| p.name().set("Moa"));
    for reply in [Reply::Close, Reply::CutHeaders, Reply::Silence] {
        let server = fails_with(reply, "createQuery", "[]");
        let store = RemoteDataset::new(&server.url).with_timeout(Duration::from_millis(300));
        let error = create.exec_on(&store).await.expect_err("no answer");
        assert!(remote(&error).is_unreachable(), "{error}");
        assert!(error.to_string().ends_with("; the server may have carried it out"), "{error}");
        let error = failure(&fails_with(Reply::CutHeaders, "readQuery", "[]")).await;
        assert!(remote(&error).is_unreachable() && !error.to_string().contains("carried"), "{error}");
    }
    let error = create.exec_on(&RemoteDataset::new(closed())).await.expect_err("nobody there");
    assert!(remote(&error).is_unreachable() && !error.to_string().contains("carried"), "{error}");

    // What was written to a store without transactions is never said to be undone.
    let server = fails_with(Reply::json(400, json!({"error": "no"})), "deleteQuery", "[]");
    let storage = Storage::default();
    storage.set_default_dataset(RemoteDataset::new(&server.url));
    let tx = storage.begin();
    create.exec_on(&tx).await.expect("created");
    Person::delete("urn:a").exec_on(&tx).await.expect_err("refused");
    let error = tx.commit().await.expect_err("over").to_string();
    assert!(error.contains("What it wrote to RemoteDataset") && error.contains("stays"), "{error}");
}

#[tokio::test]
async fn an_answer_has_a_limit_and_its_words_stay_on_one_line() {
    let long = Server::start(|_| Reply::json(200, format!("[{}]", " ".repeat(5000))));
    let store = RemoteDataset::new(&long.url);
    assert!(Person::query().exec_on(&store).await.expect("no rows").is_empty());
    let error = Person::query().exec_on(&store.with_answer_limit(4000)).await.expect_err("too long");
    assert!(error.to_string().ends_with("with more than the 4000 bytes allowed"), "{error}");

    let bell = Server::start(|_| Reply::json(400, json!({"error": "a\u{1b}[2Jb\nc", "code": "d\re"})));
    let error = failure(&bell).await.to_string();
    assert!(error.ends_with("with 400 (d e): a [2Jb c"), "{error:?}");
}

#[tokio::test]
async fn a_url_that_goes_on_is_refused_and_a_short_token_does_not_garble() {
    for end in ["?key=hidden", "#hidden", "/app?hidden"] {
        let store = RemoteDataset::new(format!("https://data.example.org{end}"));
        let error = store.init().await.expect_err("an error").to_string();
        assert!(error.contains("goes on after") && !error.contains("hidden"), "{error}");
    }
    let server = Server::start(|_| Reply::json(400, json!({"error": "a name is missing"})));
    let store = RemoteDataset::new(&server.url).with_token("a");
    let error = Person::query().exec_on(&store).await.expect_err("an error").to_string();
    assert!(error.ends_with("a name is missing"), "{error}");
}

#[tokio::test]
async fn the_user_token_has_no_more_time_than_the_query() {
    let server = backend("data");
    let store = RemoteDataset::new(&server.url).with_timeout(Duration::from_millis(50));
    let store = store.with_user_token(|_| std::future::pending());
    let error = Person::query().exec_on(&store).await.expect_err("an error").to_string();
    assert!(error.ends_with("the user token function took too long"), "{error}");
    assert!(server.received().is_empty());
}

/// A node that was read or made is a node wherever one can be named.
#[tokio::test]
async fn a_row_names_its_node() {
    let server = backend("data");
    let store = RemoteDataset::new(&server.url);
    let made = Person::create(|p| p.name().set("Moa")).exec_on(&store).await.expect("a node");
    let rows = Person::select(|p| p.name()).exec_on(&store).await.expect("rows");
    let id = made.id.clone();
    let same = |of_row: Result<String, linked_core::Error>, of_id: Result<String, linked_core::Error>| {
        let of_id = of_id.expect("a query");
        assert!(of_id.contains("https://example.org/data"));
        assert_eq!(of_row.expect("a query"), of_id);
    };
    same(Person::query().for_(&made).to_json(), Person::query().for_(&id).to_json());
    same(Person::query().for_all(&rows).to_json(), Person::query().for_all([&id]).to_json());
    same(Person::exists(&made).to_json(), Person::exists(&id).to_json());
    same(Person::delete(&made).to_json(), Person::delete(&id).to_json());
    same(Person::delete(&rows).to_json(), Person::delete([&id]).to_json());
    same(
        Person::update(|p| p.friends().set([&made])).for_("urn:a").to_json(),
        Person::update(|p| p.friends().set([&id])).for_("urn:a").to_json(),
    );
    same(
        Person::update(|p| (p.friends().add([&made]), p.friends().remove(&made))).for_(&made).to_json(),
        Person::update(|p| (p.friends().add([&id]), p.friends().remove(&id))).for_(&id).to_json(),
    );
    same(
        Person::query().where_(|p| p.friends().some(|f| f.equals(&made))).to_json(),
        Person::query().where_(|p| p.friends().some(|f| f.equals(&id))).to_json(),
    );
}
