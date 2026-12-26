//! Futures that are dropped before they are done, in and around transactions.

mod support;

use std::future::Future;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll, Waker};
use std::time::Duration;

use linked_core::{prelude::*, DatasetError, ExecError, QueryFeature, Storage, TransactionError};
use linked_core::{Answer, BoxFuture, Dataset, Request, TransactionState, UnresolvedContextError, Value};
use serde_json::json;

#[derive(Shape)]
struct Note {
    #[property(path = "https://example.org/text")]
    text: Option<String>,
}

/// A store that takes its time for one method, and fails one.
#[derive(Clone, Default)]
struct Slow {
    slow: &'static str,
    fails: &'static str,
    direct: bool,
    calls: Arc<Mutex<Vec<String>>>,
}

impl Slow {
    fn call(&self, method: &'static str) -> BoxFuture<'_, Result<Value, DatasetError>> {
        Box::pin(async move {
            self.calls.lock().unwrap().push(method.to_owned());
            if self.slow == method {
                tokio::time::sleep(Duration::from_millis(100)).await;
                self.calls.lock().unwrap().push(format!("{method} done"));
            }
            match method {
                method if method == self.fails => Err(format!("no {method}").into()),
                "begin" => Ok(json!("t-1")),
                _ => Ok(json!({"id": "https://example.org/a"})),
            }
        })
    }

    fn calls(&self) -> Vec<String> {
        self.calls.lock().unwrap().clone()
    }
}

impl Dataset for Slow {
    fn supports(&self) -> &[QueryFeature] {
        if self.direct {
            &[]
        } else {
            QueryFeature::ALL
        }
    }
    fn read_query<'a>(&'a self, _: &'a Request) -> Answer<'a> {
        self.call("read")
    }
    fn create_query<'a>(&'a self, _: &'a Request) -> Answer<'a> {
        self.call("create")
    }
    fn update_query<'a>(&'a self, _: &'a Request) -> Answer<'a> {
        self.call("update")
    }
    fn delete_query<'a>(&'a self, _: &'a Request) -> Answer<'a> {
        self.call("delete")
    }
    fn begin_transaction(&self) -> BoxFuture<'_, Result<String, DatasetError>> {
        Box::pin(async { Ok(self.call("begin").await?.as_str().unwrap_or_default().to_owned()) })
    }
    fn commit<'a>(&'a self, _: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        Box::pin(async { self.call("commit").await.map(drop) })
    }
    fn rollback<'a>(&'a self, _: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
        Box::pin(async { self.call("rollback").await.map(drop) })
    }
}

fn storage(store: &Slow) -> Storage {
    let storage = Storage::default();
    storage.set_default_dataset(store.clone());
    storage
}

fn create() -> impl Query<Answer: Send> {
    Note::create(|n| n.text().set("a"))
}

fn update() -> impl Query<Answer: Send> {
    Note::update(|n| n.text().set("b")).for_("https://example.org/a")
}

/// Waits a tenth of the time that the slow method takes, and drops the future.
async fn drop_early<F: Future>(future: F) {
    assert!(tokio::time::timeout(Duration::from_millis(10), future).await.is_err(), "it should be slow");
}

async fn within_a_second<F: Future>(future: F) -> F::Output {
    tokio::time::timeout(Duration::from_secs(1), future).await.expect("it should not hang")
}

fn poll_once<F: Future + Unpin>(future: &mut F) {
    let poll = std::pin::Pin::new(future).poll(&mut Context::from_waker(Waker::noop()));
    assert!(matches!(poll, Poll::Pending));
}

#[tokio::test]
async fn a_dropped_query_makes_the_transaction_fail() {
    for slow in ["update", "begin"] {
        let store = Slow { slow, ..Slow::default() };
        let tx = storage(&store).begin();
        if slow == "update" {
            create().exec_on(&tx).await.expect("created");
        }
        drop_early(update().exec_on(&tx)).await;
        assert_ne!(tx.state(), TransactionState::Open);
        let error = within_a_second(tx.commit()).await.expect_err("not committed").to_string();
        assert!(error.contains("a query was dropped before its answer"), "{error}");
        assert_eq!(tx.state(), TransactionState::RolledBack);
        let calls = store.calls();
        assert!(calls.contains(&"rollback".to_owned()) && !calls.contains(&"commit".to_owned()), "{calls:?}");
        assert_eq!(calls.iter().filter(|call| *call == "rollback").count(), 1);
    }
}

#[tokio::test]
async fn a_dropped_write_that_cannot_be_taken_back_is_unknown() {
    let store = Slow { slow: "update", direct: true, ..Slow::default() };
    let tx = storage(&store).begin();
    drop_early(update().exec_on(&tx)).await;
    assert_eq!(tx.state(), TransactionState::Unknown);
    tx.commit().await.expect_err("not known");
    // A read changes nothing.
    let store = Slow { slow: "read", direct: true, ..Slow::default() };
    let tx = storage(&store).begin();
    drop_early(Note::query().exec_on(&tx)).await;
    tx.commit().await.expect_err("dropped");
    assert_eq!(tx.state(), TransactionState::RolledBack);
}

#[tokio::test]
async fn a_dropped_commit_is_unknown() {
    let store = Slow { slow: "commit", ..Slow::default() };
    let tx = storage(&store).begin();
    create().exec_on(&tx).await.expect("created");
    drop_early(tx.commit()).await;
    assert_eq!(tx.state(), TransactionState::Unknown);
    let error = within_a_second(tx.commit()).await.expect_err("over").to_string();
    assert!(error.contains("outcome is not known"), "{error}");
    within_a_second(tx.rollback()).await.expect("nothing more to do");
    assert_eq!(tx.state(), TransactionState::Unknown);
}

/// It waits for a query, so nothing was committed.
#[tokio::test]
async fn a_commit_that_is_dropped_before_it_is_sent_takes_back() {
    let store = Slow { slow: "update", ..Slow::default() };
    let tx = storage(&store).begin();
    let mut query = update().exec_on(&tx);
    poll_once(&mut query);
    drop_early(tx.commit()).await;
    query.await.expect("the query itself is done");
    tx.commit().await.expect_err("dropped");
    assert_eq!(tx.state(), TransactionState::RolledBack);
    assert!(!store.calls().contains(&"commit".to_owned()));
}

#[tokio::test]
async fn a_rollback_that_was_dropped_is_sent_before_it_counts() {
    // The one after a failed query, and one that was asked for.
    for fails in ["update", ""] {
        let store = Slow { slow: "rollback", fails, ..Slow::default() };
        let tx = storage(&store).begin();
        create().exec_on(&tx).await.expect("created");
        match fails {
            "" => drop_early(tx.rollback()).await,
            _ => drop_early(update().exec_on(&tx)).await,
        }
        assert_eq!(tx.state(), TransactionState::Ending);
        within_a_second(tx.rollback()).await.expect("rolled back");
        assert_eq!(tx.state(), TransactionState::RolledBack);
        assert_eq!(store.calls().last().map(String::as_str), Some("rollback done"));
    }
}

/// Neither a commit nor another query waits for ever for a query that nobody polls.
#[tokio::test]
async fn a_query_that_is_not_polled_blocks_nobody() {
    for slow in ["begin", "update"] {
        let store = Slow { slow, ..Slow::default() };
        let tx = storage(&store).begin();
        let mut query = update().exec_on(&tx);
        poll_once(&mut query);
        within_a_second(create().exec_on(&tx)).await.expect("created");
        within_a_second(tx.commit()).await.expect("committed");
        query.await.expect("done by the commit");
        assert_eq!(store.calls().last().map(String::as_str), Some("commit"));
    }
}

#[tokio::test]
async fn a_function_that_is_dropped_or_panics_is_taken_back() {
    let sent_rollback = |store: Slow| async move {
        for _ in 0..100 {
            if store.calls().contains(&"rollback".to_owned()) {
                return !store.calls().contains(&"commit".to_owned());
            }
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        false
    };
    let store = Slow { slow: "update", ..Slow::default() };
    let kept = Arc::new(Mutex::new(None));
    let keeps = kept.clone();
    let there = storage(&store);
    drop_early(there.transaction(|tx| async move {
        *keeps.lock().unwrap() = Some(tx.clone());
        create().exec_on(&tx).await?;
        update().exec_on(&tx).await.map(drop)
    }))
    .await;
    assert!(sent_rollback(store).await);
    let tx = kept.lock().unwrap().take().expect("a transaction");
    assert!(tx.failed_with().expect("a reason").contains("dropped"));

    let store = Slow::default();
    let there = storage(&store);
    let task = tokio::spawn(async move {
        there
            .transaction(|tx| async move {
                create().exec_on(&tx).await?;
                assert!(tx.failed_with().is_some(), "a panic");
                Ok::<_, ExecError>(())
            })
            .await
    });
    task.await.expect_err("panicked");
    assert!(sent_rollback(store).await);

    // One that is opened by hand and forgotten, as `?` does.
    let store = Slow::default();
    let tx = storage(&store).begin();
    create().exec_on(&tx).await.expect("created");
    drop(tx);
    assert!(sent_rollback(store).await);
}

#[tokio::test]
async fn a_function_that_drops_a_query_and_gives_ok_is_an_error() {
    let store = Slow { slow: "update", ..Slow::default() };
    let there = storage(&store);
    let done = there.transaction(|tx| async move {
        create().exec_on(&tx).await?;
        drop_early(update().exec_on(&tx)).await;
        Ok::<_, ExecError>(())
    });
    let error = within_a_second(done).await.expect_err("not committed");
    assert!(
        matches!(&error, ExecError::Transaction(TransactionError::Ended(text)) if text.contains("nothing it wrote"))
    );
    assert!(!store.calls().contains(&"commit".to_owned()));
}

/// What went wrong ends it.
#[test]
fn an_answer_that_does_not_fit_ends_the_transaction() {
    let store = support::Fake::new(|method, _| {
        Ok(match method {
            "beginTransaction" => json!("t-1"),
            "createQuery" => json!("not a node"),
            _ => json!({"id": "https://example.org/a"}),
        })
    });
    let there = Storage::default();
    there.set_default_dataset(store);
    let misfit = there.begin();
    assert!(matches!(support::block_on(create().exec_on(&misfit)), Err(ExecError::Answer(_))));
    assert_eq!(misfit.state(), TransactionState::RolledBack);
}

/// What belongs together is not stored without one of its parts, also when the program goes on after
/// the refusal.
#[test]
fn a_query_that_is_not_valid_ends_the_transaction() {
    let calls = std::sync::Arc::new(Mutex::new(Vec::new()));
    let log = calls.clone();
    let store = support::Fake::new(move |method, _| {
        log.lock().unwrap().push(method.to_owned());
        Ok(match method {
            "beginTransaction" => json!("t-1"),
            "readQuery" => json!([]),
            _ => json!({"id": "https://example.org/a"}),
        })
    });
    let there = Storage::default();
    there.set_default_dataset(store);
    let sent = || std::mem::take(&mut *calls.lock().unwrap());

    let tx = there.begin();
    support::block_on(update().exec_on(&tx)).expect("updated");
    let refused = support::block_on(Note::delete("").exec_on(&tx));
    assert!(matches!(refused, Err(ExecError::Query(_))), "{refused:?}");
    assert_eq!(tx.state(), TransactionState::RolledBack);
    let error = support::block_on(tx.commit()).expect_err("nothing to commit").to_string();
    assert!(error.contains("empty"), "it names the query: {error}");
    assert_eq!(sent(), ["beginTransaction", "updateQuery", "rollback"]);

    // Nor may a function hide it.
    let done = support::block_on(there.transaction(|tx| async move {
        update().exec_on(&tx).await?;
        let _ = Note::delete("").exec_on(&tx).await;
        Ok::<_, ExecError>(())
    }));
    assert!(done.is_err());
    assert_eq!(sent(), ["beginTransaction", "updateQuery", "rollback"]);

    // A context that has no value yet is no mistake: a select finds nothing, a write says so.
    let tx = there.begin();
    support::block_on(update().exec_on(&tx)).expect("updated");
    let waits = Note::query().for_all([Note::context("open")]);
    assert!(!Note::context("open").has_value());
    assert!(Note::context("open").with_value("https://example.org/a").has_value());
    assert!(waits.to_json().is_err());
    assert!(support::block_on(waits.exec_on(&tx)).expect("not ready").is_empty());
    assert!(support::block_on(waits.clone().one().exec_on(&tx)).expect("not ready").is_none());
    let count = support::block_on(waits.count().exec_on(&tx)).expect_err("it has to know the node");
    let unset = count.dataset_error::<UnresolvedContextError>().expect("the context is named");
    assert_eq!(unset.context(), "open");
    support::block_on(tx.commit()).expect("committed");
    assert_eq!(sent(), ["beginTransaction", "updateQuery", "commit"]);
}

/// A later store that gives no answer: the earlier one keeps its writes, so the whole is failed.
#[tokio::test]
async fn an_unknown_commit_after_another_is_failed() {
    #[derive(Shape)]
    struct Draft {}

    struct Lost(Slow);
    impl Dataset for Lost {
        fn supports(&self) -> &[QueryFeature] {
            QueryFeature::ALL
        }
        fn may_have_happened(&self, _: &DatasetError) -> bool {
            true
        }
        fn read_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
            self.0.read_query(query)
        }
        fn create_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
            self.0.create_query(query)
        }
        fn update_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
            self.0.update_query(query)
        }
        fn delete_query<'a>(&'a self, query: &'a Request) -> Answer<'a> {
            self.0.delete_query(query)
        }
        fn begin_transaction(&self) -> BoxFuture<'_, Result<String, DatasetError>> {
            self.0.begin_transaction()
        }
        fn commit<'a>(&'a self, id: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
            self.0.commit(id)
        }
        fn rollback<'a>(&'a self, id: &'a str) -> BoxFuture<'a, Result<(), DatasetError>> {
            self.0.rollback(id)
        }
    }
    let there = storage(&Slow::default());
    there.set_dataset_for_shapes::<Draft>(Lost(Slow { fails: "commit", ..Slow::default() }));
    let tx = there.begin();
    create().exec_on(&tx).await.expect("created");
    Draft::create(|_| ()).exec_on(&tx).await.expect("created");
    let error = tx.commit().await.expect_err("in part");
    assert_eq!(tx.state(), TransactionState::Failed);
    let message = error.to_string();
    assert!(matches!(error, ExecError::Transaction(TransactionError::Partial { .. })), "{message}");
    assert!(message.contains("committed in Slow and may have committed or not in Lost"), "{message}");
}

/// What a store without transactions wrote cannot be taken back, and the state says so.
#[tokio::test]
async fn a_write_that_stays_makes_the_state_failed() {
    for fails in ["", "update"] {
        let store = Slow { fails, direct: true, ..Slow::default() };
        let tx = storage(&store).begin();
        create().exec_on(&tx).await.expect("created");
        if fails.is_empty() {
            tx.rollback().await.expect("as far as it goes");
        } else {
            assert!(update().exec_on(&tx).await.is_err());
        }
        assert_eq!(tx.state(), TransactionState::Failed);
        tx.rollback().await.expect("nothing more to do");
        let error = tx.commit().await.expect_err("over").to_string();
        assert!(error.contains("was rolled back") && error.contains("wrote to Slow stays"), "{error}");
    }
    // Nothing stays of a write that was refused, or of a read.
    for fails in ["", "update"] {
        let store = Slow { fails, direct: true, ..Slow::default() };
        let tx = storage(&store).begin();
        if fails.is_empty() {
            let _ = Note::query().for_("https://example.org/a").exec_on(&tx).await;
            tx.rollback().await.expect("nothing to do");
        } else {
            assert!(update().exec_on(&tx).await.is_err());
        }
        assert_eq!(tx.state(), TransactionState::RolledBack);
    }
}
