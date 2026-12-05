---
'@_linked/core': major
---

Child IRIs use `.` under their parent: core mints every node that belongs to another at `{parent}.{local}`, so they print as prefixed names.

```ts
const {linkedShape} = linkedPackage('my-pkg', {baseUri: 'https://example.org/'});

@linkedShape
class Book extends Shape {
  static targetClass = ex.Book;
  @literalProperty({path: ex.title, maxCount: 1}) get title(): string { return null; }
  @linkedProperty({path: ex.tags, list: true}) get tags(): string[] { return null; }
}

shapesToTurtle([Book], {ownNamespace: 'https://example.org/shape/my-pkg/'});
// @prefix : <https://example.org/shape/my-pkg/> .
// :Book a sh:NodeShape ; sh:property :Book.tags ; sh:property :Book.title .

await Book.create({title: 'Dune', tags: ['sci-fi', 'classic']}).withId('https://example.org/book1');
// <https://example.org/book1> ex:tags <https://example.org/book1.tags.0> .
// <https://example.org/book1.tags.0> rdf:first "sci-fi" ; rdf:rest <https://example.org/book1.tags.1> .
```

- Breaking: a property shape is `{shape IRI}.{accessor}` (`https://example.org/shape/my-pkg/Archive.title`), not `{shape IRI}/{accessor}`. `NODE_TYPE_PROPERTY_ID` is `…/shape/core/Shape.$type`.
- Breaking: list cells are `{subject}.{accessor}.{i}`, for instance data (`https://example.org/data/a1.tags.0`) and shape lists alike (`….Archive.status.in.0`, `{shape}.ignoredProperties.0`, `{shape}.and.0`, `{shape}.xone.0`, `{property shape}.languageIn.0`); `rdfList(items, {base})` mints `{base}.{i}`.
- Breaking: a generated single-owner shape is `{shape}.{accessor}.singleOwner`, its property shape `….singleOwner.owners`.
- A package's `shapes.ttl` (`packageShapesTurtle`) binds the package's shape namespace to the empty prefix: `@prefix : <https://example.org/shape/my-pkg/> .`, with `:Archive`, `:Archive.title`. `shapesToTurtle` takes it as `ownNamespace`. Other packages' shapes stay full IRIs.
- Result keys, SPARQL variable names and DSL-JSON paths take a property's label from its registered property shape (`propertyLabelOf`), not from the last segment of its IRI.
- New exports: `childIri`, `parentIriOf`, `childLocalNameOf`, `propertyLabelOf`.
- `SHAPE_HASH_VERSION` 5: every stored shape is rewritten once by the next sync, at its new IRIs.

Migration: build a child IRI with `childIri(parent, local)` instead of joining `${shapeIri}/${accessor}`, and take a property's name from `propertyLabelOf(id)` instead of the IRI's last `/` segment. Stored shapes move to the new IRIs on the next sync; list cells already stored at `/` IRIs still read (a select follows `rdf:rest`, whatever the cell IRI), and the next update of that list writes it at the new IRIs.
