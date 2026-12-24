---
date: 2026-12-24
summary: >
  Packages add functions, aggregates and value types to queries (`registerQueryExtension`), a
  dataset declares each extension; callbacks read the scopes around them, `Shape.match()` compares
  shapes no property links, `.as('name')` makes paths share a node; DSL-JSON 1.11. Minor.
packages: [core]
---

# 122 — Query extensions, outer scopes, `Shape.match` and shared nodes

## PR

### Summary

Four additions, each needed by a package that adds a value domain (geometry) and useful without one.

1. **Extensions.** `registerQueryExtension({name, functions, aggregates, datatypes})`. A call is
   `<extension>.<name>` in the IR and on the wire; the SPARQL layer alone knows its IRI and fixed
   trailing arguments. The extension's name is a query feature a dataset must declare. A datatype has
   a value class (`TypedLiteral`) and an expression class; module augmentation of `LinkedExtensions`
   gives a property its methods.
2. **Outer scopes.** A path traced from an enclosing callback's parameter carries one `^` per scope
   out, resolved on lowering to that scope's alias. Backlog 108.
3. **`Shape.match(condition)`**: a synthetic step whose only triple is the type of the node it
   reaches, so filters, nested selects, sizes, quantifiers and paging work as for a relation.
4. **Shared nodes**, backlog 026: `.as('name')`, `.matches(name | path)`, `{path, as}`. Property ends
   share one SPARQL variable; an end that is a nested select's node, or a query with aggregates, is
   compared in a filter instead.

### Fixed on the way

- An inline filter comparing with the row compared the member with itself.
- A filtered `size()` ignored its filter.
- A filter through a relation left a required, unconnected traversal in the query.
- `minus` with a condition on a selected property removed nothing.
- A computed value in a nested select was put on the row and dropped rows without members.
- `EXISTS` with `or` or `isNotDefined` required every value.
- A named nested select answered under the property's name. **The result key changes.**

### Verification

- Unit: `query-extensions.test.ts`, `query-scopes.test.ts`; `type-probe-deep-nesting.ts` for types.
- Live: `query-scopes-fuseki.test.ts` (14 tests) checks the answers of a store, each query as built
  and as read back from its DSL-JSON.
- The existing live suites give the same result before and after on a stock Fuseki 5.6.0 (317 pass;
  the same 37 fail on both sides, since that server does not infer types).

### Decisions

- A name one path has shares nothing: it warns and the path stays optional, so a field set can name
  its ends for others.
- No check that two named paths can meet (backlog 026's decision): an empty result says so.
- `.matches('text')` on a string stays the pattern test; a path argument shares.
- `sharedNodes` is in `requires`: an older reader would otherwise answer without the join.
- `.count()` and `.exists()` of a select with shared nodes throw: a count holds no fields, and leaving
  the condition out would count other rows.
- A literal of a datatype no extension registered still reads as its text, as before.
- A label two shapes have makes `match(Label)` on the wire an error, not a guess.

### Follow-ups

Backlog 123: counts per member, computed order and paging per row in nested selects.
