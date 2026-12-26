---
'@_linked/core': minor
---

Literals of custom datatypes keep their datatype when read, and merged field sets keep every field.

- **Changed**: a literal whose datatype no extension registered is read as a `TypedLiteral`; it was read as its text. `row.code` is then an object: use `row.code.lexical` (or `` `${row.code}` ``) for the text, and `row.code.sameTerm(other)` to compare. Only datatypes outside XSD and RDF change: strings, numbers, booleans, dates, language-tagged text, `xsd:time`, `xsd:anyURI`, `rdf:HTML` and the like read as before.
- Fixed: `FieldSet.merge` and `.add` dropped a field whose path an earlier field had, also when the two differed in filter, result key or computed value. `merge([{a: d.from.plus(1)}, {b: d.to.plus(1)}])` lost `b`. The nested fields of one relation (`p.friends.select(…)` in two sets) now come together, where only the first set's were kept. A named field keeps its name when it is merged with fields that have none.
- Fixed: an expression made with two loaded copies of core could compare a property with itself, because both copies numbered their references from 0.
