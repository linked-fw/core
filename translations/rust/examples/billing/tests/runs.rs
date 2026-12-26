//! The example runs by itself, and each server gets its own queries.

use std::process::Command;

#[test]
fn the_example_runs() {
    let mut command = Command::new(env!("CARGO_BIN_EXE_billing-example"));
    let output = command.env_remove("DATA_URL").env_remove("BILLING_URL").output().expect("it starts");
    let text = String::from_utf8(output.stdout).expect("text");
    assert!(output.status.success(), "{text}\n{}", String::from_utf8_lossy(&output.stderr));
    for line in [
        "Semmy <-> knows Moa and Jinx",
        "2026-002 of 2026-02-10: 257.95",
        "  for Semmy",
        "open, but likely to be paid: 1",
        "bill:Paid: 7",
        "created https://example.org/invoices/3",
    ] {
        assert!(text.lines().any(|known| known == line), "no {line:?} in\n{text}");
    }
    for line in text.lines().filter(|line| line.contains("Query ") && !line.contains("/core/")) {
        assert_eq!(line.contains("→ billing"), line.contains("/Invoice"), "{line}");
    }
    assert!(!text.contains("→ data: createQuery"), "the refused person was sent:\n{text}");
}
