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
            "deleteQuery" => {
                Reply::json(200, json!({"deleted": [{"id": body["args"][0]["ids"][0]}], "count": 1}))
            }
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
    // Everything was taken back where that was possible, so this does nothing.
    tx.rollback().await.expect("nothing left to do");
    let after = Person::delete("urn:a").exec_on(&tx).await.expect_err("over").to_string();
    assert!(after.contains("its outcome is not known"), "{after}");
    assert_eq!(tx.state(), TransactionState::Unknown);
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
        // The first write was kept, whatever became of the second.
        assert_eq!(tx.state(), TransactionState::Failed);
        let hidden = storage
            .transaction(|tx| async move {
                let _ = Person::delete("urn:a").exec_on(&tx).await;
                Ok::<(), ExecError>(())
            })
            .await;
        let hidden = hidden.expect_err("not hidden");
        assert!(hidden.outcome_unknown() && hidden.to_string().contains("may have kept"), "{hidden}");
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
        (Reply::json(408, &refused), TransactionState::Unknown),
        (Reply::json(524, &refused), TransactionState::Unknown),
        (Reply::json(200, ""), TransactionState::Unknown),
        (Reply::json(204, ""), TransactionState::Unknown),
        (Reply::json(500, "<h1>Oops</h1>"), TransactionState::Unknown),
        (Reply::json(200, "<h1>Welcome</h1>"), TransactionState::Unknown),
        (Reply::json(200, "{}"), TransactionState::Unknown),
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

/// The write may have got through all the same, whatever stood between: only an answer of the server
/// itself says that it did not.
#[tokio::test]
async fn an_answer_that_is_not_of_the_server_leaves_the_outcome_unknown() {
    let create = Person::create(|p| p.name().set("Moa"));
    let page = "<html>Gateway</html>";
    let json = json!({"error": "no"});
    for (reply, unknown) in [
        (Reply::json(504, page), true),
        (Reply::json(504, json.clone()), true),
        (Reply::json(500, page), true),
        (Reply::json(200, ""), true),
        (Reply::json(200, page), true),
        (Reply::json(500, json.clone()), false),
        (Reply::json(400, json.clone()), false),
        (Reply::json(403, page), false),
    ] {
        let shown = format!("{reply:?}");
        let server = fails_with(reply.clone(), "createQuery", "[]");
        let error = create.exec_on(&RemoteDataset::new(&server.url)).await.expect_err("no node");
        assert_eq!(remote(&error).outcome_unknown(), unknown, "{shown}");
        assert_eq!(error.outcome_unknown(), unknown, "{shown}");
        assert_eq!(error.to_string().ends_with("; the server may have carried it out"), unknown, "{error}");
        let read = failure(&fails_with(reply, "readQuery", "[]")).await;
        assert!(!read.outcome_unknown() && !read.to_string().contains("carried"), "{read}");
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
        assert!(remote(&error).outcome_unknown() && error.outcome_unknown());
        let error = failure(&fails_with(Reply::CutHeaders, "readQuery", "[]")).await;
        assert!(remote(&error).is_unreachable() && !error.to_string().contains("carried"), "{error}");
    }
    let error = create.exec_on(&RemoteDataset::new(closed())).await.expect_err("nobody there");
    assert!(remote(&error).is_unreachable() && !error.to_string().contains("carried"), "{error}");
    assert!(!error.outcome_unknown());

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

#[tokio::test]
async fn an_empty_answer_is_not_a_node_that_is_missing() {
    let empty = Server::start(|_| Reply::json(200, ""));
    let store = RemoteDataset::new(&empty.url);
    let error = Person::query().for_("urn:a").exec_on(&store).await.expect_err("no answer").to_string();
    assert!(error.ends_with("answered readQuery with an empty body"), "{error}");
    let null = Server::start(|_| Reply::json(200, "null"));
    let none = Person::query().for_("urn:a").exec_on(&RemoteDataset::new(&null.url)).await.expect("read");
    assert!(none.is_none());
}

/// Wherever a server repeats a secret, also where the text is cut.
#[tokio::test]
async fn no_part_of_a_secret_is_shown() {
    let secret = "s3cret-0123456789-0123456789";
    for before in [0, 480, 495] {
        let body = json!({"error": format!("{}{secret}", "x".repeat(before)), "code": secret});
        let server = Server::start(move |_| Reply::json(400, &body));
        let plain = RemoteDataset::new(&server.url);
        let user =
            plain.clone().with_user_token(move |_| async move { Ok(Some(UserToken::new(secret, "p"))) });
        for store in [plain.with_token(secret), user] {
            let error = Person::query().exec_on(&store).await.expect_err("refused");
            let debug = format!("{error} {error:?} {:?}", remote(&error).detail());
            assert!(!debug.contains("s3cret"), "{debug}");
        }
    }
}

/// The server knows no context of this program, so it gets the node.
#[tokio::test]
async fn contexts_are_sent_as_their_nodes() {
    let server = backend("data");
    let store = RemoteDataset::new(&server.url);
    let user = Person::context("user").with_value("urn:moa");
    let nobody = Person::context("user");
    let id = "urn:moa";
    let friend = linked_core::iri(id);
    let sent = || server.received().pop().map(|request| request.body).unwrap_or_default();
    let args =
        |json: Result<String, linked_core::Error>| format!("{{\"args\":[{}]}}", json.expect("a query"));

    let by_user = Person::query().where_(|p| p.friends().some(|f| f.equals(&user)));
    assert!(by_user.to_json().expect("a query").contains(r#"{"@ctx":"user"}"#));
    let _ = by_user.exec_on(&store).await;
    let by_id = Person::query().where_(|p| p.friends().some(|f| f.equals(&friend)));
    assert_eq!(sent(), args(by_id.to_json()));
    let _ = Person::delete(&user).exec_on(&store).await;
    assert_eq!(sent(), args(Person::delete(id).to_json()));
    let _ = Person::update(|p| p.friends().add([&user])).for_(&user).exec_on(&store).await;
    assert_eq!(sent(), args(Person::update(|p| p.friends().add([&friend])).for_(id).to_json()));

    // Without a value nothing is sent, in a transaction neither, which stays open.
    let of_nobody = || Person::query().where_(|p| p.friends().some(|f| f.equals(&nobody)));
    assert!(of_nobody().exec_on(&store).await.expect("nothing").is_empty());
    assert!(of_nobody().one().exec_on(&store).await.expect("nothing").is_none());
    assert_eq!(Person::query().for_(&nobody).count().exec_on(&store).await.expect("a count"), 0);
    let unset = |error: ExecError| {
        let error = error.to_string();
        assert!(error.contains("Query context \"user\" is not set"), "{error}");
    };
    unset(of_nobody().count().exec_on(&store).await.expect_err("no value"));
    unset(of_nobody().exists().exec_on(&store).await.expect_err("no value"));
    unset(Person::delete(&nobody).exec_on(&store).await.expect_err("no value"));
    let one_of_them = || Person::query().for_all((&nobody, &friend));
    assert!(one_of_them().exec_on(&store).await.expect("nothing").is_empty());
    unset(one_of_them().count().exec_on(&store).await.expect_err("no value"));
    let removal = Person::update(|p| p.friends().remove(&nobody)).for_(id);
    unset(removal.exec_on(&store).await.expect_err("no value"));
    let storage = Storage::default();
    storage.set_default_dataset(store.clone());
    let tx = storage.begin();
    unset(Person::update(|p| p.name().set("Moa")).for_(&nobody).exec_on(&tx).await.expect_err("no value"));
    assert_eq!(tx.state(), TransactionState::Open);

    let by_name = Person::query().where_(|p| p.name().equals(user.name()));
    let error = by_name.exec_on(&store).await.expect_err("not known there").to_string();
    assert!(
        error.contains("\"name\" of the query context \"user\"") && error.contains("Read the value first"),
        "{error}"
    );
    assert!(server.received().is_empty());
}

#[test]
fn without_a_runtime_a_query_is_an_error() {
    let store = RemoteDataset::new("http://127.0.0.1:1");
    let mut query = Person::query().exec_on(&store);
    let mut context = std::task::Context::from_waker(std::task::Waker::noop());
    let std::task::Poll::Ready(Err(error)) = query.as_mut().poll(&mut context) else { panic!("no error") };
    assert!(error.to_string().contains("needs the runtime of Tokio"), "{error}");
}

#[tokio::test]
async fn a_name_with_a_loaded_prefix_is_the_node_it_stands_for() {
    linked_core::Prefix::add("lib", "https://example.org/lib/");
    let by_name = Person::create(|p| p.name().set("Moa")).with_id("lib:moa").to_json().expect("a query");
    let by_iri = Person::create(|p| p.name().set("Moa")).with_id("https://example.org/lib/moa").to_json();
    assert_eq!(by_name, by_iri.expect("a query"));
    let error = Person::create(|p| p.name().set("Moa")).with_id("lbi:moa").to_json().expect_err("unknown");
    assert!(error.to_string().contains("Unknown prefix \"lbi\""), "{error}");
}

tokio::task_local! { static WHO: &'static str; }

/// A server that takes its time, and a dataset that is asked for the user of the task.
fn for_users() -> (Server, RemoteDataset) {
    let answers = backend("data");
    let server = Server::start(move |request| {
        std::thread::sleep(Duration::from_millis(30));
        answers.reply(request)
    });
    let store = RemoteDataset::new(&server.url).with_user_token(|_| async {
        tokio::time::sleep(Duration::from_millis(5)).await;
        Ok(WHO.try_with(|who| UserToken::new(*who, "proof")).ok())
    });
    (server, store)
}

/// Whose requests came in: each has the name of its user in the query.
fn users(server: &Server) -> Vec<(String, Option<String>, String)> {
    let of = |request: http::Received| {
        let method = request.path.rsplit('/').next().expect("a method").to_owned();
        (method, request.headers.get("x-linked-user-token").cloned(), request.body)
    };
    server.received().into_iter().map(of).collect()
}

#[tokio::test]
async fn the_token_is_that_of_the_caller_of_each_query() {
    let (server, store) = for_users();
    let storage = Storage::default();
    storage.set_default_dataset(store.clone());
    let write = |who: &'static str| Person::create(move |p| p.name().set(who));
    let read = |who: &'static str| Person::select(|p| p.name()).where_(move |p| p.name().equals(who));

    // To the dataset, to the storage, and in a transaction of each.
    let run = |who: &'static str| {
        let (store, storage) = (&store, &storage);
        WHO.scope(who, async move {
            read(who).exec_on(store).await?;
            write(who).exec_on(storage).await?;
            storage
                .transaction(|tx| async move {
                    read(who).exec_on(&tx).await?;
                    write(who).exec_on(&tx).await.map(drop)
                })
                .await
        })
    };
    let (moa, jinx) = tokio::join!(run("moa"), run("jinx"));
    moa.and(jinx).expect("done");
    // In one transaction of both, whose first query opens it for the other.
    let tx = storage.begin();
    let one = |who: &'static str| WHO.scope(who, write(who).exec_on(&tx));
    let (moa, jinx) = tokio::join!(one("moa"), one("jinx"));
    moa.and(jinx).expect("done");
    // The commit of one goes on with the query of the other.
    let own = one("moa");
    let commit = WHO.scope("jinx", async {
        tokio::time::sleep(Duration::from_millis(10)).await;
        tx.commit().await
    });
    let (own, commit) = tokio::join!(own, commit);
    own.expect("a node");
    commit.expect("committed");

    let sent = users(&server);
    let mut queries = 0;
    for (method, who, body) in &sent {
        let who = who.as_deref().unwrap_or_else(|| panic!("{method} for nobody"));
        if method.ends_with("Query") {
            queries += 1;
            assert!(body.contains(&format!("\"{who}\"")), "{method} of {who}: {body}");
        }
    }
    assert_eq!(queries, 11, "{sent:?}");
    let last = sent.last().expect("requests");
    assert_eq!((last.0.as_str(), last.1.as_deref()), ("commit", Some("jinx")));
}

/// Another future that goes on with a query has no right to say for whom it is.
#[tokio::test]
async fn a_query_whose_caller_is_gone_is_not_sent_for_another() {
    let (server, store) = for_users();
    let storage = Storage::default();
    storage.set_default_dataset(store);
    let tx = storage.begin();
    let own = WHO.scope("moa", async {
        let query = Person::create(|p| p.name().set("moa"));
        let _ = tokio::time::timeout(Duration::from_millis(60), query.exec_on(&tx)).await;
    });
    let commit = WHO.scope("jinx", async {
        tokio::time::sleep(Duration::from_millis(10)).await;
        tx.commit().await
    });
    let ((), commit) = tokio::join!(own, commit);
    commit.expect_err("a query was dropped");
    for (method, who, _) in users(&server) {
        assert!(who.as_deref() == Some("moa") || method == "rollback", "{method} of {who:?}");
        assert_ne!(method, "createQuery");
    }
    assert_eq!(tx.state(), TransactionState::RolledBack);
}

#[tokio::test]
async fn a_token_that_would_arrive_as_another_is_not_sent() {
    let server = backend("data");
    for token in ["söt", " moa", "moa\n", "a\tb", ""] {
        let store = RemoteDataset::new(&server.url)
            .with_user_token(move |_| async move { Ok(Some(UserToken::new(token, "proof"))) });
        Person::count().exec_on(&store).await.expect("a count");
        assert!(!server.received()[0].headers.contains_key("x-linked-user-token"), "{token:?}");
    }
    let store = RemoteDataset::new(&server.url).with_token("tök");
    Person::count().exec_on(&store).await.expect_err("no header");
    assert!(server.received().is_empty());
}
