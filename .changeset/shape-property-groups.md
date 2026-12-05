---
"@_linked/core": major
---

Property groups declared on a shape. `const groups = shapeGroups({basics: {label: 'Basics', order: 1}})`, then `@linkedShape({groups})` and `group: groups.basics` on a property; a misspelled key is a type error.

```ts
const groups = shapeGroups({
  basics: {label: 'Basics', order: 1},
  publishing: {label: 'Publishing', order: 2, description: 'Publisher and dates'},
});

@linkedShape({groups})
class Book extends Shape {
  static targetClass = ex.Book;
  @literalProperty({path: ex.title, maxCount: 1, group: groups.basics, order: 1}) get title(): string { return null; }
  @literalProperty({path: ex.publisher, maxCount: 1, group: groups.publishing, order: 1}) get publisher(): string { return null; }
}

shapesToTurtle([Book]);
// :Book core:propertyGroup :Book.basics, :Book.publishing .
// :Book.basics a sh:PropertyGroup ; rdfs:label "Basics" ; sh:order "1"^^xsd:decimal .
// :Book.title sh:group :Book.basics ; sh:order "1"^^xsd:decimal .
Book.shape.groups;
// [{id: '…/Book.basics', label: 'Basics', order: 1}, {id: '…/Book.publishing', label: 'Publishing', order: 2, description: 'Publisher and dates'}]
```

Each group gets an IRI under its shape's IRI (`{shape IRI}.{key}`; a group key may not be an accessor of the same shape), and shape sync and `shapesToTurtle` write it as a `sh:PropertyGroup` (`rdfs:label`, `sh:order` as `xsd:decimal`, `rdfs:comment`, `core:displayHidden`) the shape owns through the new `core:propertyGroup`; its property shapes name it as `sh:group`. A property of a sub-shape may name a group its shape or a super-shape declares (the group keeps its super-shape's IRI), and an override stays in its inherited property's group unless it names another; a group neither declares is refused when the shape registers and when it is written. `NodeShapeData.groups` holds the groups, and the metamodel reads them back (`NodeShape.groups`, `PropertyGroup.displayHidden`).

Breaking: `group:` on a property no longer takes an IRI or node reference, only a declared group.

Migration: replace `group: {id: 'https://example.org/BookBasics'}` with a group declared on the shape (`shapeGroups({basics: {label: 'Basics', order: 1}})`, `@linkedShape({groups})`, `group: groups.basics`); the group's IRI becomes `{shape IRI}.basics`, so anything that pointed at the old group IRI points there instead.

`sh:order` of a property shape is written as `xsd:decimal`, as SHACL has it. `SHAPE_HASH_VERSION` is 7, so the next sync rewrites every stored shape once.
