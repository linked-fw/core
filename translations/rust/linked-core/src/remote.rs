//! The dataset of a data server.

use std::fmt;
use std::future::Future;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, OnceLock};
use std::time::{Duration, Instant};

use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, AUTHORIZATION, CONTENT_TYPE};
use reqwest::StatusCode;
use serde_json::{Map, Value};
use tokio::sync::OnceCell;

use crate::dataset::{
    Answer, BoxFuture, Dataset, DatasetError, Filled, GraphQueryCode, GraphQueryError, QueryFeature,
    QueryKind, Request,
};
use crate::warning::{printable, warn_loudly};

/// How much of an answer that is no JSON goes into a message.
const MAX_DETAIL: usize = 500;

type UserTokenHook =
    dyn Fn(UserTokenRequest) -> BoxFuture<'static, Result<Option<UserToken>, DatasetError>> + Send + Sync;

/// A data server: the backend of an app of `@_linked/server`, anywhere on the network.
///
/// ```
/// use linked_core::RemoteDataset;
///
/// let data = RemoteDataset::new("https://data.example.org").with_token("…");
/// ```
///
/// Copies are the same dataset. Nothing is sent twice: a write that got no answer may have been
/// carried out, and only a read tells. A redirect is an error, as the token is for this server
/// alone. Queries must be sent inside a Tokio runtime.
///
/// The server supports transactions when its answer to [`init`](Dataset::init) says so; a
/// [`Transaction`](crate::Transaction) asks it by itself. Reads of triples are not part of the
/// protocol and are refused before anything is sent.
///
/// It is behind the feature `remote`, which is on by default.
#[derive(Clone)]
pub struct RemoteDataset(Arc<Remote>);

#[derive(Clone)]
struct Remote {
    url: String,
    /// What is wrong with the url, when something is.
    problem: Option<&'static str>,
    token: Option<String>,
    forward_user_token: bool,
    user_token: Option<Arc<UserTokenHook>>,
    warned: Arc<AtomicBool>,
    connect_timeout: Duration,
    timeout: Duration,
    answer_limit: usize,
    client: OnceLock<Result<reqwest::Client, String>>,
    info: OnceCell<Map<String, Value>>,
}

/// The request that a [user token](RemoteDataset::with_user_token) is asked for. A proof is good for
/// one method and one url.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct UserTokenRequest {
    /// The HTTP method.
    pub method: &'static str,
    /// The whole url.
    pub url: String,
}

/// The token of the user that a query is for, and the DPoP proof that the sender may use it.
#[derive(Clone)]
pub struct UserToken {
    token: String,
    proof: String,
}

impl UserToken {
    /// A token with its proof for one request.
    pub fn new(token: impl Into<String>, proof: impl Into<String>) -> Self {
        UserToken { token: token.into(), proof: proof.into() }
    }
}

impl fmt::Debug for UserToken {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("UserToken(…)")
    }
}

impl fmt::Debug for RemoteDataset {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("RemoteDataset")
            .field("url", &self.0.url)
            .field("token", &self.0.token.as_ref().map(|_| "…"))
            .finish_non_exhaustive()
    }
}

impl RemoteDataset {
    /// The data server at a url. White space around it and slashes at its end do not count. An empty
    /// url is an error of every query, and not of this call: it is often a setting that is missing.
    pub fn new(url: impl AsRef<str>) -> Self {
        let mut url = url.as_ref().trim().trim_end_matches('/').trim().to_owned();
        let mut problem = None;
        if let Ok(mut parsed) = reqwest::Url::parse(&url) {
            if !parsed.username().is_empty() || parsed.password().is_some() {
                problem =
                    Some("its url holds a user name or a password, and a data server takes a token instead");
                let _ = parsed.set_username("").and_then(|()| parsed.set_password(None));
                url = parsed.to_string();
            }
        }
        if let Some(end) = url.find(['?', '#']) {
            // What follows could be a secret too.
            url.truncate(end);
            problem = problem
                .or(Some("its url goes on after a `?` or a `#`, which leaves no place for the method"));
        }
        RemoteDataset(Arc::new(Remote {
            url,
            problem,
            token: None,
            forward_user_token: true,
            user_token: None,
            warned: Arc::default(),
            connect_timeout: Duration::from_secs(10),
            timeout: Duration::from_secs(60),
            answer_limit: 100 << 20,
            client: OnceLock::new(),
            info: OnceCell::new(),
        }))
    }

    /// The name of this store in a [config file](crate::parse_datasets_config).
    pub const STORE: &'static str = "@_linked/server/shapes/quadstores/RemoteDataset";

    /// The dataset of a `config` in such a file: `url`, `token`, and `forwardUserToken`, which can be
    /// `false` to leave out what [`with_user_token`](Self::with_user_token) adds.
    ///
    /// ```
    /// # use linked_core::{RemoteDataset, StoreLoader};
    /// // With a user token as well, which only code can give:
    /// let loader = StoreLoader::new().with_store(RemoteDataset::STORE, |config| {
    ///     Ok(RemoteDataset::from_config(config)?.with_user_token(|_| async { Ok(None) }))
    /// });
    /// ```
    pub fn from_config(config: &Value) -> Result<Self, DatasetError> {
        let text = |key: &str| match config.get(key) {
            None | Some(Value::Null) => Ok(""),
            Some(Value::String(text)) => Ok(text.as_str()),
            Some(_) => Err(format!("\"{key}\" must be a text")),
        };
        let forward = match config.get("forwardUserToken") {
            None | Some(Value::Null) => true,
            Some(value) => {
                match value.as_str().or(value.as_bool().map(|on| if on { "true" } else { "false" })) {
                    Some("true") => true,
                    Some("false") => false,
                    _ => return Err("\"forwardUserToken\" must be true or false".into()),
                }
            }
        };
        let dataset = RemoteDataset::new(text("url")?).with_token(text("token")?);
        Ok(dataset.with(|remote| remote.forward_user_token = forward))
    }

    /// The token this program shows to the server. An empty one is none. No message and no debug
    /// output holds it.
    pub fn with_token(self, token: impl AsRef<str>) -> Self {
        let token = Some(token.as_ref().trim().to_owned()).filter(|token| !token.is_empty());
        self.with(|remote| remote.token = token)
    }

    /// How long a query may take, from the connection to the last byte of the answer: a minute,
    /// unless you say otherwise. A write that took longer may still be carried out.
    pub fn with_timeout(self, timeout: Duration) -> Self {
        self.with(|remote| remote.timeout = timeout)
    }

    /// How long connecting may take: ten seconds, unless you say otherwise.
    pub fn with_connect_timeout(self, timeout: Duration) -> Self {
        self.with(|remote| remote.connect_timeout = timeout)
    }

    /// How many bytes an answer may have: 100 MiB, unless you say otherwise. A longer one is an error.
    pub fn with_answer_limit(self, bytes: usize) -> Self {
        self.with(|remote| remote.answer_limit = bytes)
    }

    /// Lets the server act for the user that a query is for.
    ///
    /// The function is asked before every request, in the future of the query that the request is
    /// for: what a `task_local!` holds there is that of the caller, also in a transaction that several
    /// tasks use. The rollback after a dropped future is for no user. The function gives the token of the user with a proof for
    /// that request, or nothing when the program acts for itself. When it fails, the query goes
    /// without them, and the log warns once. The time it takes counts for the
    /// [timeout](Self::with_timeout), and nothing is sent when that is over.
    ///
    /// ```
    /// # use linked_core::{RemoteDataset, UserToken};
    /// # async fn proof(_: &str, _: &str) -> Result<String, std::io::Error> { Ok(String::new()) }
    /// tokio::task_local! { static USER: Option<String>; }
    ///
    /// let data = RemoteDataset::new("https://data.example.org").with_user_token(|request| async move {
    ///     let Some(token) = USER.try_with(Clone::clone).ok().flatten() else { return Ok(None) };
    ///     let proof = proof(request.method, &request.url).await?;
    ///     Ok(Some(UserToken::new(token, proof)))
    /// });
    /// ```
    pub fn with_user_token<F, Fut>(self, hook: F) -> Self
    where
        F: Fn(UserTokenRequest) -> Fut + Send + Sync + 'static,
        Fut: Future<Output = Result<Option<UserToken>, DatasetError>> + Send + 'static,
    {
        self.with(|remote| remote.user_token = Some(Arc::new(move |request| Box::pin(hook(request)))))
    }

    /// The same settings with one changed, as a dataset of its own.
    fn with(self, change: impl FnOnce(&mut Remote)) -> Self {
        let mut remote = Arc::unwrap_or_clone(self.0);
        remote.client = OnceLock::new();
        remote.info = OnceCell::new();
        change(&mut remote);
        RemoteDataset(Arc::new(remote))
    }

    /// The url of the server.
    pub fn url(&self) -> &str {
        &self.0.url
    }

    /// What the server said of itself, once [`init`](Dataset::init) has asked it.
    pub fn info(&self) -> Option<&Map<String, Value>> {
        self.0.info.get()
    }
}

impl Dataset for RemoteDataset {
    fn name(&self) -> String {
        format!("RemoteDataset {}", self.0.url).trim_end().to_owned()
    }

    fn supports(&self) -> &[QueryFeature] {
        // The server refuses what its own store cannot do. Only a transaction must be known of
        // before: a server without them would run the queries at once.
        const ALWAYS: &[QueryFeature] =
            &[QueryFeature::Ask, QueryFeature::GroupBy, QueryFeature::Min, QueryFeature::Max];
        const WITH_TRANSACTIONS: &[QueryFeature] = &[
            QueryFeature::Ask,
            QueryFeature::GroupBy,
            QueryFeature::Min,
            QueryFeature::Max,
            QueryFeature::Transactions,
        ];
        let listed = self.info().and_then(|info| info.get("supports")).and_then(Value::as_array);
        match listed.is_some_and(|listed| listed.iter().any(|feature| feature == "transactions")) {
            true => WITH_TRANSACTIONS,
            false => ALWAYS,
        }
    }

    /// The server has contexts of its own, so it gets the nodes and not the names.
    fn prepare(&self, query: &Request) -> Result<Filled, DatasetError> {
        query.fill_contexts()
    }

    /// The request was sent, and what came back is no whole answer, or not one of the data server.
    fn may_have_happened(&self, error: &DatasetError) -> bool {
        error.downcast_ref::<RemoteDatasetError>().is_some_and(|error| error.unknown)
    }

    /// Asks the server for its `ping`. A success is remembered; after a failure the next call asks
    /// again.
    fn init(&self) -> BoxFuture<'_, Result<(), DatasetError>> {
        Box::pin(async move {
            let ping = || async {
                match self.0.call("ping", "").await {
                    Ok(Value::Object(info)) => Ok(info),
                    Ok(_) => Ok(Map::new()),
                    Err(error) => Err(error),
                }
            };
            self.0.info.get_or_try_init(ping).await?;
            Ok(())
        })
    }

    fn read_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        let what = match query.kind() {
            QueryKind::Triples => "a triples",
            QueryKind::TriplesTerms => "a terms",
            _ => return self.send("readQuery", query),
        };
        let refused =
            format!("RemoteDataset does not answer {what} read: the data server's readQuery has none.");
        Box::pin(async move { Err(refused.into()) })
    }

    fn create_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        self.send("createQuery", query)
    }

    fn update_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        self.send("updateQuery", query)
    }

    fn delete_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        self.send("deleteQuery", query)
    }

    fn graph_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
        Box::pin(async move {
            self.0.call("graphQuery", query.json()).await.map_err(|error| refusal(error, query))
        })
    }

    fn begin_transaction(&self) -> BoxFuture<'_, Result<String, DatasetError>> {
        Box::pin(async move {
            match self.0.call("beginTransaction", "").await? {
                Value::String(id) if !id.is_empty() => Ok(id),
                _ => {
                    let what = "answered beginTransaction without a transaction id";
                    Err(self.0.error(Kind::Other, 200, None, what).into())
                }
            }
        })
    }

    fn commit<'a>(&'a self, transaction: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        self.end("commit", transaction)
    }

    fn rollback<'a>(&'a self, transaction: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        self.end("rollback", transaction)
    }
}

impl RemoteDataset {
    fn send<'a>(&'a self, method: &'static str, query: &'a Request) -> Answer<'a> {
        Box::pin(async move {
            let filled = match self.prepare(query)? {
                Filled::Same => None,
                Filled::With(filled) => Some(filled),
                Filled::Answer(answer) => return Ok(answer),
            };
            let query = filled.as_deref().unwrap_or(query);
            Ok(self.0.call(method, query.json()).await?)
        })
    }

    fn end<'a>(
        &'a self,
        method: &'static str,
        transaction: &'a str,
    ) -> BoxFuture<'a, Result<(), DatasetError>> {
        Box::pin(async move {
            let answer = self.0.call(method, &Value::from(transaction).to_string()).await?;
            if method == "commit" && answer != Value::Null {
                let what = "answered commit with something else than null";
                let error = self.0.error(Kind::Other, 200, None, what);
                return Err(error.with_unknown_outcome().into());
            }
            Ok(())
        })
    }
}

/// A failed graph query, with its code when the server refused it.
fn refusal(error: RemoteDatasetError, query: &Request) -> DatasetError {
    let message = error.to_string();
    let refused = match (&error.code, error.status) {
        (Some(code), _) => GraphQueryCode::ALL
            .into_iter()
            .find(|known| known.as_str() == code)
            .map(|code| GraphQueryError::new(code, query, message)),
        // A server that does not know the method.
        (None, 404 | 501) => Some(GraphQueryError::unsupported(query, &message)),
        (None, _) => None,
    };
    match refused {
        Some(refused) => refused.caused_by(error).into(),
        None => error.into(),
    }
}

impl Remote {
    fn error(&self, kind: Kind, status: u16, code: Option<String>, what: &str) -> RemoteDatasetError {
        let message = format!("RemoteDataset: the data server at {} {what}", self.url);
        self.error_with(kind, status, code, message)
    }

    fn error_with(
        &self,
        kind: Kind,
        status: u16,
        code: Option<String>,
        message: String,
    ) -> RemoteDatasetError {
        let url = self.url.clone();
        RemoteDatasetError { kind, url, status, code, detail: None, message, unknown: false }
    }

    fn unreachable(&self, method: &str, cause: &str) -> RemoteDatasetError {
        let message =
            format!("RemoteDataset: cannot reach the data server at {} ({method}): {cause}", self.url);
        self.error_with(Kind::Unreachable, 0, None, message)
    }

    fn client(&self) -> Result<&reqwest::Client, String> {
        let client = self.client.get_or_init(|| {
            let builder = reqwest::Client::builder();
            // What the environment says of a proxy is not about this machine itself.
            let builder = if is_loopback(&self.url) { builder.no_proxy() } else { builder };
            builder
                .redirect(reqwest::redirect::Policy::none())
                .retry(reqwest::retry::never())
                .connect_timeout(self.connect_timeout)
                .timeout(self.timeout)
                .build()
                .map_err(cause)
        });
        client.as_ref().map_err(Clone::clone)
    }

    async fn headers(&self, method: &str, url: &str) -> Result<HeaderMap, String> {
        let mut headers = HeaderMap::new();
        headers.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));
        headers.insert(ACCEPT, HeaderValue::from_static("application/json"));
        if let Some(token) = &self.token {
            let value = secret(&format!("Bearer {token}"));
            headers.insert(AUTHORIZATION, value.ok_or("the token holds what no header can hold")?);
        }
        if let Some(hook) = self.user_token.as_ref().filter(|_| self.forward_user_token) {
            let warn = |problem: &str| {
                if !self.warned.swap(true, Ordering::Relaxed) {
                    warn_loudly(format_args!(
                        "RemoteDataset: the user token function {problem}; queries go without the token of the user."
                    ));
                }
            };
            let (hook, request) = (hook.clone(), UserTokenRequest { method: "POST", url: url.to_owned() });
            let asked = crate::caller::ask(async move { hook(request).await }).await;
            // Without the user it would be a request of the program itself, with all its rights. A
            // rollback only takes back.
            let gone = || match method {
                "rollback" => Ok(Ok(None)),
                _ => Err("the future that sent it was dropped, and with it the user it was for"),
            };
            match asked.map_or_else(gone, Ok)? {
                Ok(None) => {}
                Ok(Some(user)) => match (secret(&user.token), secret(&user.proof)) {
                    (Some(token), Some(proof)) => {
                        headers.insert("x-linked-user-token", token);
                        headers.insert("dpop", proof);
                    }
                    _ => warn("gave no token with a proof"),
                },
                Err(_) => warn("failed"),
            }
        }
        Ok(headers)
    }

    /// Sends one request, and gives the JSON of its answer. `argument` is the JSON of the one argument,
    /// or empty.
    async fn call(&self, method: &str, argument: &str) -> Result<Value, RemoteDatasetError> {
        if self.url.is_empty() {
            let message = format!(
                "RemoteDataset: no data server url is set (the configured url is empty); cannot {method}"
            );
            return Err(self.error_with(Kind::Unreachable, 0, None, message));
        }
        let unreachable = |cause: String| self.unreachable(method, &cause);
        if let Some(problem) = self.problem {
            return Err(unreachable(problem.to_owned()));
        }
        if tokio::runtime::Handle::try_current().is_err() {
            return Err(unreachable(
                "a RemoteDataset needs the runtime of Tokio, as in #[tokio::main]".to_owned(),
            ));
        }
        let started = Instant::now();
        let url = format!("{}/call/@_linked/server/{method}", self.url);
        let headers = tokio::time::timeout(self.timeout, self.headers(method, &url)).await;
        let headers = headers.unwrap_or_else(|_| Err("the user token function took too long".to_owned()));
        let headers = headers.map_err(unreachable)?;
        let secrets: Vec<String> = ["x-linked-user-token", "dpop"]
            .iter()
            .filter_map(|name| headers.get(*name)?.to_str().ok().map(str::to_owned))
            .chain(self.token.clone())
            .collect();
        let left = self.timeout.saturating_sub(started.elapsed());
        let request = self.client().map_err(unreachable)?.post(&url).headers(headers).timeout(left);
        let request = request.body(format!("{{\"args\":[{argument}]}}"));
        // Opening a transaction or taking one back stores nothing.
        let unanswered = |error: RemoteDatasetError| match method {
            "createQuery" | "updateQuery" | "deleteQuery" | "graphQuery" | "commit" => {
                error.with_unknown_outcome()
            }
            _ => error,
        };
        let mut answer = request.send().await.map_err(|error| match error.is_connect() {
            true => unreachable(cause(error)),
            false => unanswered(unreachable(cause(error))),
        })?;
        let status = answer.status();
        let mut body = Vec::new();
        while let Some(more) = answer.chunk().await.map_err(|error| {
            let what = "RemoteDataset: the answer of the data server at";
            let message = format!("{what} {} broke off ({method}): {}", self.url, cause(error));
            unanswered(self.error_with(Kind::Unreachable, 0, None, message))
        })? {
            if body.len() + more.len() > self.answer_limit {
                let what =
                    format!("answered {method} with more than the {} bytes allowed", self.answer_limit);
                return Err(unanswered(self.error(Kind::Other, status.as_u16(), None, &what)));
            }
            body.extend_from_slice(&more);
        }
        self.read(method, status, &body, &secrets).map_err(|error| {
            // A gateway that waited in vain, or a page that is not from the data server.
            let is_from_server =
                serde_json::from_slice::<Value>(&body).is_ok_and(|json| json["error"].is_string());
            let status = status.as_u16();
            // Without graph queries a server answers 501, by itself or by the program around it.
            let has_no_method = method == "graphQuery" && status == 501 && error.code.is_none();
            let is_lost = matches!(status, 200..=299 | 408 | 502 | 504 | 524)
                || (status >= 500 && !is_from_server && !has_no_method);
            if is_lost {
                unanswered(error)
            } else {
                error
            }
        })
    }

    fn read(
        &self,
        method: &str,
        status: StatusCode,
        body: &[u8],
        secrets: &[String],
    ) -> Result<Value, RemoteDatasetError> {
        let is_ping = method == "ping";
        let json = serde_json::from_slice::<Value>(body);
        let unreadable = json.as_ref().err().map(|error| unreadable(error, body)).unwrap_or_default();
        let json = json.ok();
        if status.is_success() {
            return match json {
                Some(value) => Ok(value),
                // Only `null` says that there is no such node.
                None if body.is_empty() && !is_ping => {
                    let what = format!("answered {method} with an empty body");
                    Err(self.error(Kind::Other, status.as_u16(), None, &what))
                }
                None => {
                    let kind = if is_ping { Kind::Unreachable } else { Kind::Other };
                    let what = format!("answered {method} with a body that {unreadable}");
                    Err(self.error(kind, status.as_u16(), None, &what))
                }
            };
        }
        let text = |key: &str| {
            json.as_ref().and_then(|json| json.get(key)).and_then(Value::as_str).map(str::to_owned)
        };
        let shown = |text: &str| shown(text, secrets);
        let code = text("code").map(|code| shown(&code));
        let detail = text("error").map(|detail| shown(&detail));
        let words = match &json {
            Some(Value::String(text)) => Some(shown(text)),
            Some(_) => detail.clone(),
            None => Some(shown(String::from_utf8_lossy(body).trim())),
        };
        let words = words
            .filter(|words| !words.is_empty())
            .unwrap_or_else(|| status.canonical_reason().unwrap_or("unknown").to_owned());
        let kind = match status.as_u16() {
            401 | 403 => Kind::Unauthorized,
            404 | 501..=504 if is_ping => Kind::Unreachable,
            _ if is_ping && json.is_none() => Kind::Unreachable,
            _ => Kind::Other,
        };
        let named = code.as_ref().map(|code| format!(" ({code})")).unwrap_or_default();
        let what = format!("answered {method} with {}{named}: {words}", status.as_u16());
        Err(RemoteDatasetError { detail, ..self.error(kind, status.as_u16(), code, &what) })
    }
}

fn is_loopback(url: &str) -> bool {
    let url = reqwest::Url::parse(url).ok();
    let host = url.as_ref().and_then(reqwest::Url::host_str).unwrap_or_default();
    let address = host.trim_matches(['[', ']']).parse::<std::net::IpAddr>();
    host == "localhost" || address.is_ok_and(|address| address.is_loopback())
}

/// What a server said, for a message. It may repeat the secrets it was sent, which are taken out
/// before the text is cut. One of a few letters stays: it would take parts of words with it.
fn shown(text: &str, secrets: &[String]) -> String {
    let mut text = text.to_owned();
    for secret in secrets.iter().filter(|secret| secret.len() >= 8) {
        text = text.replace(secret.as_str(), "…");
    }
    printable(&text).chars().take(MAX_DETAIL).collect()
}

/// What is wrong with a body. JSON that no program of ours can hold is still JSON.
fn unreadable(error: &serde_json::Error, body: &[u8]) -> String {
    let said = error.to_string();
    let place = format!("at line {} column {}", error.line(), error.column());
    if std::str::from_utf8(body).is_err() {
        "is not UTF-8".to_owned()
    } else if said.contains("recursion limit") {
        format!("nests too deep, {place}")
    } else if said.contains("surrogate") || said.contains("hex escape") {
        format!("holds half a character (a lone surrogate), {place}")
    } else if said.contains("out of range") {
        format!("holds a number that is too large, {place}")
    } else {
        "is not JSON".to_owned()
    }
}

/// A header value that no debug output shows. What would arrive as something else is refused: letters
/// outside ASCII, and white space around it.
fn secret(text: &str) -> Option<HeaderValue> {
    let as_it_is = !text.is_empty() && text.trim() == text && text.chars().all(|c| matches!(c, ' '..='~'));
    let mut value = HeaderValue::from_str(text).ok().filter(|_| as_it_is)?;
    value.set_sensitive(true);
    Some(value)
}

/// What is behind an error of the client. Its own text only says that sending failed.
fn cause(error: reqwest::Error) -> String {
    if error.is_timeout() {
        return "it took too long".to_owned();
    }
    let error = error.without_url();
    let mut cause: &dyn std::error::Error = &error;
    while let Some(next) = cause.source() {
        cause = next;
    }
    cause.to_string()
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Kind {
    Unreachable,
    Unauthorized,
    Other,
}

/// A [`RemoteDataset`] did not get what it asked its server for.
///
/// It is the cause of an [`ExecError`](crate::ExecError):
///
/// ```
/// # use linked_core::{ExecError, RemoteDatasetError};
/// fn try_later(error: &ExecError) -> bool {
///     let remote = error.dataset_error::<RemoteDatasetError>();
///     remote.is_some_and(|remote| remote.is_unreachable() && !remote.outcome_unknown())
/// }
/// ```
#[derive(Clone, Debug)]
pub struct RemoteDatasetError {
    kind: Kind,
    url: String,
    status: u16,
    code: Option<String>,
    detail: Option<String>,
    message: String,
    /// See [`outcome_unknown`](Self::outcome_unknown).
    unknown: bool,
}

impl RemoteDatasetError {
    /// Nothing answered, or nothing that is a data server. Whether a write was sent all the same says
    /// [`outcome_unknown`](Self::outcome_unknown).
    pub fn is_unreachable(&self) -> bool {
        self.kind == Kind::Unreachable
    }

    /// A write was sent, and nothing tells whether it was carried out: the connection was lost, or
    /// what came back is of a gateway, or no answer that can be read. To send it again could store it
    /// twice, so read what is there first. The message says so too.
    ///
    /// It is never so of a read, or of a write that did not reach the server or that the server refused.
    pub fn outcome_unknown(&self) -> bool {
        self.unknown
    }

    fn with_unknown_outcome(mut self) -> Self {
        self.unknown = true;
        self.message += "; the server may have carried it out";
        self
    }

    /// The server did not accept the token.
    pub fn is_unauthorized(&self) -> bool {
        self.kind == Kind::Unauthorized
    }

    /// The url of the server.
    pub fn url(&self) -> &str {
        &self.url
    }

    /// The HTTP status; 0 when no answer came.
    pub fn status(&self) -> u16 {
        self.status
    }

    /// What the server calls the reason, as `transaction-unknown`.
    pub fn code(&self) -> Option<&str> {
        self.code.as_deref()
    }

    /// What the server itself said is wrong, without its url and the status. Nothing when the answer
    /// was not one of the server.
    pub fn detail(&self) -> Option<&str> {
        self.detail.as_deref()
    }
}

impl fmt::Display for RemoteDatasetError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for RemoteDatasetError {}
