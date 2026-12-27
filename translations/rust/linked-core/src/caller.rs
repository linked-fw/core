//! Work that several futures drive, and questions that only the one who asked for it can answer.
//!
//! A query in a transaction goes on while any of the futures around it is polled. The function that
//! says for which user a request is reads the task it runs in, so it must run in the future of the
//! caller. There it is asked through a [`Desk`].

use std::future::Future;
use std::task::Poll;

use futures_util::stream::{FuturesUnordered, StreamExt};
use tokio::sync::mpsc;

use crate::dataset::BoxFuture;

tokio::task_local! {
    static DESK: Desk;
}

type Question = BoxFuture<'static, ()>;

/// Where work asks its caller. Only a data server has a question.
#[derive(Clone)]
#[cfg_attr(not(feature = "remote"), allow(dead_code))]
pub(crate) struct Desk(mpsc::UnboundedSender<Question>);

/// The caller's side of a [`Desk`]. Once it is dropped, there is nobody to ask.
pub(crate) struct Caller(mpsc::UnboundedReceiver<Question>);

impl Desk {
    pub(crate) fn new() -> (Desk, Caller) {
        let (ask, questions) = mpsc::unbounded_channel();
        (Desk(ask), Caller(questions))
    }

    /// For work that no caller waits for.
    pub(crate) fn of_nobody() -> Desk {
        Desk::new().0
    }

    /// That of the work which is running now.
    pub(crate) fn current() -> Option<Desk> {
        DESK.try_with(Clone::clone).ok()
    }

    /// The work, with its questions going to this desk whoever drives it.
    pub(crate) fn ask_from<F: Future>(self, work: F) -> impl Future<Output = F::Output> {
        DESK.scope(self, work)
    }
}

impl Caller {
    /// Waits for the work, and answers what it asks.
    pub(crate) async fn wait_for<T>(self, work: impl Future<Output = T>) -> T {
        let Caller(mut questions) = self;
        let mut work = std::pin::pin!(work);
        let mut asked = FuturesUnordered::new();
        std::future::poll_fn(|cx| loop {
            if let Poll::Ready(done) = work.as_mut().poll(cx) {
                return Poll::Ready(done);
            }
            while let Poll::Ready(Some(question)) = questions.poll_recv(cx) {
                asked.push(question);
            }
            if !matches!(asked.poll_next_unpin(cx), Poll::Ready(Some(()))) {
                return Poll::Pending;
            }
        })
        .await
    }
}

/// Runs the question in the future of the caller, or gives nothing when there is no caller any more.
#[cfg(feature = "remote")]
pub(crate) async fn ask<F>(question: F) -> Option<F::Output>
where
    F: Future<Output: Send> + Send + 'static,
{
    let Some(Desk(desk)) = Desk::current() else { return Some(question.await) };
    let (tell, answer) = tokio::sync::oneshot::channel();
    let question = async move {
        let _ = tell.send(question.await);
    };
    desk.send(Box::pin(question)).ok()?;
    answer.await.ok()
}
