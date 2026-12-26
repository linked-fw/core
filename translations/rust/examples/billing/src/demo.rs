//! Two stand-ins for data servers, so that the example runs by itself. They store nothing: each
//! prints the query it gets and gives an answer that was prepared for it. A real one is the backend
//! of an app of `@_linked/server`.

use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read, Result, Write};
use std::net::{TcpListener, TcpStream};

use serde_json::{json, Value};

/// Starts the servers, unless there are others, and gives the variables that name them.
pub fn start_unless(others: bool) -> HashMap<&'static str, String> {
    if others {
        return HashMap::new();
    }
    [("DATA_URL", "data"), ("BILLING_URL", "billing")]
        .into_iter()
        .map(|(variable, name)| (variable, serve(name).expect("a free port on this computer")))
        .collect()
}

fn serve(name: &'static str) -> Result<String> {
    let listener = TcpListener::bind("127.0.0.1:0")?;
    let url = format!("http://{}", listener.local_addr()?);
    std::thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            if let Err(error) = answer(name, stream) {
                eprintln!("{name}: {error}");
            }
        }
    });
    Ok(url)
}

/// `POST /call/@_linked/server/{method}` with `{"args": [query]}`; the answer is JSON.
fn answer(name: &str, stream: TcpStream) -> Result<()> {
    let mut reader = BufReader::new(stream);
    let mut line = String::new();
    reader.read_line(&mut line)?;
    let path = line.split(' ').nth(1).unwrap_or_default();
    let method = path.rsplit('/').next().unwrap_or_default().to_owned();
    let mut length = 0;
    while line.trim() != "" {
        line.clear();
        reader.read_line(&mut line)?;
        if let Some((key, value)) = line.split_once(':') {
            if key.eq_ignore_ascii_case("content-length") {
                length = value.trim().parse().unwrap_or(0);
            }
        }
    }
    let mut body = vec![0; length];
    reader.read_exact(&mut body)?;
    let body = String::from_utf8_lossy(&body);
    let shown: String = body.chars().take(400).collect();
    println!("  → {name}: {method} {shown}{}", if shown.len() < body.len() { "…" } else { "" });

    let answer = prepared(name, &method, &body).to_string();
    let head = format!(
        "HTTP/1.1 200 OK\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n",
        answer.len()
    );
    reader.get_mut().write_all((head + &answer).as_bytes())
}

fn prepared(name: &str, method: &str, body: &str) -> Value {
    let semmy = "https://example.org/people/semmy";
    match (name, method) {
        (_, "ping") => json!({"ok": true, "supports": ["transactions"]}),
        (_, "beginTransaction") => json!("tx-1"),
        (_, "commit" | "rollback") => Value::Null,
        // These have no shapes yet, and take what they get.
        (_, "readQuery") if body.contains("/shape/core/") => json!([]),
        (_, "graphQuery") => {
            let query: Value = serde_json::from_str(body).unwrap_or_default();
            json!({"graph": query["args"][0]["graph"], "changed": true})
        }
        ("data", "updateQuery") => json!({"id": semmy, "email": "semmy@example.org"}),
        ("data", "readQuery") if body.contains(r#""one":true"#) => json!({"id": semmy, "name": "Semmy"}),
        ("data", "readQuery") => json!([{
            "id": semmy, "name": "Semmy", "email": null,
            "knows": [
                {"id": "https://example.org/people/moa", "name": "Moa"},
                {"id": "https://example.org/people/jinx", "name": "Jinx"},
            ],
        }]),
        ("billing", "readQuery") if body.contains("groupBy") => json!([
            {"status": {"id": "https://example.org/ont/billing/Paid"}, "number": 7},
            {"status": {"id": "https://example.org/ont/billing/Sent"}, "number": 1},
        ]),
        ("billing", "readQuery") if body.contains("match(") => json!([
            {"id": "https://example.org/invoices/2", "number": "2026-002"},
        ]),
        ("billing", "readQuery") => json!([{
            "id": "https://example.org/invoices/2", "number": "2026-002",
            "issued_on": {"__dt": "2026-02-10T00:00:00.000Z"}, "customer": {"id": semmy},
            "lines": [
                {"id": "https://example.org/invoices/2/a", "description": "A tent", "amount": 249.95},
                {"id": "https://example.org/invoices/2/b", "description": "Pegs", "amount": 8},
            ],
        }]),
        ("billing", "createQuery") => json!({"id": "https://example.org/invoices/3", "number": "2026-003"}),
        _ => json!({"id": ""}),
    }
}
