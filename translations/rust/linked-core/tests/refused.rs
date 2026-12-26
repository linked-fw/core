//! Mistakes that the compiler finds, with what it says about them.
//!
//! The texts are those of the compiler that the CI workflow names for this test; another version
//! can word them differently, and with an HTTP client among the dependencies it suggests methods of
//! that. So the test is there without the default features only:
//! `cargo test --no-default-features --test refused`, with `TRYBUILD=overwrite` before it to write
//! the texts again.
#![cfg(not(feature = "remote"))]

#[test]
fn mistakes_do_not_compile() {
    trybuild::TestCases::new().compile_fail("tests/refused/*.rs");
}
