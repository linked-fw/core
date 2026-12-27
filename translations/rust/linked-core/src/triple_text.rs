//! From the Turtle of data files to N-Triples.

use std::collections::{HashMap, HashSet};
use std::fmt::Write;

use oxrdf::{NamedOrBlankNode, Term};
use oxttl::TurtleParser;

/// The triples of these files, each once and one on a line, in the order of the text.
///
/// A node without a name gets a label that no other node of any of the files has. The error is for a
/// file that is not Turtle, and says where.
pub(crate) fn n_triples<'a>(files: impl IntoIterator<Item = &'a str>) -> Result<String, (usize, String)> {
    let mut out = String::new();
    let mut seen = HashSet::new();
    let mut nodes = 0;
    for (index, file) in files.into_iter().enumerate() {
        // A label means one node in its own file only.
        let mut labels = HashMap::new();
        let mut blank = |label: &str| {
            let number = *labels.entry(label.to_owned()).or_insert_with(|| {
                nodes += 1;
                nodes - 1
            });
            format!("_:b{number}")
        };
        for triple in TurtleParser::new().for_slice(file.as_bytes()) {
            let triple = triple.map_err(|error| (index, error.to_string()))?;
            let mut line = match &triple.subject {
                NamedOrBlankNode::NamedNode(node) => node.to_string(),
                NamedOrBlankNode::BlankNode(node) => blank(node.as_str()),
            };
            let object = match &triple.object {
                Term::BlankNode(node) => blank(node.as_str()),
                // N-Triples writes these as Turtle does, with every escape it needs.
                other => other.to_string(),
            };
            let _ = write!(line, " {} {object} .", triple.predicate);
            if !seen.contains(&line) {
                out.push_str(&line);
                out.push('\n');
                seen.insert(line);
            }
        }
    }
    Ok(out)
}
