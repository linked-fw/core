//! Mistakes that the compiler finds, with what it says about them.
//!
//! The texts are those of the compiler that the CI workflow names for this test; another version
//! can word them differently. `TRYBUILD=overwrite cargo test --test refused` writes them again.

#[test]
fn mistakes_do_not_compile() {
    trybuild::TestCases::new().compile_fail("tests/refused/*.rs");
}
