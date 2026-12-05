---
'@_linked/core': minor
---

A property decorator's `languageIn` and `uniqueLang` are now kept on the property shape and written: `shapesToTurtle` and shape sync state `sh:languageIn` (an `rdf:List` of the language tags) and `sh:uniqueLang`.

```ts
@linkedShape
class Book extends Shape {
  static targetClass = ex.Book;
  @literalProperty({path: ex.title, languageIn: ['en', 'nl'], uniqueLang: true})
  get title(): string { return null; }
}

shapesToTurtle([Book]);
// :Book.title sh:languageIn :Book.title.languageIn.0 ; sh:uniqueLang "true"^^xsd:boolean .
// :Book.title.languageIn.0 rdf:first "en" ; rdf:rest :Book.title.languageIn.1 .
// :Book.title.languageIn.1 rdf:first "nl" ; rdf:rest rdf:nil .
await PropertyShape.select((p) => [p.languageIn, p.uniqueLang]).for(titleShapeIri);
// {id: '…/Book.title', languageIn: ['en', 'nl'], uniqueLang: true}
```

- `PropertyShape.languageIn` is a list property, like `in`: a select reads it as its tags in order (`string[]`) instead of a `List`.
- `validate` still does not check them (a value there is a plain JS value, without a language tag).
