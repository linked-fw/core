---
"@_linked/core": minor
---

Property groups declared on a shape. `const groups = shapeGroups({basics: {label: 'Basics', order: 1}})`, then `@linkedShape({groups})` and `group: groups.basics` on a property; a misspelled key is a type error. Each group gets an IRI under its shape's IRI (`{shape IRI}/group/{key}`), and shape sync and `shapesToTurtle` write it as a `sh:PropertyGroup` (`rdfs:label`, `sh:order` as `xsd:decimal`, `rdfs:comment`, `core:displayHidden`) the shape owns through the new `core:propertyGroup`; its property shapes name it as `sh:group`. A property whose group its shape does not declare is refused when the shape registers and when it is written. `NodeShapeData.groups` holds the groups, and the metamodel reads them back (`NodeShape.groups`, `PropertyGroup.displayHidden`).

Breaking for the few who used it: `group:` on a property no longer takes an IRI or node reference, only a declared group.

`sh:ignoredProperties` is written as an `rdf:List` (IRI cells under the shape), as SHACL requires; the metamodel writes it as `ignoredPropertyList` and reads its members back as `ignoredProperties`. `sh:order` of a property shape is written as `xsd:decimal`, as SHACL has it. `SHAPE_HASH_VERSION` is 4, so the next sync rewrites every stored shape once.
