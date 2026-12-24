//! An HTTP server on a port of its own, for one test.
#![allow(dead_code)]

use std::collections::BTreeMap;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::{Arc, Mutex};
use std::time::Duration;

/// A request as it came in. The names of its headers are in small letters.
#[derive(Clone, Debug)]
pub struct Received {
    pub method: String,
    pub path: String,
    pub headers: BTreeMap<String, String>,
    pub body: String,
}

/// What the server does with a request.
#[derive(Clone, Debug)]
pub enum Reply {
    Answer {
        status: u16,
        headers: Vec<(String, String)>,
        body: String,
    },
    /// Cuts the connection.
    Close,
    /// Says that more is coming than comes.
    CutOff {
        status: u16,
        body: String,
    },
    /// Cuts the connection inside the headers of a success.
    CutHeaders,
    /// Waits for longer than any test does.
    Silence,
}

impl Reply {
    pub fn json(status: u16, body: impl ToString) -> Self {
        Reply::Answer { status, headers: Vec::new(), body: body.to_string() }
    }
}

pub struct Server {
    pub url: String,
    received: Arc<Mutex<Vec<Received>>>,
    answer: Arc<dyn Fn(&Received) -> Reply + Send + Sync>,
}

impl Server {
    /// Answers every request with what the function makes of it.
    pub fn start(answer: impl Fn(&Received) -> Reply + Send + Sync + 'static) -> Self {
        let listener = TcpListener::bind("127.0.0.1:0").expect("a free port");
        let url = format!("http://{}", listener.local_addr().expect("an address"));
        let received = Arc::new(Mutex::new(Vec::new()));
        let answer: Arc<dyn Fn(&Received) -> Reply + Send + Sync> = Arc::new(answer);
        let (log, own) = (received.clone(), answer.clone());
        std::thread::spawn(move || {
            for stream in listener.incoming() {
                let (log, answer) = (log.clone(), own.clone());
                std::thread::spawn(move || serve(stream.expect("a connection"), &log, &*answer));
            }
        });
        Server { url, received, answer }
    }

    /// What it answers to a request, for a server that does more before that.
    pub fn reply(&self, request: &Received) -> Reply {
        (self.answer)(request)
    }

    /// The requests since the last call.
    pub fn received(&self) -> Vec<Received> {
        std::mem::take(&mut self.received.lock().expect("no panic before"))
    }
}

/// An address where nothing listens.
pub fn closed() -> String {
    let listener = TcpListener::bind("127.0.0.1:0").expect("a free port");
    format!("http://{}", listener.local_addr().expect("an address"))
}

fn serve(stream: TcpStream, log: &Mutex<Vec<Received>>, answer: &dyn Fn(&Received) -> Reply) {
    let mut reader = BufReader::new(stream.try_clone().expect("the same connection"));
    let mut line = String::new();
    if reader.read_line(&mut line).unwrap_or(0) == 0 {
        return;
    }
    let mut words = line.split_whitespace().map(str::to_owned);
    let (method, path) = (words.next().expect("a method"), words.next().expect("a path"));
    let mut headers = BTreeMap::new();
    loop {
        let mut line = String::new();
        reader.read_line(&mut line).expect("a header");
        let Some((name, value)) = line.trim_end().split_once(':') else { break };
        headers.insert(name.to_ascii_lowercase(), value.trim().to_owned());
    }
    let length = headers.get("content-length").map_or(0, |length| length.parse().expect("a length"));
    let mut body = vec![0; length];
    reader.read_exact(&mut body).expect("the body");
    let request = Received { method, path, headers, body: String::from_utf8(body).expect("UTF-8") };
    let reply = answer(&request);
    log.lock().expect("no panic before").push(request);
    let mut stream = stream;
    let (status, headers, body, length) = match reply {
        Reply::Close => return,
        Reply::CutHeaders => {
            let _ = stream.write_all(b"HTTP/1.1 200 OK\r\ncontent-len");
            return;
        }
        Reply::Silence => return std::thread::sleep(Duration::from_secs(60)),
        Reply::CutOff { status, body } => {
            let length = body.len() + 1;
            (status, Vec::new(), body, length)
        }
        Reply::Answer { status, headers, body } => {
            let length = body.len();
            (status, headers, body, length)
        }
    };
    let mut text = format!("HTTP/1.1 {status} \r\nconnection: close\r\n");
    if status != 204 {
        text += &format!("content-length: {length}\r\n");
    }
    for (name, value) in headers {
        text += &format!("{name}: {value}\r\n");
    }
    let _ = stream.write_all(format!("{text}\r\n{body}").as_bytes());
}
