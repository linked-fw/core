---
'@_linked/core': major
---

List properties: `list: true` declares a property whose value is an ordered `rdf:List`, read and written as its members.

```ts
@linkedShape
class Book extends Shape {
  static targetClass = ex.Book;
  @literalProperty({path: ex.tags, list: true})
  get tags(): string[] { return null; }
}

await Book.create({tags: ['sci-fi', 'classic', 'sci-fi']}).withId(book1);
// writes <book1> ex:tags <book1/tags/0> .
//        <book1/tags/0> rdf:first "sci-fi" ; rdf:rest <book1/tags/1> .  … <book1/tags/2> rdf:rest rdf:nil .
await Book.select((b) => [b.tags]).for(book1);
// {id: '…/book1', tags: ['sci-fi', 'classic', 'sci-fi']}   (list order, duplicates kept)
```

- A select returns the members in list order (IRIs as `{id}`, literals typed), reading blank-node and IRI cells alike; a cell without `rdf:first` is skipped and a cyclic list stops, each with a warning.
- A create or update with an array writes the list, with cells minted at `{subject}/{accessor}/{i}` and ending in `rdf:nil`; an update replaces the old cells, which the subject owns.
- The in-memory store reads and writes list properties too.
- The decorator states the members' kind: `@literalProperty({path, list: true})` holds literals (tags, language tags), `@objectProperty({path, list: true})` `{id}` references, `@linkedProperty` either; a member of the wrong kind is refused at validation. A list property states no `nodeKind` (nor `datatype`, `shape`, `class`, `contains` or `maxCount`): its list node, a cell or `rdf:nil`, has no `sh:nodeKind`.
- Breaking: `PropertyShape.in` and `NodeShape.ignoredProperties` are list properties. `in` selects as its members instead of the list's first cell, and is written as an array (`{in: ['a', 'b']}`), not with `rdfList(...)`. `ignoredProperties` is written as an `rdf:List` (cells at `{shape IRI}/ignoredProperties/{i}`) instead of one triple per property, and selects as its members in order.
- A select types an array of node references (`{id}[]`, alone or mixed with literals) as those members. A list is read as a whole: a query offers no operations over its members or cells (`.min()`, `.size()`, `.where()`, `.equals()`); its type has none for a list with `{id}` members, and a literal list refuses them when the query is built, saying why.
- A select types a `boolean[]` property as an array of booleans (it was typed as a single boolean).
- A sub-shape that redeclares a list property without `list: true` keeps it a list; an override that declares what a list cannot have (`shape`, `class`, `datatype`, `nodeKind`, `contains`, `maxCount`), changes its members' kind, or makes a non-list property a list is refused.
- `groupBy` refuses a list field as a group key.
- Live queries: a select of a list depends on its cells' `rdf:first` and `rdf:rest`, and a list write reports them among the predicates it writes.

Migration: write `in` as a plain array (`{in: rdfList(['a', 'b'])}` → `{in: ['a', 'b']}`), and read a selected `in` / `ignoredProperties` as the array of its members, not as the `{id}` of the first cell.
