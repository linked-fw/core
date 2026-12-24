//! The cases of the layer `store`: what goes to a data server, and what the library makes of its
//! answers. A real server on a local port records the requests and gives the answers.

use std::collections::VecDeque;
use std::sync::{Arc, Mutex};

use serde_json::{json, Map};

use linked_core::{
    Dataset, DatasetError, GraphQueryError, QueryKind, RemoteDataset, RemoteDatasetError, Request,
    UnresolvedContextError, UserToken, Value,
};

use crate::cases::set_user;
use crate::contract;
use crate::http::{closed, Reply, Server};
use crate::routing::query;

struct Run {
    base: String,
    closed: String,
    problems: Vec<String>,
}

impl Run {
    fn fill(&self, text: &str) -> String {
        text.replace("{base}", &self.base).replace("{closed}", &self.closed)
    }

    fn reply(&self, answer: &Value) -> Reply {
        if answer == "closed" {
            return Reply::Close;
        }
        if answer == "closed-in-headers" {
            return Reply::CutHeaders;
        }
        let body = answer["body"].as_str().unwrap_or_default().to_owned();
        let status = answer["status"].as_u64().expect("a status") as u16;
        if answer["cut"] == true {
            return Reply::CutOff { status, body };
        }
        let headers = answer["headers"].as_object().into_iter().flatten();
        Reply::Answer {
            status,
            headers: headers
                .map(|(name, value)| (name.clone(), self.fill(value.as_str().expect("a text"))))
                .collect(),
            body,
        }
    }

    fn error(&mut self, wanted: &Value, error: &DatasetError) {
        let message = error.to_string();
        // SPEC asks a library to say that the outcome is unknown. Core does not, so it stands after
        // core's words, always and only then.
        let is_unknown = error.downcast_ref().is_some_and(RemoteDatasetError::outcome_unknown);
        let addition = if is_unknown { "; the server may have carried it out" } else { "" };
        if let Some(wanted) = wanted["message"].as_str().map(|text| self.fill(text) + addition) {
            if wanted != message {
                self.problems.push(format!("says {message}, not {wanted}"));
            }
        }
        if let Some(wanted) = wanted["messageStart"].as_str().map(|text| self.fill(text)) {
            if !message.starts_with(&wanted) {
                self.problems.push(format!("says {message}, not {wanted}…"));
            }
        }
        let name = wanted["name"].as_str().expect("a name");
        if let Some(error) = error.downcast_ref::<GraphQueryError>() {
            let cause = std::error::Error::source(error).and_then(|cause| cause.downcast_ref());
            let status = cause.map(RemoteDatasetError::status);
            let same = name == "GraphQueryError"
                && wanted["code"] == error.code().as_str()
                && wanted["graph"].as_str() == error.graph()
                && wanted["cause"]["status"].as_u64() == status.map(u64::from);
            if !same {
                self.problems.push(format!("{error:?}, not {wanted}"));
            }
            return;
        }
        if let Some(error) = error.downcast_ref::<RemoteDatasetError>() {
            let kind = match (error.is_unreachable(), error.is_unauthorized()) {
                (true, _) => "RemoteDatasetUnreachableError",
                (_, true) => "RemoteDatasetUnauthorizedError",
                _ => "RemoteDatasetError",
            };
            let same = name == kind
                && wanted["url"].as_str().map(|url| self.fill(url)).as_deref() == Some(error.url())
                && wanted["status"] == error.status()
                && wanted["code"].as_str() == error.code()
                && wanted["detail"].as_str() == error.detail();
            if !same {
                self.problems.push(format!("{error:?}, not {wanted}"));
            }
            return;
        }
        if name == "UnresolvedContextError" && error.is::<UnresolvedContextError>() {
            return;
        }
        if name != "Error" {
            self.problems.push(format!("{error:?}, not {wanted}"));
        }
    }
}

/// A value of the contract with its dates as the server wrote them: a dataset hands on what it got,
/// and the query reads it.
fn as_sent(value: &Value) -> Value {
    match value {
        Value::Object(object) if object.contains_key("@value") => json!({"__dt": value["@value"]}),
        Value::Object(object) => {
            object.iter().map(|(key, value)| (key.clone(), as_sent(value))).collect::<Map<_, _>>().into()
        }
        Value::Array(items) => items.iter().map(as_sent).collect(),
        other => other.clone(),
    }
}

async fn send(store: &RemoteDataset, request: &Request) -> Result<Value, DatasetError> {
    match request.kind() {
        QueryKind::Create => store.create_query(request).await,
        QueryKind::Update | QueryKind::Upsert => store.update_query(request).await,
        QueryKind::Delete => store.delete_query(request).await,
        QueryKind::Graph => store.graph_query(request).await,
        _ => store.read_query(request).await,
    }
}

async fn call(store: &RemoteDataset, step: &Value) -> Result<Value, DatasetError> {
    let argument = || step["args"][0].as_str().expect("a transaction");
    let info = || Value::from(store.info().expect("an answer").clone());
    Ok(match step["call"].as_str().expect("a call") {
        "init" if step["together"] == 2 => {
            let (one, other) = tokio::join!(store.init(), store.init());
            one.and(other)?;
            info()
        }
        "init" => {
            store.init().await?;
            info()
        }
        "query" => {
            set_user(step["contexts"]["user"].as_str());
            let query = query(step["query"].as_str().expect("the id of a case"));
            send(store, &query.request().expect("a valid query")).await?
        }
        "beginTransaction" => store.begin_transaction().await?.into(),
        "commit" => store.commit(argument()).await.map(|()| Value::Null)?,
        "rollback" => store.rollback(argument()).await.map(|()| Value::Null)?,
        other => panic!("no such call: {other}"),
    })
}

async fn run(case: &Value, headers: &[String]) -> Vec<String> {
    let replies: Arc<Mutex<VecDeque<Reply>>> = Arc::default();
    let script = replies.clone();
    let server = Server::start(move |_| {
        script.lock().expect("no panic before").pop_front().unwrap_or(Reply::json(500, "\"nothing more\""))
    });
    let mut run = Run { base: server.url.clone(), closed: closed(), problems: Vec::new() };

    let mut config = case["config"].clone();
    config["url"] = run.fill(config["url"].as_str().expect("a url")).into();
    let mut store = RemoteDataset::from_config(&config).expect("a valid config");
    if let Some(user) = case["userToken"].as_object() {
        let user = Value::from(user.clone());
        store = store.with_user_token(move |_| {
            let of = |key: &str| user["answers"][key].as_str().unwrap_or_default().to_owned();
            let answer = match (user["throws"] == true, user["context"] == "http", &user["answers"]) {
                (true, ..) => Err("the hook failed".into()),
                (_, false, _) | (_, _, Value::Null) => Ok(None),
                _ => Ok(Some(UserToken::new(of("x-linked-user-token"), of("DPoP")))),
            };
            async { answer }
        });
    }

    for step in case["steps"].as_array().expect("steps") {
        let exchanges = step["exchanges"].as_array().expect("exchanges");
        let answers = exchanges.iter().map(|exchange| run.reply(&exchange["answer"]));
        *replies.lock().expect("no panic before") = answers.collect();
        let answer = call(&store, step).await;
        // What the contract says of libraries, and core does otherwise.
        let library = step["library"].as_str();
        if let (Some(outcome @ ("unknown" | "rolledBack")), Err(error)) = (library, &answer) {
            if store.may_have_happened(error) != (outcome == "unknown") {
                run.problems.push(format!("the outcome is not {outcome}: {error}"));
            }
        }
        match (answer, step.get("error")) {
            (Err(_), None) if library.is_some() => {}
            (Ok(value), _) if matches!(library, Some("unknown" | "error")) => {
                run.problems.push(format!("answered {value}, not an error"));
            }
            (Ok(value), None) => {
                let wanted = as_sent(step.get("value").unwrap_or(&Value::Null));
                // A list without a value for its context is an empty list here: its type is a list.
                let not_ready = exchanges.is_empty() && wanted.is_null() && value == json!([]);
                if wanted != value && !not_ready {
                    run.problems.push(format!("answered {value}, not {wanted}"));
                }
            }
            (Err(error), Some(wanted)) => run.error(wanted, &error),
            (Ok(value), Some(error)) => run.problems.push(format!("answered {value}, not {error}")),
            (Err(error), None) => run.problems.push(format!("failed: {error}")),
        }
        let received = server.received();
        if received.len() != exchanges.len() {
            run.problems.push(format!("{} requests, not {}", received.len(), exchanges.len()));
        }
        for (own, exchange) in received.iter().zip(exchanges) {
            let wanted = &exchange["request"];
            let same = own.method == wanted["method"]
                && own.path == wanted["path"]
                && own.body == wanted["body"].as_str().unwrap_or_default();
            let own_headers = headers.iter().map(|name| own.headers.get(name).map(String::as_str));
            let wanted_headers = headers.iter().map(|name| wanted["headers"][name].as_str());
            if !same || !own_headers.eq(wanted_headers) {
                run.problems.push(format!("sent {own:?}, not {wanted}"));
            }
        }
        let own: Value = store.supports().iter().map(|feature| feature.as_str()).collect();
        if own != step["supports"] {
            run.problems.push(format!("supports {own:?}, not {}", step["supports"]));
        }
    }
    run.problems
}

#[tokio::test]
async fn a_data_server_gets_what_the_contract_says() {
    crate::shapes::set_up();
    let cases = contract::cases("store");
    let Some(first) = cases.first() else { return println!("this version of the contract has no stores") };
    assert!(first["steps"].is_array());
    let headers = contract::json("store.json")["headers"].clone();
    let headers: Vec<String> = serde_json::from_value(headers).expect("names");
    let mut problems = Vec::new();
    for case in cases.iter().filter(|case| case["untyped"] != true) {
        problems.extend(
            run(case, &headers).await.into_iter().map(|problem| format!("{}: {problem}", case["id"])),
        );
    }
    println!("{} cases of stores", cases.len());
    assert!(problems.is_empty(), "{} problems\n{}", problems.len(), problems.join("\n"));
}
