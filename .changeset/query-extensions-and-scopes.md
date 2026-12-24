---
'@_linked/core': minor
---

Queries can be extended by a package, compare shapes that no property links, and share nodes between paths.

- **Query extensions**: `registerQueryExtension` (`@_linked/core/extensions/queryExtensions`) adds functions, aggregates and value types to the DSL when a package is imported (`@_linked/geo`). A dataset lists the extension in `supports`, or a query that uses it is refused, as with `transactions`.
- **`TypedLiteral`** holds a literal of any datatype, in filters, creates and updates. A property of an extension's datatype reads as that extension's value; a datatype no extension registered still reads as its text.
- **`Shape.match(condition)`** inside another query is the set of that shape's nodes that fit the row: `District.select((d) => ({shops: Shop.match((s) => s.postcode.equals(d.postcode)).select((s) => [s.name])}))`, or `.size()`, `.some()`, `.every()`, `.none()`.
- **`.as('name')` and `.matches()`** make selected paths end at the same node (one SPARQL variable), also as `{path, as}` in field lists. This is the new query feature `sharedNodes`. A select with such paths has no `.count()` or `.exists()`: they throw.
- **Conditions, filters and nested selects read the callbacks around them**: `p.friends.where((f) => f.hobby.equals(p.hobby))`. This used to compare the friend with itself.
- **Changed result key**: a named nested select answers under its name. `select((p) => ({buddies: p.friends.select(…)}))` gives `row.buddies`; it was `row.friends`, and the types now say so too.
- Fixed: `.where(…).size()` ignored the filter; a filter through a relation dropped rows; `.minus()` on a property the query also selects removed nothing; a computed value in a nested select landed on the row and dropped rows without members; `.some()` with `or` or `isNotDefined` required every value it reads.
- DSL-JSON 1.11: `^.name`, `match(Shape)`, `sharedAs`, `{"@value", "@type"}`.
- A custom store that lists its features itself and compiles the IR has to handle `IRSelectQuery.shared` before it lists `sharedNodes`.
