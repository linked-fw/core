---
'@_linked/core': minor
---

A property decorator takes `deactivated: true` (`sh:deactivated`): the property stays declared, with its accessor and its constraints, and the shape's Turtle and synced shapes state `sh:deactivated true`.

```ts
@linkedShape
class Book extends Shape {
  static targetClass = ex.Book;
  @literalProperty({path: ex.title, minCount: 1, maxCount: 1}) get title(): string { return null; }
  @literalProperty({path: ex.isbn, minCount: 1, maxCount: 1, pattern: /^\d{13}$/, deactivated: true})
  get isbn(): string { return null; }
  @literalProperty({path: ex.status, maxCount: 1, defaultValue: 'draft'})
  get status(): string { return null; }
}

shapesToTurtle([Book]);
// :Book.isbn   … sh:deactivated "true"^^xsd:boolean ; sh:minCount 1 ; sh:pattern "^\\d{13}$" .
// :Book.status … sh:defaultValue "draft" .
validate(Book, {title: 'Dune', isbn: '12-34'}, {mode: 'complete'}).conforms; // true: no pattern result for isbn
validate(Book, {title: 'Dune'}, {mode: 'complete'}).conforms;                // true: no minCount result for isbn
```

- `validate` checks none of a deactivated property's constraints (no `minCount`, `maxCount`, datatype, length, pattern, range or `sh:in` results for it), and its values are not reported as undeclared.
- A property's `defaultValue` is now written as `sh:defaultValue` by `shapesToTurtle` and shape sync.
- An override of an inherited property keeps its `deactivated` unless it restates it; an override cannot deactivate an inherited active property (refused, as other widenings), and may reactivate a deactivated one with `deactivated: false`.
