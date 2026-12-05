---
"@_linked/core": minor
---

Property groups declared on a shape. `const groups = shapeGroups({basics: {label: 'Basics', order: 1}})`, then `@linkedShape({groups})` and `group: groups.basics` on a property; a misspelled key is a type error. Each group gets an IRI under its shape's IRI (`{shape IRI}.{key}`; a group key may not be an accessor of the same shape), and shape sync and `shapesToTurtle` write it as a `sh:PropertyGroup` (`rdfs:label`, `sh:order` as `xsd:decimal`, `rdfs:comment`, `core:displayHidden`) the shape owns through the new `core:propertyGroup`; its property shapes name it as `sh:group`. A property of a sub-shape may name a group its shape or a super-shape declares (the group keeps its super-shape's IRI), and an override stays in its inherited property's group unless it names another; a group neither declares is refused when the shape registers and when it is written. `NodeShapeData.groups` holds the groups, and the metamodel reads them back (`NodeShape.groups`, `PropertyGroup.displayHidden`).

Breaking for the few who used it: `group:` on a property no longer takes an IRI or node reference, only a declared group.

`sh:order` of a property shape is written as `xsd:decimal`, as SHACL has it. `SHAPE_HASH_VERSION` is 5, so the next sync rewrites every stored shape once.
