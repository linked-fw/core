---
'@_linked/core': major
---

List properties: `list: true` declares a property whose value is an ordered `rdf:List`, read and written as its members.

- A select returns the members in list order (IRIs as `{id}`, literals typed), reading blank-node and IRI cells alike; a cell without `rdf:first` is skipped and a cyclic list stops, each with a warning.
- A create or update with an array writes the list, with cells minted at `{subject}/{accessor}/{i}` and ending in `rdf:nil`; an update replaces the old cells, which the subject owns.
- The in-memory store reads and writes list properties too.
- The decorator states the members' kind: `@literalProperty({path, list: true})` holds literals (tags, language tags), `@objectProperty({path, list: true})` `{id}` references, `@linkedProperty` either; a member of the wrong kind is refused at validation. A list property states no `nodeKind` (nor `datatype`, `shape`, `class`, `contains` or `maxCount`): its list node, a cell or `rdf:nil`, has no `sh:nodeKind`.
- Breaking: `PropertyShape.in` and `NodeShape.ignoredProperties` are list properties. `in` selects as its members instead of the list's first cell, and is written as an array (`{in: ['a', 'b']}`), not with `rdfList(...)`. `ignoredProperties` is written as an `rdf:List` (cells at `{shape IRI}/ignoredProperties/{i}`) instead of one triple per property, and selects as its members in order.
- A select types an array of node references (`{id}[]`, alone or mixed with literals) as those members.
