# Cases of the `shapes` layer

Generated from core by `npm run contract:update`; do not edit. 182 cases. The JSON is indented here for reading; the exact bytes are the `wire` strings of `cases/`.

- [`registry.lookup`](#registrylookup) Registered shapes: all of them, and one by its IRI (6)
- [`registry.inheritance`](#registryinheritance) Super-shapes and sub-shapes (9)
- [`registry.target-class`](#registrytarget-class) Target classes and the shapes for a class (8)
- [`registry.properties`](#registryproperties) The properties of a shape (8)
- [`registry.packages`](#registrypackages) Shapes by package (6)
- [`turtle.shapes`](#turtleshapes) One shape as Turtle, for every fixture shape (25)
- [`turtle.options`](#turtleoptions) Several shapes, prefixes, and what is refused (18)
- [`turtle.single-owner`](#turtlesingle-owner) The generated single-owner constraints as Turtle (6)
- [`turtle.packages`](#turtlepackages) The shapes of a package as Turtle (5)
- [`shape-hash.values`](#shape-hashvalues) The canonical text of create data, by kind of value (11)
- [`shape-hash.shapes`](#shape-hashshapes) The hash of every fixture shape a sync accepts (34)
- [`shape-sync.data`](#shape-syncdata) What a sync writes for every fixture shape (11)
- [`shape-sync.one`](#shape-syncone) Syncing one shape (8)
- [`shape-sync.all`](#shape-syncall) Syncing every registered shape (7)
- [`shape-sync.orphans`](#shape-syncorphans) Removing stored shapes without code (6)
- [`shape-sync.failures`](#shape-syncfailures) What a sync refuses, and a store that fails (14)

## registry.lookup

Registered shapes: all of them, and one by its IRI.

#### `registry.lookup/all`

Every registered shape, in order of registration.

```ts
getAllNodeShapes()
```

```json
[
  "https://linked.cm/shape/core/Shape",
  "https://linked.cm/shape/core/NodeShape",
  "https://linked.cm/shape/core/PropertyShape",
  "https://linked.cm/shape/core/List",
  "https://linked.cm/shape/core/PathNode",
  "https://linked.cm/shape/core/PathList",
  "https://linked.cm/shape/core/PropertyGroup",
  "https://linked.cm/shape/core/OntologySync",
  "https://linked.cm/shape/core/NamedGraph",
  "https://linked.cm/shape/core/OntologyGraph",
  "https://linked.cm/shape/core/ShapesGraph",
  "https://linked.cm/shape/core/ComponentsGraph",
  "https://linked.cm/shape/core/DraftGraph",
  "https://linked.cm/shape/core/Person",
  "https://linked.cm/shape/core/Employee",
  "https://linked.cm/shape/core/Pet",
  "https://linked.cm/shape/core/Dog",
  "https://linked.cm/shape/core/Metric",
  "https://linked.cm/shape/field-notes/Topic",
  "https://linked.cm/shape/field-notes/Section",
  "https://linked.cm/shape/field-notes/Entry",
  "https://linked.cm/shape/field-notes/Article",
  "https://linked.cm/shape/field-notes/PressRelease",
  "https://linked.cm/shape/field-notes/Route",
  "https://acme.example.org/shape/acme-inventory/Part",
  "https://linked.cm/shape/field-notes/SubTopic",
  "https://linked.cm/shape/field-notes/IndexCard",
  "https://linked.cm/shape/field-notes/Trail",
  "https://linked.cm/shape/field-notes/Specimen",
  "https://acme.example.org/shape/acme-inventory/Crate"
]
```

#### `registry.lookup/all-classes`

Every registered shape class, in the same order.

```ts
getAllShapeClasses()
```

```json
[
  "https://linked.cm/shape/core/Shape",
  "https://linked.cm/shape/core/NodeShape",
  "https://linked.cm/shape/core/PropertyShape",
  "https://linked.cm/shape/core/List",
  "https://linked.cm/shape/core/PathNode",
  "https://linked.cm/shape/core/PathList",
  "https://linked.cm/shape/core/PropertyGroup",
  "https://linked.cm/shape/core/OntologySync",
  "https://linked.cm/shape/core/NamedGraph",
  "https://linked.cm/shape/core/OntologyGraph",
  "https://linked.cm/shape/core/ShapesGraph",
  "https://linked.cm/shape/core/ComponentsGraph",
  "https://linked.cm/shape/core/DraftGraph",
  "https://linked.cm/shape/core/Person",
  "https://linked.cm/shape/core/Employee",
  "https://linked.cm/shape/core/Pet",
  "https://linked.cm/shape/core/Dog",
  "https://linked.cm/shape/core/Metric",
  "https://linked.cm/shape/field-notes/Topic",
  "https://linked.cm/shape/field-notes/Section",
  "https://linked.cm/shape/field-notes/Entry",
  "https://linked.cm/shape/field-notes/Article",
  "https://linked.cm/shape/field-notes/PressRelease",
  "https://linked.cm/shape/field-notes/Route",
  "https://acme.example.org/shape/acme-inventory/Part",
  "https://linked.cm/shape/field-notes/SubTopic",
  "https://linked.cm/shape/field-notes/IndexCard",
  "https://linked.cm/shape/field-notes/Trail",
  "https://linked.cm/shape/field-notes/Specimen",
  "https://acme.example.org/shape/acme-inventory/Crate"
]
```

#### `registry.lookup/by-iri`

A shape by its IRI.

```ts
getNodeShape(getNodeShapeUri(FIELD_PACKAGE, 'Topic'))
```

```json
"https://linked.cm/shape/field-notes/Topic"
```

#### `registry.lookup/class-by-iri`

A shape class by its IRI.

```ts
getShapeClass('https://linked.cm/shape/field-notes/PressRelease')
```

```json
"https://linked.cm/shape/field-notes/PressRelease"
```

#### `registry.lookup/by-reference`

A shape by a reference.

```ts
getNodeShape({id: 'https://acme.example.org/shape/acme-inventory/Part'})
```

```json
"https://acme.example.org/shape/acme-inventory/Part"
```

#### `registry.lookup/unknown`

An IRI no shape has.

```ts
getNodeShape('https://linked.cm/shape/field-notes/Nothing')
```

```json
null
```

## registry.inheritance

Super-shapes and sub-shapes.

#### `registry.inheritance/super`

Super-shapes, nearest first, the root last.

```ts
getSuperShapes(PressReleaseShape)
```

```json
[
  "https://linked.cm/shape/field-notes/Article",
  "https://linked.cm/shape/field-notes/Entry",
  "https://linked.cm/shape/core/Shape"
]
```

#### `registry.inheritance/super-one`

A shape whose parent is the root.

```ts
getSuperShapes(Topic)
```

```json
[
  "https://linked.cm/shape/core/Shape"
]
```

#### `registry.inheritance/super-root`

The root itself.

```ts
getSuperShapes(Shape)
```

```json
[]
```

#### `registry.inheritance/sub`

Sub-shapes of every level, the nearest level first.

```ts
getSubShapes(Entry)
```

```json
[
  "https://linked.cm/shape/field-notes/Article",
  "https://linked.cm/shape/field-notes/PressRelease"
]
```

#### `registry.inheritance/sub-direct`

One level.

```ts
[getSubShapes(Person), getSubShapes(Pet)]
```

```json
[
  [
    "https://linked.cm/shape/core/Employee"
  ],
  [
    "https://linked.cm/shape/core/Dog"
  ]
]
```

#### `registry.inheritance/sub-none`

A shape without sub-shapes.

```ts
getSubShapes(Dog)
```

```json
[]
```

#### `registry.inheritance/sub-root`

The root: core records no parent for shapes directly below it.

```ts
getSubShapes(Shape)
```

```json
[]
```

#### `registry.inheritance/is-sub`

A sub-shape at any distance.

```ts
[
  isSubShapeOf(PressReleaseShape, Entry),
  isSubShapeOf(PressReleaseShape, Article),
  isSubShapeOf(Topic, Shape),
]
```

```json
[
  true,
  true,
  true
]
```

#### `registry.inheritance/is-not-sub`

Itself, the other way round, unrelated.

```ts
[
  isSubShapeOf(Entry, Entry),
  isSubShapeOf(Entry, Article),
  isSubShapeOf(Topic, SubTopic),
]
```

```json
[
  false,
  false,
  false
]
```

## registry.target-class

Target classes and the shapes for a class.

#### `registry.target-class/own`

The target class of a shape.

```ts
getTargetClassId(Article)
```

```json
"https://example.org/field/Article"
```

#### `registry.target-class/inherited`

Taken from the parent.

```ts
getTargetClassId(SubTopic)
```

```json
"https://example.org/field/Topic"
```

#### `registry.target-class/none`

No target class at any level.

```ts
[getTargetClassId(Crate), getTargetClassId(Shape)]
```

```json
[
  null,
  null
]
```

#### `registry.target-class/one`

The shape for a class.

```ts
getShapesForTargetClass(field('Article').id)
```

```json
[
  "https://linked.cm/shape/field-notes/Article"
]
```

#### `registry.target-class/several`

Unrelated shapes of one class, by IRI.

```ts
getShapesForTargetClass(field('Trail').id)
```

```json
[
  "https://linked.cm/shape/field-notes/IndexCard",
  "https://linked.cm/shape/field-notes/Trail"
]
```

#### `registry.target-class/sub-shape-left-out`

A sub-shape of another shape for the class is left out.

```ts
getShapesForTargetClass(field('Topic').id)
```

```json
[
  "https://linked.cm/shape/field-notes/Topic"
]
```

#### `registry.target-class/sub-shape-class`

A class only a sub-shape has.

```ts
getShapesForTargetClass(field('PressRelease').id)
```

```json
[
  "https://linked.cm/shape/field-notes/PressRelease"
]
```

#### `registry.target-class/unknown`

A class no shape has.

```ts
getShapesForTargetClass(field('Nothing').id)
```

```json
[]
```

## registry.properties

The properties of a shape.

#### `registry.properties/own`

Its own, in declaration order.

```ts
getPropertyShapes(PressReleaseShape.shape)
```

```json
[
  "https://linked.cm/shape/field-notes/PressRelease.title",
  "https://linked.cm/shape/field-notes/PressRelease.contacts",
  "https://linked.cm/shape/field-notes/PressRelease.legacyId"
]
```

#### `registry.properties/all`

With those of its ancestors, nearest first; an overridden one stays in the list.

```ts
getPropertyShapes(PressReleaseShape.shape, true)
```

```json
[
  "https://linked.cm/shape/field-notes/PressRelease.title",
  "https://linked.cm/shape/field-notes/PressRelease.contacts",
  "https://linked.cm/shape/field-notes/PressRelease.legacyId",
  "https://linked.cm/shape/field-notes/Article.title",
  "https://linked.cm/shape/field-notes/Article.status",
  "https://linked.cm/shape/field-notes/Article.rating",
  "https://linked.cm/shape/field-notes/Article.wordCount",
  "https://linked.cm/shape/field-notes/Article.tags",
  "https://linked.cm/shape/field-notes/Article.published",
  "https://linked.cm/shape/field-notes/Article.publishedOn",
  "https://linked.cm/shape/field-notes/Article.updatedAt",
  "https://linked.cm/shape/field-notes/Article.embargo",
  "https://linked.cm/shape/field-notes/Article.author",
  "https://linked.cm/shape/field-notes/Article.sections",
  "https://linked.cm/shape/field-notes/Article.related",
  "https://linked.cm/shape/field-notes/Article.topics",
  "https://linked.cm/shape/field-notes/Article.mainTopic",
  "https://linked.cm/shape/field-notes/Article.license",
  "https://linked.cm/shape/field-notes/Article.publisher",
  "https://linked.cm/shape/field-notes/Article.sources",
  "https://linked.cm/shape/field-notes/Article.location",
  "https://linked.cm/shape/field-notes/Article.extra",
  "https://linked.cm/shape/field-notes/Article.keywords",
  "https://linked.cm/shape/field-notes/Article.contributors",
  "https://linked.cm/shape/field-notes/Article.references",
  "https://linked.cm/shape/field-notes/Entry.code",
  "https://linked.cm/shape/field-notes/Entry.createdAt",
  "https://linked.cm/shape/field-notes/Entry.remarks",
  "https://linked.cm/shape/field-notes/Entry.legacyId",
  "https://linked.cm/shape/core/Shape.label",
  "https://linked.cm/shape/core/Shape.type"
]
```

#### `registry.properties/unique`

Each label once, the nearest wins.

```ts
getUniquePropertyShapes(PressReleaseShape.shape)
```

```json
[
  "https://linked.cm/shape/field-notes/PressRelease.title",
  "https://linked.cm/shape/field-notes/PressRelease.contacts",
  "https://linked.cm/shape/field-notes/PressRelease.legacyId",
  "https://linked.cm/shape/field-notes/Article.status",
  "https://linked.cm/shape/field-notes/Article.rating",
  "https://linked.cm/shape/field-notes/Article.wordCount",
  "https://linked.cm/shape/field-notes/Article.tags",
  "https://linked.cm/shape/field-notes/Article.published",
  "https://linked.cm/shape/field-notes/Article.publishedOn",
  "https://linked.cm/shape/field-notes/Article.updatedAt",
  "https://linked.cm/shape/field-notes/Article.embargo",
  "https://linked.cm/shape/field-notes/Article.author",
  "https://linked.cm/shape/field-notes/Article.sections",
  "https://linked.cm/shape/field-notes/Article.related",
  "https://linked.cm/shape/field-notes/Article.topics",
  "https://linked.cm/shape/field-notes/Article.mainTopic",
  "https://linked.cm/shape/field-notes/Article.license",
  "https://linked.cm/shape/field-notes/Article.publisher",
  "https://linked.cm/shape/field-notes/Article.sources",
  "https://linked.cm/shape/field-notes/Article.location",
  "https://linked.cm/shape/field-notes/Article.extra",
  "https://linked.cm/shape/field-notes/Article.keywords",
  "https://linked.cm/shape/field-notes/Article.contributors",
  "https://linked.cm/shape/field-notes/Article.references",
  "https://linked.cm/shape/field-notes/Entry.code",
  "https://linked.cm/shape/field-notes/Entry.createdAt",
  "https://linked.cm/shape/field-notes/Entry.remarks",
  "https://linked.cm/shape/core/Shape.label",
  "https://linked.cm/shape/core/Shape.type"
]
```

#### `registry.properties/unique-employee`

Each label once, on a shape that narrows.

```ts
getUniquePropertyShapes(Employee.shape)
```

```json
[
  "https://linked.cm/shape/core/Employee.name",
  "https://linked.cm/shape/core/Employee.bestFriend",
  "https://linked.cm/shape/core/Employee.department",
  "https://linked.cm/shape/core/Person.hobby",
  "https://linked.cm/shape/core/Person.nickNames",
  "https://linked.cm/shape/core/Person.birthDate",
  "https://linked.cm/shape/core/Person.isRealPerson",
  "https://linked.cm/shape/core/Person.friends",
  "https://linked.cm/shape/core/Person.pets",
  "https://linked.cm/shape/core/Person.firstPet",
  "https://linked.cm/shape/core/Person.pluralTestProp",
  "https://linked.cm/shape/core/Shape.label",
  "https://linked.cm/shape/core/Shape.type"
]
```

#### `registry.properties/root`

Those of the root.

```ts
getPropertyShapes(Shape.shape)
```

```json
[
  "https://linked.cm/shape/core/Shape.label",
  "https://linked.cm/shape/core/Shape.type"
]
```

#### `registry.properties/by-label`

One by its label: own, inherited, of the root, unknown.

```ts
[
  getPropertyShape(Article.shape, 'title'),
  getPropertyShape(Article.shape, 'code'),
  getPropertyShape(Article.shape, 'label'),
  getPropertyShape(Article.shape, 'nothing'),
]
```

```json
[
  "https://linked.cm/shape/field-notes/Article.title",
  "https://linked.cm/shape/field-notes/Entry.code",
  "https://linked.cm/shape/core/Shape.label",
  null
]
```

#### `registry.properties/by-label-own`

One by its label, among its own only.

```ts
[
  getPropertyShape(Article.shape, 'title', false),
  getPropertyShape(Article.shape, 'code', false),
]
```

```json
[
  "https://linked.cm/shape/field-notes/Article.title",
  null
]
```

#### `registry.properties/metamodel`

The properties core writes shapes with.

```ts
[
  getPropertyShapes(NodeShape.shape),
  getPropertyShapes(PropertyShape.shape),
]
```

```json
[
  [
    "https://linked.cm/shape/core/NodeShape.properties",
    "https://linked.cm/shape/core/NodeShape.description",
    "https://linked.cm/shape/core/NodeShape.type",
    "https://linked.cm/shape/core/NodeShape.targetClass",
    "https://linked.cm/shape/core/NodeShape.targetNode",
    "https://linked.cm/shape/core/NodeShape.extends",
    "https://linked.cm/shape/core/NodeShape.closed",
    "https://linked.cm/shape/core/NodeShape.ignoredProperties",
    "https://linked.cm/shape/core/NodeShape.dependent",
    "https://linked.cm/shape/core/NodeShape.sharedTargetClass",
    "https://linked.cm/shape/core/NodeShape.targetObjectsOf",
    "https://linked.cm/shape/core/NodeShape.generated",
    "https://linked.cm/shape/core/NodeShape.generatedShapes",
    "https://linked.cm/shape/core/NodeShape.shapeHash",
    "https://linked.cm/shape/core/NodeShape.class",
    "https://linked.cm/shape/core/NodeShape.orShapes",
    "https://linked.cm/shape/core/NodeShape.name",
    "https://linked.cm/shape/core/NodeShape.targetSubjectsOf",
    "https://linked.cm/shape/core/NodeShape.deactivated",
    "https://linked.cm/shape/core/NodeShape.message",
    "https://linked.cm/shape/core/NodeShape.severity",
    "https://linked.cm/shape/core/NodeShape.andShapes",
    "https://linked.cm/shape/core/NodeShape.xoneShapes",
    "https://linked.cm/shape/core/NodeShape.notShape"
  ],
  [
    "https://linked.cm/shape/core/PropertyShape.path",
    "https://linked.cm/shape/core/PropertyShape.valueShape",
    "https://linked.cm/shape/core/PropertyShape.nodeKind",
    "https://linked.cm/shape/core/PropertyShape.datatype",
    "https://linked.cm/shape/core/PropertyShape.maxCount",
    "https://linked.cm/shape/core/PropertyShape.minCount",
    "https://linked.cm/shape/core/PropertyShape.name",
    "https://linked.cm/shape/core/PropertyShape.description",
    "https://linked.cm/shape/core/PropertyShape.class",
    "https://linked.cm/shape/core/PropertyShape.in",
    "https://linked.cm/shape/core/PropertyShape.equalsConstraint",
    "https://linked.cm/shape/core/PropertyShape.disjoint",
    "https://linked.cm/shape/core/PropertyShape.lessThan",
    "https://linked.cm/shape/core/PropertyShape.lessThanOrEquals",
    "https://linked.cm/shape/core/PropertyShape.hasValue",
    "https://linked.cm/shape/core/PropertyShape.defaultValue",
    "https://linked.cm/shape/core/PropertyShape.minInclusive",
    "https://linked.cm/shape/core/PropertyShape.maxInclusive",
    "https://linked.cm/shape/core/PropertyShape.minExclusive",
    "https://linked.cm/shape/core/PropertyShape.maxExclusive",
    "https://linked.cm/shape/core/PropertyShape.minLength",
    "https://linked.cm/shape/core/PropertyShape.maxLength",
    "https://linked.cm/shape/core/PropertyShape.pattern",
    "https://linked.cm/shape/core/PropertyShape.order",
    "https://linked.cm/shape/core/PropertyShape.group",
    "https://linked.cm/shape/core/PropertyShape.displayRank",
    "https://linked.cm/shape/core/PropertyShape.displayHidden",
    "https://linked.cm/shape/core/PropertyShape.contains",
    "https://linked.cm/shape/core/PropertyShape.qualifiedValueShape",
    "https://linked.cm/shape/core/PropertyShape.qualifiedMaxCount",
    "https://linked.cm/shape/core/PropertyShape.deactivated",
    "https://linked.cm/shape/core/PropertyShape.message",
    "https://linked.cm/shape/core/PropertyShape.severity",
    "https://linked.cm/shape/core/PropertyShape.flags",
    "https://linked.cm/shape/core/PropertyShape.languageIn",
    "https://linked.cm/shape/core/PropertyShape.uniqueLang",
    "https://linked.cm/shape/core/PropertyShape.qualifiedMinCount",
    "https://linked.cm/shape/core/PropertyShape.properties"
  ]
]
```

## registry.packages

Shapes by package.

#### `registry.packages/names`

The packages with shapes, by name.

```ts
packagesWithShapes()
```

```json
[
  "@_linked/core",
  "@example/Field_Notes",
  "acme.inventory"
]
```

#### `registry.packages/shapes`

The shapes of a package, by IRI.

```ts
packageShapes(FIELD_PACKAGE)
```

```json
[
  "https://linked.cm/shape/field-notes/Article",
  "https://linked.cm/shape/field-notes/Entry",
  "https://linked.cm/shape/field-notes/IndexCard",
  "https://linked.cm/shape/field-notes/PressRelease",
  "https://linked.cm/shape/field-notes/Route",
  "https://linked.cm/shape/field-notes/Section",
  "https://linked.cm/shape/field-notes/Specimen",
  "https://linked.cm/shape/field-notes/SubTopic",
  "https://linked.cm/shape/field-notes/Topic",
  "https://linked.cm/shape/field-notes/Trail"
]
```

#### `registry.packages/base-uri`

Of a package with a root of its own.

```ts
packageShapes(ACME_PACKAGE)
```

```json
[
  "https://acme.example.org/shape/acme-inventory/Crate",
  "https://acme.example.org/shape/acme-inventory/Part"
]
```

#### `registry.packages/core`

Of core: the built-in shapes only.

```ts
packageShapes('@_linked/core')
```

```json
[
  "https://linked.cm/shape/core/ComponentsGraph",
  "https://linked.cm/shape/core/DraftGraph",
  "https://linked.cm/shape/core/List",
  "https://linked.cm/shape/core/NamedGraph",
  "https://linked.cm/shape/core/NodeShape",
  "https://linked.cm/shape/core/OntologyGraph",
  "https://linked.cm/shape/core/OntologySync",
  "https://linked.cm/shape/core/PathList",
  "https://linked.cm/shape/core/PathNode",
  "https://linked.cm/shape/core/PropertyGroup",
  "https://linked.cm/shape/core/PropertyShape",
  "https://linked.cm/shape/core/Shape",
  "https://linked.cm/shape/core/ShapesGraph"
]
```

The fixtures of `query-fixtures.ts` (`Person`, …) declare themselves in core's package without being built in: core counts them nowhere.

#### `registry.packages/unknown`

Of a package without shapes.

```ts
packageShapes('nothing')
```

```json
[]
```

#### `registry.packages/sub-shape`

A shape keeps the package that declares it.

```ts
packageShapes(FIELD_PACKAGE).includes(Section.shape)
```

```json
true
```

## turtle.shapes

One shape as Turtle, for every fixture shape.

#### `turtle.shapes/Person`

The shape Person.

```ts
shapesToTurtle([Person], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/core/Person>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/core/Person.bestFriend> ;
  sh:property <https://linked.cm/shape/core/Person.birthDate> ;
  sh:property <https://linked.cm/shape/core/Person.firstPet> ;
  sh:property <https://linked.cm/shape/core/Person.friends> ;
  sh:property <https://linked.cm/shape/core/Person.hobby> ;
  sh:property <https://linked.cm/shape/core/Person.isRealPerson> ;
  sh:property <https://linked.cm/shape/core/Person.name> ;
  sh:property <https://linked.cm/shape/core/Person.nickNames> ;
  sh:property <https://linked.cm/shape/core/Person.pets> ;
  sh:property <https://linked.cm/shape/core/Person.pluralTestProp> ;
  sh:targetClass <https://example.org/types/Person> .

<https://linked.cm/shape/core/Person.bestFriend>
  a sh:PropertyShape ;
  rdfs:label "bestFriend" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/Person> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/props/bestFriend> .

<https://linked.cm/shape/core/Person.birthDate>
  a sh:PropertyShape ;
  rdfs:label "birthDate" ;
  sh:datatype xsd:dateTime ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/birthDate> .

<https://linked.cm/shape/core/Person.firstPet>
  a sh:PropertyShape ;
  rdfs:label "firstPet" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/Pet> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/props/hasPet> .

<https://linked.cm/shape/core/Person.friends>
  a sh:PropertyShape ;
  rdfs:label "friends" ;
  sh:node <https://linked.cm/shape/core/Person> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/props/hasFriend> .

<https://linked.cm/shape/core/Person.hobby>
  a sh:PropertyShape ;
  rdfs:label "hobby" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/hobby> .

<https://linked.cm/shape/core/Person.isRealPerson>
  a sh:PropertyShape ;
  rdfs:label "isRealPerson" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/isRealPerson> .

<https://linked.cm/shape/core/Person.name>
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/name> .

<https://linked.cm/shape/core/Person.nickNames>
  a sh:PropertyShape ;
  rdfs:label "nickNames" ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/nickName> .

<https://linked.cm/shape/core/Person.pets>
  a sh:PropertyShape ;
  rdfs:label "pets" ;
  sh:node <https://linked.cm/shape/core/Pet> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/props/hasPet> .

<https://linked.cm/shape/core/Person.pluralTestProp>
  a sh:PropertyShape ;
  rdfs:label "pluralTestProp" ;
  sh:node <https://linked.cm/shape/core/Person> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/props/pluralTestProp> .
```

#### `turtle.shapes/Employee`

The shape Employee.

```ts
shapesToTurtle([Employee], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/core/Employee>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/core/Employee.bestFriend> ;
  sh:property <https://linked.cm/shape/core/Employee.department> ;
  sh:property <https://linked.cm/shape/core/Employee.name> ;
  sh:targetClass <https://example.org/types/Employee> ;
  core:isExtending <https://linked.cm/shape/core/Person> .

<https://linked.cm/shape/core/Employee.bestFriend>
  a sh:PropertyShape ;
  rdfs:label "bestFriend" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/Employee> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/props/bestFriend> .

<https://linked.cm/shape/core/Employee.department>
  a sh:PropertyShape ;
  rdfs:label "department" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/employeeDepartment> .

<https://linked.cm/shape/core/Employee.name>
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/name> .
```

#### `turtle.shapes/Pet`

The shape Pet.

```ts
shapesToTurtle([Pet], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/core/Pet>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/core/Pet.bestFriend> ;
  sh:targetClass <https://example.org/types/Pet> .

<https://linked.cm/shape/core/Pet.bestFriend>
  a sh:PropertyShape ;
  rdfs:label "bestFriend" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/Pet> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/props/bestFriend> .
```

#### `turtle.shapes/Dog`

The shape Dog.

```ts
shapesToTurtle([Dog], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/core/Dog>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/core/Dog.guardDogLevel> ;
  sh:targetClass <https://example.org/types/Dog> ;
  core:isExtending <https://linked.cm/shape/core/Pet> .

<https://linked.cm/shape/core/Dog.guardDogLevel>
  a sh:PropertyShape ;
  rdfs:label "guardDogLevel" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/guardDogLevel> .
```

#### `turtle.shapes/Metric`

The shape Metric.

```ts
shapesToTurtle([Metric], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/core/Metric>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/core/Metric.count> ;
  sh:property <https://linked.cm/shape/core/Metric.joinedOn> ;
  sh:property <https://linked.cm/shape/core/Metric.rating> ;
  sh:property <https://linked.cm/shape/core/Metric.score> ;
  sh:property <https://linked.cm/shape/core/Metric.scores> ;
  sh:property <https://linked.cm/shape/core/Metric.views> ;
  sh:targetClass <https://example.org/types/Metric> .

<https://linked.cm/shape/core/Metric.count>
  a sh:PropertyShape ;
  rdfs:label "count" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/metricCount> .

<https://linked.cm/shape/core/Metric.joinedOn>
  a sh:PropertyShape ;
  rdfs:label "joinedOn" ;
  sh:datatype xsd:date ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/metricJoinedOn> .

<https://linked.cm/shape/core/Metric.rating>
  a sh:PropertyShape ;
  rdfs:label "rating" ;
  sh:datatype xsd:double ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/metricRating> .

<https://linked.cm/shape/core/Metric.score>
  a sh:PropertyShape ;
  rdfs:label "score" ;
  sh:datatype xsd:decimal ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/metricScore> .

<https://linked.cm/shape/core/Metric.scores>
  a sh:PropertyShape ;
  rdfs:label "scores" ;
  sh:datatype xsd:decimal ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/metricScores> .

<https://linked.cm/shape/core/Metric.views>
  a sh:PropertyShape ;
  rdfs:label "views" ;
  sh:datatype xsd:long ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/props/metricViews> .
```

#### `turtle.shapes/Topic`

The shape Topic.

```ts
shapesToTurtle([Topic], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Topic>
  a sh:NodeShape ;
  rdfs:comment "A subject a note is about." ;
  sh:property <https://linked.cm/shape/field-notes/Topic.broader> ;
  sh:property <https://linked.cm/shape/field-notes/Topic.name> ;
  sh:targetClass field:Topic .

<https://linked.cm/shape/field-notes/Topic.broader>
  a sh:PropertyShape ;
  rdfs:label "broader" ;
  sh:node <https://linked.cm/shape/field-notes/Topic> ;
  sh:nodeKind sh:IRI ;
  sh:path field:broader .

<https://linked.cm/shape/field-notes/Topic.name>
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:topicName .
```

#### `turtle.shapes/Section`

The shape Section.

```ts
shapesToTurtle([Section], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Section>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Section.heading> ;
  sh:property <https://linked.cm/shape/field-notes/Section.position> ;
  sh:property <https://linked.cm/shape/field-notes/Section.subsections> ;
  sh:targetClass field:Section ;
  core:dependent "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Section.heading>
  a sh:PropertyShape ;
  rdfs:label "heading" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:heading .

<https://linked.cm/shape/field-notes/Section.position>
  a sh:PropertyShape ;
  rdfs:label "position" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:position .

<https://linked.cm/shape/field-notes/Section.subsections>
  a sh:PropertyShape ;
  rdfs:label "subsections" ;
  sh:node <https://linked.cm/shape/field-notes/Section> ;
  sh:nodeKind sh:IRI ;
  sh:path field:subsection ;
  core:contains "true"^^xsd:boolean .
```

#### `turtle.shapes/Entry`

The shape Entry.

```ts
shapesToTurtle([Entry], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Entry>
  a sh:NodeShape ;
  rdfs:comment "Anything with a code." ;
  sh:property <https://linked.cm/shape/field-notes/Entry.code> ;
  sh:property <https://linked.cm/shape/field-notes/Entry.createdAt> ;
  sh:property <https://linked.cm/shape/field-notes/Entry.legacyId> ;
  sh:property <https://linked.cm/shape/field-notes/Entry.remarks> ;
  sh:targetClass field:Entry ;
  core:sharedTargetClass "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Entry.code>
  a sh:PropertyShape ;
  rdfs:label "code" ;
  sh:datatype xsd:string ;
  sh:description "The code printed on the label." ;
  sh:flags "i" ;
  sh:group field:IdentityGroup ;
  sh:maxCount "1"^^xsd:integer ;
  sh:maxLength "12"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:minLength "4"^^xsd:integer ;
  sh:name "Code" ;
  sh:nodeKind sh:Literal ;
  sh:order "1"^^xsd:integer ;
  sh:path field:code ;
  sh:pattern "^[a-z]{2}-\\d+$" ;
  core:displayRank "1"^^xsd:integer .

<https://linked.cm/shape/field-notes/Entry.createdAt>
  a sh:PropertyShape ;
  rdfs:label "createdAt" ;
  sh:datatype xsd:dateTime ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:createdAt ;
  core:displayHidden "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Entry.legacyId>
  a sh:PropertyShape ;
  rdfs:label "legacyId" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:legacyId .

<https://linked.cm/shape/field-notes/Entry.remarks>
  a sh:PropertyShape ;
  rdfs:label "remarks" ;
  sh:deactivated "true"^^xsd:boolean ;
  sh:nodeKind sh:Literal ;
  sh:path field:remark .
```

#### `turtle.shapes/Article`

The shape Article.

```ts
shapesToTurtle([Article], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Article>
  a sh:NodeShape ;
  sh:closed "true"^^xsd:boolean ;
  sh:ignoredProperties <https://linked.cm/shape/field-notes/Article.ignoredProperties.0> ;
  sh:property <https://linked.cm/shape/field-notes/Article.author> ;
  sh:property <https://linked.cm/shape/field-notes/Article.contributors> ;
  sh:property <https://linked.cm/shape/field-notes/Article.embargo> ;
  sh:property <https://linked.cm/shape/field-notes/Article.extra> ;
  sh:property <https://linked.cm/shape/field-notes/Article.keywords> ;
  sh:property <https://linked.cm/shape/field-notes/Article.license> ;
  sh:property <https://linked.cm/shape/field-notes/Article.location> ;
  sh:property <https://linked.cm/shape/field-notes/Article.mainTopic> ;
  sh:property <https://linked.cm/shape/field-notes/Article.published> ;
  sh:property <https://linked.cm/shape/field-notes/Article.publishedOn> ;
  sh:property <https://linked.cm/shape/field-notes/Article.publisher> ;
  sh:property <https://linked.cm/shape/field-notes/Article.rating> ;
  sh:property <https://linked.cm/shape/field-notes/Article.references> ;
  sh:property <https://linked.cm/shape/field-notes/Article.related> ;
  sh:property <https://linked.cm/shape/field-notes/Article.sections> ;
  sh:property <https://linked.cm/shape/field-notes/Article.sources> ;
  sh:property <https://linked.cm/shape/field-notes/Article.status> ;
  sh:property <https://linked.cm/shape/field-notes/Article.tags> ;
  sh:property <https://linked.cm/shape/field-notes/Article.title> ;
  sh:property <https://linked.cm/shape/field-notes/Article.topics> ;
  sh:property <https://linked.cm/shape/field-notes/Article.updatedAt> ;
  sh:property <https://linked.cm/shape/field-notes/Article.wordCount> ;
  sh:targetClass field:Article ;
  core:isExtending <https://linked.cm/shape/field-notes/Entry> .

<https://linked.cm/shape/field-notes/Article.author>
  a sh:PropertyShape ;
  rdfs:label "author" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/Person> ;
  sh:nodeKind sh:IRI ;
  sh:path field:author .

<https://linked.cm/shape/field-notes/Article.contributors>
  a sh:PropertyShape ;
  rdfs:label "contributors" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/List> ;
  sh:path field:contributor ;
  core:contains "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.embargo>
  a sh:PropertyShape ;
  rdfs:label "embargo" ;
  sh:datatype xsd:time ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:embargo .

<https://linked.cm/shape/field-notes/Article.extra>
  a sh:PropertyShape ;
  rdfs:label "extra" ;
  sh:path field:extra .

<https://linked.cm/shape/field-notes/Article.ignoredProperties.0>
  a rdf:List ;
  rdf:first field:importedFrom ;
  rdf:rest rdf:nil .

<https://linked.cm/shape/field-notes/Article.keywords>
  a sh:PropertyShape ;
  rdfs:label "keywords" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/List> ;
  sh:path field:keyword ;
  core:contains "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.license>
  a sh:PropertyShape ;
  rdfs:label "license" ;
  sh:in <https://linked.cm/shape/field-notes/Article.license.in.0> ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:IRI ;
  sh:path field:license .

<https://linked.cm/shape/field-notes/Article.license.in.0>
  a rdf:List ;
  rdf:first field:CC0 ;
  rdf:rest <https://linked.cm/shape/field-notes/Article.license.in.1> .

<https://linked.cm/shape/field-notes/Article.license.in.1>
  a rdf:List ;
  rdf:first field:CC-BY ;
  rdf:rest rdf:nil .

<https://linked.cm/shape/field-notes/Article.location>
  a sh:PropertyShape ;
  rdfs:label "location" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path field:location .

<https://linked.cm/shape/field-notes/Article.mainTopic>
  a sh:PropertyShape ;
  rdfs:label "mainTopic" ;
  sh:class field:Topic ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:IRI ;
  sh:path field:mainTopic .

<https://linked.cm/shape/field-notes/Article.published>
  a sh:PropertyShape ;
  rdfs:label "published" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:published .

<https://linked.cm/shape/field-notes/Article.publishedOn>
  a sh:PropertyShape ;
  rdfs:label "publishedOn" ;
  sh:datatype xsd:date ;
  sh:lessThan field:expiresAt ;
  sh:lessThanOrEquals field:updatedAt ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:publishedOn .

<https://linked.cm/shape/field-notes/Article.publisher>
  a sh:PropertyShape ;
  rdfs:label "publisher" ;
  sh:hasValue field:FieldPress ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:IRI ;
  sh:path field:publisher .

<https://linked.cm/shape/field-notes/Article.rating>
  a sh:PropertyShape ;
  rdfs:label "rating" ;
  sh:datatype xsd:decimal ;
  sh:maxCount "1"^^xsd:integer ;
  sh:maxInclusive "5"^^xsd:integer ;
  sh:minInclusive "0"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:rating .

<https://linked.cm/shape/field-notes/Article.references>
  a sh:PropertyShape ;
  rdfs:label "references" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/List> ;
  sh:path field:reference ;
  core:contains "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.related>
  a sh:PropertyShape ;
  rdfs:label "related" ;
  sh:node <https://linked.cm/shape/field-notes/Article> ;
  sh:nodeKind sh:IRI ;
  sh:path field:related .

<https://linked.cm/shape/field-notes/Article.sections>
  a sh:PropertyShape ;
  rdfs:label "sections" ;
  sh:node <https://linked.cm/shape/field-notes/Section> ;
  sh:nodeKind sh:IRI ;
  sh:path field:section ;
  core:contains "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.sources>
  a sh:PropertyShape ;
  rdfs:label "sources" ;
  sh:nodeKind sh:IRIOrLiteral ;
  sh:path field:source .

<https://linked.cm/shape/field-notes/Article.status>
  a sh:PropertyShape ;
  rdfs:label "status" ;
  sh:defaultValue "draft" ;
  sh:in <https://linked.cm/shape/field-notes/Article.status.in.0> ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:status .

<https://linked.cm/shape/field-notes/Article.status.in.0>
  a rdf:List ;
  rdf:first "draft" ;
  rdf:rest <https://linked.cm/shape/field-notes/Article.status.in.1> .

<https://linked.cm/shape/field-notes/Article.status.in.1>
  a rdf:List ;
  rdf:first "published" ;
  rdf:rest <https://linked.cm/shape/field-notes/Article.status.in.2> .

<https://linked.cm/shape/field-notes/Article.status.in.2>
  a rdf:List ;
  rdf:first "archived" ;
  rdf:rest rdf:nil .

<https://linked.cm/shape/field-notes/Article.tags>
  a sh:PropertyShape ;
  rdfs:label "tags" ;
  sh:disjoint field:title ;
  sh:nodeKind sh:Literal ;
  sh:path field:tag .

<https://linked.cm/shape/field-notes/Article.title>
  a sh:PropertyShape ;
  rdfs:label "title" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:minLength "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:title .

<https://linked.cm/shape/field-notes/Article.topics>
  a sh:PropertyShape ;
  rdfs:label "topics" ;
  sh:class field:Topic ;
  sh:nodeKind sh:IRI ;
  sh:path field:topic .

<https://linked.cm/shape/field-notes/Article.updatedAt>
  a sh:PropertyShape ;
  rdfs:label "updatedAt" ;
  sh:datatype xsd:dateTime ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:updatedAt .

<https://linked.cm/shape/field-notes/Article.wordCount>
  a sh:PropertyShape ;
  rdfs:label "wordCount" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:maxExclusive "1000000"^^xsd:integer ;
  sh:minExclusive "0"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:wordCount .
```

#### `turtle.shapes/PressRelease`

The shape PressRelease.

```ts
shapesToTurtle([PressReleaseShape], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/PressRelease>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/PressRelease.contacts> ;
  sh:property <https://linked.cm/shape/field-notes/PressRelease.legacyId> ;
  sh:property <https://linked.cm/shape/field-notes/PressRelease.title> ;
  sh:targetClass field:PressRelease ;
  core:isExtending <https://linked.cm/shape/field-notes/Article> .

<https://linked.cm/shape/field-notes/PressRelease.contacts>
  a sh:PropertyShape ;
  rdfs:label "contacts" ;
  sh:datatype xsd:string ;
  sh:maxCount "3"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:contact .

<https://linked.cm/shape/field-notes/PressRelease.legacyId>
  a sh:PropertyShape ;
  rdfs:label "legacyId" ;
  sh:maxCount "0"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:legacyId .

<https://linked.cm/shape/field-notes/PressRelease.title>
  a sh:PropertyShape ;
  rdfs:label "title" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:maxLength "80"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:title .
```

#### `turtle.shapes/Part`

The shape Part.

```ts
shapesToTurtle([Part], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://acme.example.org/shape/acme-inventory/Part>
  a sh:NodeShape ;
  sh:property <https://acme.example.org/shape/acme-inventory/Part.sku> .

<https://acme.example.org/shape/acme-inventory/Part.sku>
  a sh:PropertyShape ;
  rdfs:label "sku" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:sku .
```

#### `turtle.shapes/SubTopic`

The shape SubTopic.

```ts
shapesToTurtle([SubTopic], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/SubTopic>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/SubTopic.scope> ;
  sh:targetClass field:Topic ;
  core:isExtending <https://linked.cm/shape/field-notes/Topic> .

<https://linked.cm/shape/field-notes/SubTopic.scope>
  a sh:PropertyShape ;
  rdfs:label "scope" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:scope .
```

#### `turtle.shapes/IndexCard`

The shape IndexCard.

```ts
shapesToTurtle([IndexCard], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/IndexCard>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/IndexCard.heading> ;
  sh:targetClass field:Trail .

<https://linked.cm/shape/field-notes/IndexCard.heading>
  a sh:PropertyShape ;
  rdfs:label "heading" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:heading .
```

#### `turtle.shapes/Trail`

The shape Trail.

```ts
shapesToTurtle([Trail], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Trail>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Trail.alternative> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.grouped> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.iri> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.oneOrMore> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.prefixed> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.previous> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.sequence> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.sequenceList> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.single> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.stops> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.structured> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.zeroOrMore> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.zeroOrOne> ;
  sh:targetClass field:Trail .

<https://linked.cm/shape/field-notes/Trail.alternative>
  a sh:PropertyShape ;
  rdfs:label "alternative" ;
  sh:nodeKind sh:Literal ;
  sh:path [ sh:alternativePath ( field:a ( field:b field:c ) ) ] .

<https://linked.cm/shape/field-notes/Trail.grouped>
  a sh:PropertyShape ;
  rdfs:label "grouped" ;
  sh:nodeKind sh:Literal ;
  sh:path ( [ sh:alternativePath ( field:a [ sh:inversePath field:b ] ) ] [ sh:oneOrMorePath field:c ] ) .

<https://linked.cm/shape/field-notes/Trail.iri>
  a sh:PropertyShape ;
  rdfs:label "iri" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:iri .

<https://linked.cm/shape/field-notes/Trail.oneOrMore>
  a sh:PropertyShape ;
  rdfs:label "oneOrMore" ;
  sh:node <https://linked.cm/shape/field-notes/Trail> ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:oneOrMorePath field:next ] .

<https://linked.cm/shape/field-notes/Trail.prefixed>
  a sh:PropertyShape ;
  rdfs:label "prefixed" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:prefixed .

<https://linked.cm/shape/field-notes/Trail.previous>
  a sh:PropertyShape ;
  rdfs:label "previous" ;
  sh:node <https://linked.cm/shape/field-notes/Trail> ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:inversePath field:next ] .

<https://linked.cm/shape/field-notes/Trail.sequence>
  a sh:PropertyShape ;
  rdfs:label "sequence" ;
  sh:nodeKind sh:Literal ;
  sh:path ( field:a field:b ) .

<https://linked.cm/shape/field-notes/Trail.sequenceList>
  a sh:PropertyShape ;
  rdfs:label "sequenceList" ;
  sh:nodeKind sh:Literal ;
  sh:path ( field:a field:b field:c ) .

<https://linked.cm/shape/field-notes/Trail.single>
  a sh:PropertyShape ;
  rdfs:label "single" ;
  sh:equals field:iri ;
  sh:nodeKind sh:Literal ;
  sh:path field:single .

<https://linked.cm/shape/field-notes/Trail.stops>
  a sh:PropertyShape ;
  rdfs:label "stops" ;
  sh:node <https://linked.cm/shape/field-notes/Trail> ;
  sh:nodeKind sh:IRI ;
  sh:path ( field:stage field:stop ) ;
  core:contains "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Trail.structured>
  a sh:PropertyShape ;
  rdfs:label "structured" ;
  sh:nodeKind sh:Literal ;
  sh:path [ sh:alternativePath ( [ sh:inversePath field:a ] [ sh:zeroOrOnePath ( field:b field:c ) ] ) ] .

<https://linked.cm/shape/field-notes/Trail.zeroOrMore>
  a sh:PropertyShape ;
  rdfs:label "zeroOrMore" ;
  sh:node <https://linked.cm/shape/field-notes/Trail> ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:zeroOrMorePath field:next ] .

<https://linked.cm/shape/field-notes/Trail.zeroOrOne>
  a sh:PropertyShape ;
  rdfs:label "zeroOrOne" ;
  sh:node <https://linked.cm/shape/field-notes/Trail> ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:zeroOrOnePath field:next ] .
```

#### `turtle.shapes/Specimen`

The shape Specimen.

```ts
shapesToTurtle([Specimen], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Specimen>
  a sh:NodeShape ;
  rdfs:comment "Line one.\nA \"quoted\" word, a back\\slash, a\ttab: é ☕ 🎉" ;
  sh:property <https://linked.cm/shape/field-notes/Specimen.active> ;
  sh:property <https://linked.cm/shape/field-notes/Specimen.amount> ;
  sh:property <https://linked.cm/shape/field-notes/Specimen.awkward> ;
  sh:property <https://linked.cm/shape/field-notes/Specimen.code> ;
  sh:property <https://linked.cm/shape/field-notes/Specimen.habitats> ;
  sh:property <https://linked.cm/shape/field-notes/Specimen.levels> ;
  sh:property <https://linked.cm/shape/field-notes/Specimen.marks> ;
  sh:property <https://linked.cm/shape/field-notes/Specimen.opensAt> ;
  sh:property <https://linked.cm/shape/field-notes/Specimen.seenOn> ;
  sh:targetClass field:Specimen .

<https://linked.cm/shape/field-notes/Specimen.active>
  a sh:PropertyShape ;
  rdfs:label "active" ;
  sh:datatype xsd:boolean ;
  sh:defaultValue "false"^^xsd:boolean ;
  sh:hasValue "true"^^xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:active .

<https://linked.cm/shape/field-notes/Specimen.amount>
  a sh:PropertyShape ;
  rdfs:label "amount" ;
  sh:datatype xsd:decimal ;
  sh:defaultValue "1e-7"^^xsd:double ;
  sh:maxExclusive "1e+21"^^xsd:integer ;
  sh:minInclusive "-0.5"^^xsd:double ;
  sh:nodeKind sh:Literal ;
  sh:path field:amount .

<https://linked.cm/shape/field-notes/Specimen.awkward>
  a sh:PropertyShape ;
  rdfs:label "awkward" ;
  sh:defaultValue field: ;
  sh:hasValue <https://example.org/field/ends-with.> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/field/a/b> .

<https://linked.cm/shape/field-notes/Specimen.code>
  a sh:PropertyShape ;
  rdfs:label "code" ;
  sh:nodeKind sh:Literal ;
  sh:order "0"^^xsd:integer ;
  sh:path field:code ;
  sh:pattern "^\\d+\\/\"[\\\\w]\"$" ;
  core:displayHidden "false"^^xsd:boolean ;
  core:displayRank "2"^^xsd:integer .

<https://linked.cm/shape/field-notes/Specimen.habitats>
  a sh:PropertyShape ;
  rdfs:label "habitats" ;
  sh:class field:Habitat ;
  sh:minCount "0"^^xsd:integer ;
  sh:nodeKind sh:BlankNode ;
  sh:path field:habitat .

<https://linked.cm/shape/field-notes/Specimen.levels>
  a sh:PropertyShape ;
  rdfs:label "levels" ;
  sh:datatype xsd:integer ;
  sh:hasValue "3"^^xsd:integer ;
  sh:in <https://linked.cm/shape/field-notes/Specimen.levels.in.0> ;
  sh:nodeKind sh:Literal ;
  sh:path field:level .

<https://linked.cm/shape/field-notes/Specimen.levels.in.0>
  a rdf:List ;
  rdf:first "3"^^xsd:integer ;
  rdf:rest <https://linked.cm/shape/field-notes/Specimen.levels.in.1> .

<https://linked.cm/shape/field-notes/Specimen.levels.in.1>
  a rdf:List ;
  rdf:first "1"^^xsd:integer ;
  rdf:rest <https://linked.cm/shape/field-notes/Specimen.levels.in.2> .

<https://linked.cm/shape/field-notes/Specimen.levels.in.2>
  a rdf:List ;
  rdf:first "2.5"^^xsd:double ;
  rdf:rest rdf:nil .

<https://linked.cm/shape/field-notes/Specimen.marks>
  a sh:PropertyShape ;
  rdfs:label "marks" ;
  sh:in <https://linked.cm/shape/field-notes/Specimen.marks.in.0> ;
  sh:nodeKind sh:Literal ;
  sh:path field:mark .

<https://linked.cm/shape/field-notes/Specimen.marks.in.0>
  a rdf:List ;
  rdf:first "b" ;
  rdf:rest <https://linked.cm/shape/field-notes/Specimen.marks.in.1> .

<https://linked.cm/shape/field-notes/Specimen.marks.in.1>
  a rdf:List ;
  rdf:first "a" ;
  rdf:rest <https://linked.cm/shape/field-notes/Specimen.marks.in.2> .

<https://linked.cm/shape/field-notes/Specimen.marks.in.2>
  a rdf:List ;
  rdf:first "b" ;
  rdf:rest <https://linked.cm/shape/field-notes/Specimen.marks.in.3> .

<https://linked.cm/shape/field-notes/Specimen.marks.in.3>
  a rdf:List ;
  rdf:first "" ;
  rdf:rest <https://linked.cm/shape/field-notes/Specimen.marks.in.4> .

<https://linked.cm/shape/field-notes/Specimen.marks.in.4>
  a rdf:List ;
  rdf:first field:Mark ;
  rdf:rest <https://linked.cm/shape/field-notes/Specimen.marks.in.5> .

<https://linked.cm/shape/field-notes/Specimen.marks.in.5>
  a rdf:List ;
  rdf:first "true"^^xsd:boolean ;
  rdf:rest rdf:nil .

<https://linked.cm/shape/field-notes/Specimen.opensAt>
  a sh:PropertyShape ;
  rdfs:label "opensAt" ;
  sh:datatype xsd:time ;
  sh:defaultValue "09:30:00" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:opensAt .

<https://linked.cm/shape/field-notes/Specimen.seenOn>
  a sh:PropertyShape ;
  rdfs:label "seenOn" ;
  sh:datatype xsd:date ;
  sh:defaultValue "2024-02-29T00:00:00.000Z"^^xsd:dateTime ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:seenOn .
```

#### `turtle.shapes/Crate`

The shape Crate.

```ts
shapesToTurtle([Crate], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://acme.example.org/shape/acme-inventory/Crate>
  a sh:NodeShape ;
  sh:property <https://acme.example.org/shape/acme-inventory/Crate.lids> .

<https://acme.example.org/shape/acme-inventory/Crate.lids>
  a sh:PropertyShape ;
  rdfs:label "lids" ;
  sh:node <https://acme.example.org/shape/acme-inventory/Crate> ;
  sh:nodeKind sh:IRI ;
  sh:path field:lid ;
  core:contains "true"^^xsd:boolean .
```

#### `turtle.shapes/Extended`

A shape given as data, with the metadata no decorator sets.

```ts
shapesToTurtle([fromWire(Extended)], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Extended>
  a sh:NodeShape ;
  sh:and <https://linked.cm/shape/field-notes/Extended.and.0> ;
  sh:closed "false"^^xsd:boolean ;
  sh:deactivated "false"^^xsd:boolean ;
  sh:message "Not an extended entry" ;
  sh:message "Zie de \"regels\"" ;
  sh:name "Extended entry" ;
  sh:not <https://linked.cm/shape/field-notes/Route> ;
  sh:property <https://linked.cm/shape/field-notes/Extended.nothing> ;
  sh:property <https://linked.cm/shape/field-notes/Extended.summary> ;
  sh:severity sh:Warning ;
  sh:targetClass field:Extended ;
  sh:targetSubjectsOf field:code ;
  sh:targetSubjectsOf field:extends ;
  sh:xone <https://linked.cm/shape/field-notes/Extended.xone.0> ;
  core:dependent "true"^^xsd:boolean ;
  core:isExtending <https://linked.cm/shape/field-notes/Entry> ;
  core:sharedTargetClass "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Extended.and.0>
  a rdf:List ;
  rdf:first <https://linked.cm/shape/field-notes/Topic> ;
  rdf:rest <https://linked.cm/shape/field-notes/Extended.and.1> .

<https://linked.cm/shape/field-notes/Extended.and.1>
  a rdf:List ;
  rdf:first <https://linked.cm/shape/field-notes/Entry> ;
  rdf:rest rdf:nil .

<https://linked.cm/shape/field-notes/Extended.nothing>
  a sh:PropertyShape ;
  rdfs:label "nothing" ;
  sh:in rdf:nil ;
  sh:languageIn rdf:nil ;
  sh:path field:nothing .

<https://linked.cm/shape/field-notes/Extended.summary>
  a sh:PropertyShape ;
  rdfs:label "summary" ;
  sh:deactivated "true"^^xsd:boolean ;
  sh:flags "i" ;
  sh:languageIn <https://linked.cm/shape/field-notes/Extended.summary.languageIn.0> ;
  sh:message "No summary" ;
  sh:minCount "0"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:summary ;
  sh:pattern "^\\S" ;
  sh:property <https://linked.cm/shape/field-notes/Entry.code> ;
  sh:qualifiedMinCount "1"^^xsd:integer ;
  sh:severity sh:Info ;
  sh:uniqueLang "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Extended.summary.languageIn.0>
  a rdf:List ;
  rdf:first "nl" ;
  rdf:rest <https://linked.cm/shape/field-notes/Extended.summary.languageIn.1> .

<https://linked.cm/shape/field-notes/Extended.summary.languageIn.1>
  a rdf:List ;
  rdf:first "en-GB" ;
  rdf:rest rdf:nil .

<https://linked.cm/shape/field-notes/Extended.xone.0>
  a rdf:List ;
  rdf:first <https://linked.cm/shape/field-notes/Section> ;
  rdf:rest rdf:nil .
```

#### `turtle.shapes/Sparse`

A shape given as data, with empty texts, empty lists, false marks and noughts.

```ts
shapesToTurtle([fromWire(Sparse)], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Sparse>
  a sh:NodeShape ;
  sh:closed "false"^^xsd:boolean ;
  sh:deactivated "false"^^xsd:boolean ;
  sh:property <https://linked.cm/shape/field-notes/Sparse.counts> ;
  sh:property <https://linked.cm/shape/field-notes/Sparse.lists> ;
  sh:property <https://linked.cm/shape/field-notes/Sparse.marks> ;
  sh:property <https://linked.cm/shape/field-notes/Sparse.texts> ;
  sh:targetClass field:Sparse .

<https://linked.cm/shape/field-notes/Sparse.counts>
  a sh:PropertyShape ;
  rdfs:label "counts" ;
  sh:defaultValue "0"^^xsd:integer ;
  sh:maxCount "0"^^xsd:integer ;
  sh:maxInclusive "0"^^xsd:integer ;
  sh:maxLength "0"^^xsd:integer ;
  sh:minCount "0"^^xsd:integer ;
  sh:minInclusive "0"^^xsd:integer ;
  sh:minLength "0"^^xsd:integer ;
  sh:order "0"^^xsd:integer ;
  sh:path field:counts ;
  sh:qualifiedMinCount "0"^^xsd:integer ;
  core:displayRank "0"^^xsd:integer .

<https://linked.cm/shape/field-notes/Sparse.lists>
  a sh:PropertyShape ;
  rdfs:label "lists" ;
  sh:in rdf:nil ;
  sh:languageIn rdf:nil ;
  sh:path field:lists .

<https://linked.cm/shape/field-notes/Sparse.marks>
  a sh:PropertyShape ;
  rdfs:label "marks" ;
  sh:deactivated "false"^^xsd:boolean ;
  sh:defaultValue "false"^^xsd:boolean ;
  sh:hasValue "false"^^xsd:boolean ;
  sh:path field:marks ;
  sh:uniqueLang "false"^^xsd:boolean ;
  core:displayHidden "false"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Sparse.texts>
  a sh:PropertyShape ;
  rdfs:label "texts" ;
  sh:defaultValue "" ;
  sh:hasValue "" ;
  sh:in <https://linked.cm/shape/field-notes/Sparse.texts.in.0> ;
  sh:languageIn <https://linked.cm/shape/field-notes/Sparse.texts.languageIn.0> ;
  sh:message "" ;
  sh:path field:texts ;
  sh:pattern "(?:)" .

<https://linked.cm/shape/field-notes/Sparse.texts.in.0>
  a rdf:List ;
  rdf:first "" ;
  rdf:rest rdf:nil .

<https://linked.cm/shape/field-notes/Sparse.texts.languageIn.0>
  a rdf:List ;
  rdf:first "" ;
  rdf:rest rdf:nil .
```

#### `turtle.shapes/Patterns`

Patterns as `RegExp.source` writes them.

```ts
shapesToTurtle([Patterns], {prefixes: {field: 'https://example.org/field/'}})
```

Registered after the built-in shapes: `Patterns`.

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Patterns>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Patterns.empty> ;
  sh:property <https://linked.cm/shape/field-notes/Patterns.lineEndEscaped> ;
  sh:property <https://linked.cm/shape/field-notes/Patterns.lineEnds> ;
  sh:property <https://linked.cm/shape/field-notes/Patterns.slash> ;
  sh:property <https://linked.cm/shape/field-notes/Patterns.slashEscaped> ;
  sh:property <https://linked.cm/shape/field-notes/Patterns.slashInClass> ;
  sh:targetClass field:Patterns .

<https://linked.cm/shape/field-notes/Patterns.empty>
  a sh:PropertyShape ;
  rdfs:label "empty" ;
  sh:nodeKind sh:Literal ;
  sh:path field:empty ;
  sh:pattern "(?:)" .

<https://linked.cm/shape/field-notes/Patterns.lineEndEscaped>
  a sh:PropertyShape ;
  rdfs:label "lineEndEscaped" ;
  sh:nodeKind sh:Literal ;
  sh:path field:lineEndEscaped ;
  sh:pattern "a\\nb\\\\\\n" .

<https://linked.cm/shape/field-notes/Patterns.lineEnds>
  a sh:PropertyShape ;
  rdfs:label "lineEnds" ;
  sh:nodeKind sh:Literal ;
  sh:path field:lineEnds ;
  sh:pattern "a\\nb\\r[\\n]\\u2028\\u2029\t" .

<https://linked.cm/shape/field-notes/Patterns.slash>
  a sh:PropertyShape ;
  rdfs:label "slash" ;
  sh:nodeKind sh:Literal ;
  sh:path field:slash ;
  sh:pattern "^a\\/b$" .

<https://linked.cm/shape/field-notes/Patterns.slashEscaped>
  a sh:PropertyShape ;
  rdfs:label "slashEscaped" ;
  sh:nodeKind sh:Literal ;
  sh:path field:slashEscaped ;
  sh:pattern "^a\\/b$" .

<https://linked.cm/shape/field-notes/Patterns.slashInClass>
  a sh:PropertyShape ;
  rdfs:label "slashInClass" ;
  sh:nodeKind sh:Literal ;
  sh:path field:slashInClass ;
  sh:pattern "[[/\\]/]\\/\\[\\/" .
```

#### `turtle.shapes/Translated`

Languages, and the flags of a pattern that SHACL has.

```ts
shapesToTurtle([Translated], {prefixes: {field: 'https://example.org/field/'}})
```

Registered after the built-in shapes: `Translated`.

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Translated>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Translated.code> ;
  sh:property <https://linked.cm/shape/field-notes/Translated.title> ;
  sh:targetClass field:Translated .

<https://linked.cm/shape/field-notes/Translated.code>
  a sh:PropertyShape ;
  rdfs:label "code" ;
  sh:flags "ims" ;
  sh:nodeKind sh:Literal ;
  sh:path field:code ;
  sh:pattern "^a.b$" .

<https://linked.cm/shape/field-notes/Translated.title>
  a sh:PropertyShape ;
  rdfs:label "title" ;
  sh:languageIn <https://linked.cm/shape/field-notes/Translated.title.languageIn.0> ;
  sh:nodeKind sh:Literal ;
  sh:path field:title ;
  sh:uniqueLang "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Translated.title.languageIn.0>
  a rdf:List ;
  rdf:first "nl" ;
  rdf:rest <https://linked.cm/shape/field-notes/Translated.title.languageIn.1> .

<https://linked.cm/shape/field-notes/Translated.title.languageIn.1>
  a rdf:List ;
  rdf:first "en-GB" ;
  rdf:rest rdf:nil .
```

#### `turtle.shapes/Blank`

An empty text as a value is written, an empty description is not.

```ts
shapesToTurtle([Blank], {prefixes: {field: 'https://example.org/field/'}})
```

Registered after the built-in shapes: `Blank`.

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Blank>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Blank.defaults> ;
  sh:property <https://linked.cm/shape/field-notes/Blank.has> ;
  sh:property <https://linked.cm/shape/field-notes/Blank.texts> ;
  sh:targetClass field:Blank .

<https://linked.cm/shape/field-notes/Blank.defaults>
  a sh:PropertyShape ;
  rdfs:label "defaults" ;
  sh:defaultValue "" ;
  sh:nodeKind sh:Literal ;
  sh:path field:defaults .

<https://linked.cm/shape/field-notes/Blank.has>
  a sh:PropertyShape ;
  rdfs:label "has" ;
  sh:hasValue "" ;
  sh:nodeKind sh:Literal ;
  sh:path field:has .

<https://linked.cm/shape/field-notes/Blank.texts>
  a sh:PropertyShape ;
  rdfs:label "texts" ;
  sh:nodeKind sh:Literal ;
  sh:path field:texts .
```

#### `turtle.shapes/Sealed`

Disallowed properties: `maxCount` 0, whatever was stated before.

```ts
shapesToTurtle([Sealed], {prefixes: {field: 'https://example.org/field/'}})
```

Registered after the built-in shapes: `Unsealed`, `HalfSealed`, `Sealed`.

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Sealed>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Sealed.listed> ;
  sh:property <https://linked.cm/shape/field-notes/Sealed.narrowed> ;
  sh:property <https://linked.cm/shape/field-notes/Sealed.stated> ;
  sh:property <https://linked.cm/shape/field-notes/Sealed.unlimited> ;
  sh:targetClass field:Sealed ;
  core:isExtending <https://linked.cm/shape/field-notes/HalfSealed> .

<https://linked.cm/shape/field-notes/Sealed.listed>
  a sh:PropertyShape ;
  rdfs:label "listed" ;
  sh:maxCount "0"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/List> ;
  sh:path field:listed ;
  core:contains "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Sealed.narrowed>
  a sh:PropertyShape ;
  rdfs:label "narrowed" ;
  sh:maxCount "0"^^xsd:integer ;
  sh:maxLength "9"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:narrowed .

<https://linked.cm/shape/field-notes/Sealed.stated>
  a sh:PropertyShape ;
  rdfs:label "stated" ;
  sh:maxCount "0"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:stated .

<https://linked.cm/shape/field-notes/Sealed.unlimited>
  a sh:PropertyShape ;
  rdfs:label "unlimited" ;
  sh:maxCount "0"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:unlimited .
```

#### `turtle.shapes/Resealed`

Disallowed after a sub-shape stated a `maxCount`.

```ts
shapesToTurtle([Resealed], {prefixes: {field: 'https://example.org/field/'}})
```

Registered after the built-in shapes: `Unsealed`, `Restated`, `Resealed`.

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Resealed>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Resealed.unlimited> ;
  sh:targetClass field:Resealed ;
  core:isExtending <https://linked.cm/shape/field-notes/Restated> .

<https://linked.cm/shape/field-notes/Resealed.unlimited>
  a sh:PropertyShape ;
  rdfs:label "unlimited" ;
  sh:maxCount "0"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:unlimited .
```

#### `turtle.shapes/Reopened`

Declared again after it was disallowed.

```ts
shapesToTurtle([Reopened], {prefixes: {field: 'https://example.org/field/'}})
```

Registered after the built-in shapes: `Unsealed`, `HalfSealed`, `Sealed`, `Reopened`.

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Reopened>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Reopened.stated> ;
  sh:targetClass field:Reopened ;
  core:isExtending <https://linked.cm/shape/field-notes/Sealed> .

<https://linked.cm/shape/field-notes/Reopened.stated>
  a sh:PropertyShape ;
  rdfs:label "stated" ;
  sh:maxCount "0"^^xsd:integer ;
  sh:maxLength "4"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:stated .
```

#### `turtle.shapes/Awake`

Disallowing a property that is switched off.

```ts
shapesToTurtle([Awake], {prefixes: {field: 'https://example.org/field/'}})
```

Registered after the built-in shapes: `Dormant`, `Awake`.

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Awake>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Awake.idle> ;
  sh:targetClass field:Awake ;
  core:isExtending <https://linked.cm/shape/field-notes/Dormant> .

<https://linked.cm/shape/field-notes/Awake.idle>
  a sh:PropertyShape ;
  rdfs:label "idle" ;
  sh:deactivated "false"^^xsd:boolean ;
  sh:maxCount "0"^^xsd:integer ;
  sh:maxLength "9"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:idle .
```

## turtle.options

Several shapes, prefixes, and what is refused.

#### `turtle.options/no-prefixes`

Without prefixes of its own: full IRIs.

```ts
shapesToTurtle([Topic])
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Topic>
  a sh:NodeShape ;
  rdfs:comment "A subject a note is about." ;
  sh:property <https://linked.cm/shape/field-notes/Topic.broader> ;
  sh:property <https://linked.cm/shape/field-notes/Topic.name> ;
  sh:targetClass <https://example.org/field/Topic> .

<https://linked.cm/shape/field-notes/Topic.broader>
  a sh:PropertyShape ;
  rdfs:label "broader" ;
  sh:node <https://linked.cm/shape/field-notes/Topic> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/field/broader> .

<https://linked.cm/shape/field-notes/Topic.name>
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/topicName> .
```

#### `turtle.options/several`

Several shapes: subjects by IRI, whatever the order given.

```ts
shapesToTurtle([Topic, Section, Part])
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://acme.example.org/shape/acme-inventory/Part>
  a sh:NodeShape ;
  sh:property <https://acme.example.org/shape/acme-inventory/Part.sku> .

<https://acme.example.org/shape/acme-inventory/Part.sku>
  a sh:PropertyShape ;
  rdfs:label "sku" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/sku> .

<https://linked.cm/shape/field-notes/Section>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Section.heading> ;
  sh:property <https://linked.cm/shape/field-notes/Section.position> ;
  sh:property <https://linked.cm/shape/field-notes/Section.subsections> ;
  sh:targetClass <https://example.org/field/Section> ;
  core:dependent "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Section.heading>
  a sh:PropertyShape ;
  rdfs:label "heading" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/heading> .

<https://linked.cm/shape/field-notes/Section.position>
  a sh:PropertyShape ;
  rdfs:label "position" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/position> .

<https://linked.cm/shape/field-notes/Section.subsections>
  a sh:PropertyShape ;
  rdfs:label "subsections" ;
  sh:node <https://linked.cm/shape/field-notes/Section> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/field/subsection> ;
  core:contains "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Topic>
  a sh:NodeShape ;
  rdfs:comment "A subject a note is about." ;
  sh:property <https://linked.cm/shape/field-notes/Topic.broader> ;
  sh:property <https://linked.cm/shape/field-notes/Topic.name> ;
  sh:targetClass <https://example.org/field/Topic> .

<https://linked.cm/shape/field-notes/Topic.broader>
  a sh:PropertyShape ;
  rdfs:label "broader" ;
  sh:node <https://linked.cm/shape/field-notes/Topic> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/field/broader> .

<https://linked.cm/shape/field-notes/Topic.name>
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/topicName> .
```

#### `turtle.options/several-reversed`

The same, given in another order.

```ts
shapesToTurtle([Part, Section, Topic])
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://acme.example.org/shape/acme-inventory/Part>
  a sh:NodeShape ;
  sh:property <https://acme.example.org/shape/acme-inventory/Part.sku> .

<https://acme.example.org/shape/acme-inventory/Part.sku>
  a sh:PropertyShape ;
  rdfs:label "sku" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/sku> .

<https://linked.cm/shape/field-notes/Section>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Section.heading> ;
  sh:property <https://linked.cm/shape/field-notes/Section.position> ;
  sh:property <https://linked.cm/shape/field-notes/Section.subsections> ;
  sh:targetClass <https://example.org/field/Section> ;
  core:dependent "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Section.heading>
  a sh:PropertyShape ;
  rdfs:label "heading" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/heading> .

<https://linked.cm/shape/field-notes/Section.position>
  a sh:PropertyShape ;
  rdfs:label "position" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/position> .

<https://linked.cm/shape/field-notes/Section.subsections>
  a sh:PropertyShape ;
  rdfs:label "subsections" ;
  sh:node <https://linked.cm/shape/field-notes/Section> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/field/subsection> ;
  core:contains "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Topic>
  a sh:NodeShape ;
  rdfs:comment "A subject a note is about." ;
  sh:property <https://linked.cm/shape/field-notes/Topic.broader> ;
  sh:property <https://linked.cm/shape/field-notes/Topic.name> ;
  sh:targetClass <https://example.org/field/Topic> .

<https://linked.cm/shape/field-notes/Topic.broader>
  a sh:PropertyShape ;
  rdfs:label "broader" ;
  sh:node <https://linked.cm/shape/field-notes/Topic> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/field/broader> .

<https://linked.cm/shape/field-notes/Topic.name>
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/topicName> .
```

#### `turtle.options/repeated`

A shape given twice is written once.

```ts
shapesToTurtle([Topic, Topic])
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Topic>
  a sh:NodeShape ;
  rdfs:comment "A subject a note is about." ;
  sh:property <https://linked.cm/shape/field-notes/Topic.broader> ;
  sh:property <https://linked.cm/shape/field-notes/Topic.name> ;
  sh:targetClass <https://example.org/field/Topic> .

<https://linked.cm/shape/field-notes/Topic.broader>
  a sh:PropertyShape ;
  rdfs:label "broader" ;
  sh:node <https://linked.cm/shape/field-notes/Topic> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/field/broader> .

<https://linked.cm/shape/field-notes/Topic.name>
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/topicName> .
```

#### `turtle.options/blank-nodes`

The path nodes of two shapes stay apart.

```ts
shapesToTurtle([Trail, SubTopic])
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/SubTopic>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/SubTopic.scope> ;
  sh:targetClass <https://example.org/field/Topic> ;
  core:isExtending <https://linked.cm/shape/field-notes/Topic> .

<https://linked.cm/shape/field-notes/SubTopic.scope>
  a sh:PropertyShape ;
  rdfs:label "scope" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/scope> .

<https://linked.cm/shape/field-notes/Trail>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Trail.alternative> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.grouped> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.iri> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.oneOrMore> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.prefixed> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.previous> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.sequence> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.sequenceList> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.single> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.stops> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.structured> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.zeroOrMore> ;
  sh:property <https://linked.cm/shape/field-notes/Trail.zeroOrOne> ;
  sh:targetClass <https://example.org/field/Trail> .

<https://linked.cm/shape/field-notes/Trail.alternative>
  a sh:PropertyShape ;
  rdfs:label "alternative" ;
  sh:nodeKind sh:Literal ;
  sh:path [ sh:alternativePath ( <https://example.org/field/a> ( <https://example.org/field/b> <https://example.org/field/c> ) ) ] .

<https://linked.cm/shape/field-notes/Trail.grouped>
  a sh:PropertyShape ;
  rdfs:label "grouped" ;
  sh:nodeKind sh:Literal ;
  sh:path ( [ sh:alternativePath ( <https://example.org/field/a> [ sh:inversePath <https://example.org/field/b> ] ) ] [ sh:oneOrMorePath <https://example.org/field/c> ] ) .

<https://linked.cm/shape/field-notes/Trail.iri>
  a sh:PropertyShape ;
  rdfs:label "iri" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/iri> .

<https://linked.cm/shape/field-notes/Trail.oneOrMore>
  a sh:PropertyShape ;
  rdfs:label "oneOrMore" ;
  sh:node <https://linked.cm/shape/field-notes/Trail> ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:oneOrMorePath <https://example.org/field/next> ] .

<https://linked.cm/shape/field-notes/Trail.prefixed>
  a sh:PropertyShape ;
  rdfs:label "prefixed" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/prefixed> .

<https://linked.cm/shape/field-notes/Trail.previous>
  a sh:PropertyShape ;
  rdfs:label "previous" ;
  sh:node <https://linked.cm/shape/field-notes/Trail> ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:inversePath <https://example.org/field/next> ] .

<https://linked.cm/shape/field-notes/Trail.sequence>
  a sh:PropertyShape ;
  rdfs:label "sequence" ;
  sh:nodeKind sh:Literal ;
  sh:path ( <https://example.org/field/a> <https://example.org/field/b> ) .

<https://linked.cm/shape/field-notes/Trail.sequenceList>
  a sh:PropertyShape ;
  rdfs:label "sequenceList" ;
  sh:nodeKind sh:Literal ;
  sh:path ( <https://example.org/field/a> <https://example.org/field/b> <https://example.org/field/c> ) .

<https://linked.cm/shape/field-notes/Trail.single>
  a sh:PropertyShape ;
  rdfs:label "single" ;
  sh:equals <https://example.org/field/iri> ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/single> .

<https://linked.cm/shape/field-notes/Trail.stops>
  a sh:PropertyShape ;
  rdfs:label "stops" ;
  sh:node <https://linked.cm/shape/field-notes/Trail> ;
  sh:nodeKind sh:IRI ;
  sh:path ( <https://example.org/field/stage> <https://example.org/field/stop> ) ;
  core:contains "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Trail.structured>
  a sh:PropertyShape ;
  rdfs:label "structured" ;
  sh:nodeKind sh:Literal ;
  sh:path [ sh:alternativePath ( [ sh:inversePath <https://example.org/field/a> ] [ sh:zeroOrOnePath ( <https://example.org/field/b> <https://example.org/field/c> ) ] ) ] .

<https://linked.cm/shape/field-notes/Trail.zeroOrMore>
  a sh:PropertyShape ;
  rdfs:label "zeroOrMore" ;
  sh:node <https://linked.cm/shape/field-notes/Trail> ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:zeroOrMorePath <https://example.org/field/next> ] .

<https://linked.cm/shape/field-notes/Trail.zeroOrOne>
  a sh:PropertyShape ;
  rdfs:label "zeroOrOne" ;
  sh:node <https://linked.cm/shape/field-notes/Trail> ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:zeroOrOnePath <https://example.org/field/next> ] .
```

#### `turtle.options/none`

No shapes: the prefixes only.

```ts
shapesToTurtle([])
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
```

#### `turtle.options/longest`

The longest namespace that fits is used.

```ts
shapesToTurtle([Topic], {prefixes: {e: 'https://example.org/', field: 'https://example.org/field/', topic: 'https://example.org/field/Top'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix e: <https://example.org/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix topic: <https://example.org/field/Top> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Topic>
  a sh:NodeShape ;
  rdfs:comment "A subject a note is about." ;
  sh:property <https://linked.cm/shape/field-notes/Topic.broader> ;
  sh:property <https://linked.cm/shape/field-notes/Topic.name> ;
  sh:targetClass topic:ic .

<https://linked.cm/shape/field-notes/Topic.broader>
  a sh:PropertyShape ;
  rdfs:label "broader" ;
  sh:node <https://linked.cm/shape/field-notes/Topic> ;
  sh:nodeKind sh:IRI ;
  sh:path field:broader .

<https://linked.cm/shape/field-notes/Topic.name>
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:topicName .
```

#### `turtle.options/same-namespace`

Two names for one namespace: the first by name.

```ts
shapesToTurtle([Topic], {prefixes: {z: 'https://example.org/field/', f: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix f: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix z: <https://example.org/field/> .

<https://linked.cm/shape/field-notes/Topic>
  a sh:NodeShape ;
  rdfs:comment "A subject a note is about." ;
  sh:property <https://linked.cm/shape/field-notes/Topic.broader> ;
  sh:property <https://linked.cm/shape/field-notes/Topic.name> ;
  sh:targetClass f:Topic .

<https://linked.cm/shape/field-notes/Topic.broader>
  a sh:PropertyShape ;
  rdfs:label "broader" ;
  sh:node <https://linked.cm/shape/field-notes/Topic> ;
  sh:nodeKind sh:IRI ;
  sh:path f:broader .

<https://linked.cm/shape/field-notes/Topic.name>
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path f:topicName .
```

#### `turtle.options/fixed-again`

A fixed prefix may be repeated as it is.

```ts
shapesToTurtle([], {prefixes: {sh: 'http://www.w3.org/ns/shacl#'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
```

#### `turtle.options/own-namespace`

An own namespace takes the empty prefix.

```ts
shapesToTurtle([Section], {ownNamespace: 'https://linked.cm/shape/field-notes/'})
```

```turtle
@prefix : <https://linked.cm/shape/field-notes/> .
@prefix core: <https://linked.cm/ont/core/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

:Section
  a sh:NodeShape ;
  sh:property :Section.heading ;
  sh:property :Section.position ;
  sh:property :Section.subsections ;
  sh:targetClass <https://example.org/field/Section> ;
  core:dependent "true"^^xsd:boolean .

:Section.heading
  a sh:PropertyShape ;
  rdfs:label "heading" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/heading> .

:Section.position
  a sh:PropertyShape ;
  rdfs:label "position" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/position> .

:Section.subsections
  a sh:PropertyShape ;
  rdfs:label "subsections" ;
  sh:node :Section ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/field/subsection> ;
  core:contains "true"^^xsd:boolean .
```

#### `turtle.options/fixed-prefix`

A fixed prefix for another namespace.

```ts
shapesToTurtle([], {prefixes: {sh: 'https://example.org/'}})
```

Refused:

```text
shapesToTurtle: the prefix "sh" is fixed to <http://www.w3.org/ns/shacl#>.
```

#### `turtle.options/prefix-name`

A name that is no prefix.

```ts
shapesToTurtle([], {prefixes: {'1st': 'https://example.org/'}})
```

Refused:

```text
shapesToTurtle: "1st" is not a valid prefix name.
```

#### `turtle.options/prefix-namespace`

A namespace that is no absolute IRI.

```ts
shapesToTurtle([], {prefixes: {e: 'example'}})
```

Refused:

```text
shapesToTurtle: the namespace of prefix "e" is not an absolute IRI.
```

#### `turtle.options/own-namespace-relative`

An own namespace that is no absolute IRI.

```ts
shapesToTurtle([], {ownNamespace: '/shape/'})
```

Refused:

```text
shapesToTurtle: the own namespace </shape/> is not an absolute IRI.
```

#### `turtle.options/no-id`

A shape without an IRI.

```ts
shapesToTurtle([{propertyShapes: []} as never])
```

Refused:

```text
shapesToTurtle: every entry must be a shape class or node shape data with an id.
```

#### `turtle.options/negated-path`

A path SHACL cannot express.

```ts
shapesToTurtle([Route])
```

Refused:

```text
negatedPropertySet cannot be serialized to SHACL sh:path — no SHACL representation.
```

#### `turtle.options/invalid-metadata`

Metadata of the wrong kind: the data is validated like any create.

```ts
shapesToTurtle([{id: 'urn:s', propertyShapes: [{id: 'urn:s.a', label: 'a', path: {id: 'urn:p'}, displayRank: 2.5}]}])
```

Refused:

```text
Property 'displayRank' expects xsd:integer (a whole number), but was given a decimal number.
```

#### `turtle.options/unsafe-iri`

An IRI Turtle cannot hold.

```ts
shapesToTurtle([{id: 'https://example.org/a b', propertyShapes: []}])
```

Refused:

```text
shapesToTurtle: <https://example.org/a b> is not a valid IRI.
```

## turtle.single-owner

The generated single-owner constraints as Turtle.

#### `turtle.single-owner/one`

One owned relation.

```ts
singleOwnerShapesTurtle([Section], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Section>
  core:generatedShape <https://linked.cm/shape/field-notes/Section.subsections.singleOwner> .

<https://linked.cm/shape/field-notes/Section.subsections.singleOwner>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Section.subsections.singleOwner.owners> ;
  sh:targetObjectsOf field:subsection ;
  core:generated "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Section.subsections.singleOwner.owners>
  a sh:PropertyShape ;
  rdfs:label "owners" ;
  sh:path [ sh:inversePath field:subsection ] ;
  sh:qualifiedMaxCount "1"^^xsd:integer ;
  sh:qualifiedValueShape [ sh:class field:Section ] .
```

#### `turtle.single-owner/lists`

Owned relations and lists.

```ts
singleOwnerShapesTurtle([Article], {prefixes: {field: 'https://example.org/field/'}})
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Article>
  core:generatedShape <https://linked.cm/shape/field-notes/Article.contributors.singleOwner> ;
  core:generatedShape <https://linked.cm/shape/field-notes/Article.keywords.singleOwner> ;
  core:generatedShape <https://linked.cm/shape/field-notes/Article.references.singleOwner> ;
  core:generatedShape <https://linked.cm/shape/field-notes/Article.sections.singleOwner> .

<https://linked.cm/shape/field-notes/Article.contributors.singleOwner>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Article.contributors.singleOwner.owners> ;
  sh:targetObjectsOf field:contributor ;
  core:generated "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.contributors.singleOwner.owners>
  a sh:PropertyShape ;
  rdfs:label "owners" ;
  sh:path [ sh:inversePath field:contributor ] ;
  sh:qualifiedMaxCount "1"^^xsd:integer ;
  sh:qualifiedValueShape [ sh:class field:Article ] .

<https://linked.cm/shape/field-notes/Article.keywords.singleOwner>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Article.keywords.singleOwner.owners> ;
  sh:targetObjectsOf field:keyword ;
  core:generated "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.keywords.singleOwner.owners>
  a sh:PropertyShape ;
  rdfs:label "owners" ;
  sh:path [ sh:inversePath field:keyword ] ;
  sh:qualifiedMaxCount "1"^^xsd:integer ;
  sh:qualifiedValueShape [ sh:class field:Article ] .

<https://linked.cm/shape/field-notes/Article.references.singleOwner>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Article.references.singleOwner.owners> ;
  sh:targetObjectsOf field:reference ;
  core:generated "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.references.singleOwner.owners>
  a sh:PropertyShape ;
  rdfs:label "owners" ;
  sh:path [ sh:inversePath field:reference ] ;
  sh:qualifiedMaxCount "1"^^xsd:integer ;
  sh:qualifiedValueShape [ sh:class field:Article ] .

<https://linked.cm/shape/field-notes/Article.sections.singleOwner>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Article.sections.singleOwner.owners> ;
  sh:targetObjectsOf field:section ;
  core:generated "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.sections.singleOwner.owners>
  a sh:PropertyShape ;
  rdfs:label "owners" ;
  sh:path [ sh:inversePath field:section ] ;
  sh:qualifiedMaxCount "1"^^xsd:integer ;
  sh:qualifiedValueShape [ sh:class field:Article ] .
```

#### `turtle.single-owner/several`

Of several shapes.

```ts
singleOwnerShapesTurtle([Article, Topic, Section])
```

```turtle
@prefix core: <https://linked.cm/ont/core/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

<https://linked.cm/shape/field-notes/Article>
  core:generatedShape <https://linked.cm/shape/field-notes/Article.contributors.singleOwner> ;
  core:generatedShape <https://linked.cm/shape/field-notes/Article.keywords.singleOwner> ;
  core:generatedShape <https://linked.cm/shape/field-notes/Article.references.singleOwner> ;
  core:generatedShape <https://linked.cm/shape/field-notes/Article.sections.singleOwner> .

<https://linked.cm/shape/field-notes/Article.contributors.singleOwner>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Article.contributors.singleOwner.owners> ;
  sh:targetObjectsOf <https://example.org/field/contributor> ;
  core:generated "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.contributors.singleOwner.owners>
  a sh:PropertyShape ;
  rdfs:label "owners" ;
  sh:path [ sh:inversePath <https://example.org/field/contributor> ] ;
  sh:qualifiedMaxCount "1"^^xsd:integer ;
  sh:qualifiedValueShape [ sh:class <https://example.org/field/Article> ] .

<https://linked.cm/shape/field-notes/Article.keywords.singleOwner>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Article.keywords.singleOwner.owners> ;
  sh:targetObjectsOf <https://example.org/field/keyword> ;
  core:generated "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.keywords.singleOwner.owners>
  a sh:PropertyShape ;
  rdfs:label "owners" ;
  sh:path [ sh:inversePath <https://example.org/field/keyword> ] ;
  sh:qualifiedMaxCount "1"^^xsd:integer ;
  sh:qualifiedValueShape [ sh:class <https://example.org/field/Article> ] .

<https://linked.cm/shape/field-notes/Article.references.singleOwner>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Article.references.singleOwner.owners> ;
  sh:targetObjectsOf <https://example.org/field/reference> ;
  core:generated "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.references.singleOwner.owners>
  a sh:PropertyShape ;
  rdfs:label "owners" ;
  sh:path [ sh:inversePath <https://example.org/field/reference> ] ;
  sh:qualifiedMaxCount "1"^^xsd:integer ;
  sh:qualifiedValueShape [ sh:class <https://example.org/field/Article> ] .

<https://linked.cm/shape/field-notes/Article.sections.singleOwner>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Article.sections.singleOwner.owners> ;
  sh:targetObjectsOf <https://example.org/field/section> ;
  core:generated "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Article.sections.singleOwner.owners>
  a sh:PropertyShape ;
  rdfs:label "owners" ;
  sh:path [ sh:inversePath <https://example.org/field/section> ] ;
  sh:qualifiedMaxCount "1"^^xsd:integer ;
  sh:qualifiedValueShape [ sh:class <https://example.org/field/Article> ] .

<https://linked.cm/shape/field-notes/Section>
  core:generatedShape <https://linked.cm/shape/field-notes/Section.subsections.singleOwner> .

<https://linked.cm/shape/field-notes/Section.subsections.singleOwner>
  a sh:NodeShape ;
  sh:property <https://linked.cm/shape/field-notes/Section.subsections.singleOwner.owners> ;
  sh:targetObjectsOf <https://example.org/field/subsection> ;
  core:generated "true"^^xsd:boolean .

<https://linked.cm/shape/field-notes/Section.subsections.singleOwner.owners>
  a sh:PropertyShape ;
  rdfs:label "owners" ;
  sh:path [ sh:inversePath <https://example.org/field/subsection> ] ;
  sh:qualifiedMaxCount "1"^^xsd:integer ;
  sh:qualifiedValueShape [ sh:class <https://example.org/field/Section> ] .
```

#### `turtle.single-owner/nothing-owned`

Nothing owned.

```ts
singleOwnerShapesTurtle([Topic])
```

`null`: nothing to write.

#### `turtle.single-owner/no-target-class`

An owner without a target class.

```ts
singleOwnerShapesTurtle([Crate])
```

`null`: nothing to write.

#### `turtle.single-owner/complex-path`

Owned through a path of several steps.

```ts
singleOwnerShapesTurtle([Trail])
```

`null`: nothing to write.

## turtle.packages

The shapes of a package as Turtle.

#### `turtle.packages/core`

The built-in shapes.

```ts
packageShapesTurtle('@_linked/core')
```

```turtle
@prefix : <https://linked.cm/shape/core/> .
@prefix core: <https://linked.cm/ont/core/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

:ComponentsGraph
  a sh:NodeShape ;
  rdfs:comment "The registry record of a package's component index graph. (graph registry, components graph)" ;
  sh:property :ComponentsGraph.commit ;
  sh:property :ComponentsGraph.package ;
  sh:property :ComponentsGraph.version ;
  sh:targetClass core:ComponentsGraph ;
  core:isExtending :NamedGraph .

:ComponentsGraph.commit
  a sh:PropertyShape ;
  rdfs:label "commit" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:commit .

:ComponentsGraph.package
  a sh:PropertyShape ;
  rdfs:label "package" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:package .

:ComponentsGraph.version
  a sh:PropertyShape ;
  rdfs:label "version" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:version .

:DraftGraph
  a sh:NodeShape ;
  rdfs:comment "The registry record of a draft graph a dataset owns. (graph registry, draft graph)" ;
  sh:targetClass core:DraftGraph ;
  core:isExtending :NamedGraph .

:List
  a sh:NodeShape ;
  sh:property :List.first ;
  sh:property :List.rest ;
  sh:targetClass rdf:List .

:List.first
  a sh:PropertyShape ;
  rdfs:label "first" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:path rdf:first .

:List.rest
  a sh:PropertyShape ;
  rdfs:label "rest" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :List ;
  sh:nodeKind sh:IRI ;
  sh:path rdf:rest ;
  core:contains "true"^^xsd:boolean .

:NamedGraph
  a sh:NodeShape ;
  rdfs:comment "A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)" ;
  sh:property :NamedGraph.attributedTo ;
  sh:property :NamedGraph.contentHash ;
  sh:property :NamedGraph.feedsHierarchy ;
  sh:property :NamedGraph.modified ;
  sh:property :NamedGraph.name ;
  sh:property :NamedGraph.sources ;
  sh:targetClass <http://www.w3.org/ns/sparql-service-description#NamedGraph> .

:NamedGraph.attributedTo
  a sh:PropertyShape ;
  rdfs:label "attributedTo" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:IRI ;
  sh:path <http://www.w3.org/ns/prov#wasAttributedTo> .

:NamedGraph.contentHash
  a sh:PropertyShape ;
  rdfs:label "contentHash" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:contentHash .

:NamedGraph.feedsHierarchy
  a sh:PropertyShape ;
  rdfs:label "feedsHierarchy" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:feedsHierarchy .

:NamedGraph.modified
  a sh:PropertyShape ;
  rdfs:label "modified" ;
  sh:datatype xsd:dateTime ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <http://purl.org/dc/terms/modified> .

:NamedGraph.name
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:IRI ;
  sh:path <http://www.w3.org/ns/sparql-service-description#name> .

:NamedGraph.sources
  a sh:PropertyShape ;
  rdfs:label "sources" ;
  sh:datatype xsd:string ;
  sh:nodeKind sh:Literal ;
  sh:path <http://purl.org/dc/terms/source> .

:NodeShape
  a sh:NodeShape ;
  rdfs:comment "Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)" ;
  sh:property :NodeShape.andShapes ;
  sh:property :NodeShape.class ;
  sh:property :NodeShape.closed ;
  sh:property :NodeShape.deactivated ;
  sh:property :NodeShape.dependent ;
  sh:property :NodeShape.description ;
  sh:property :NodeShape.extends ;
  sh:property :NodeShape.generated ;
  sh:property :NodeShape.generatedShapes ;
  sh:property :NodeShape.ignoredProperties ;
  sh:property :NodeShape.message ;
  sh:property :NodeShape.name ;
  sh:property :NodeShape.notShape ;
  sh:property :NodeShape.orShapes ;
  sh:property :NodeShape.properties ;
  sh:property :NodeShape.severity ;
  sh:property :NodeShape.shapeHash ;
  sh:property :NodeShape.sharedTargetClass ;
  sh:property :NodeShape.targetClass ;
  sh:property :NodeShape.targetNode ;
  sh:property :NodeShape.targetObjectsOf ;
  sh:property :NodeShape.targetSubjectsOf ;
  sh:property :NodeShape.type ;
  sh:property :NodeShape.xoneShapes ;
  sh:targetClass sh:NodeShape .

:NodeShape.andShapes
  a sh:PropertyShape ;
  rdfs:label "andShapes" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path sh:and .

:NodeShape.class
  a sh:PropertyShape ;
  rdfs:label "class" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:class .

:NodeShape.closed
  a sh:PropertyShape ;
  rdfs:label "closed" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:closed .

:NodeShape.deactivated
  a sh:PropertyShape ;
  rdfs:label "deactivated" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:deactivated .

:NodeShape.dependent
  a sh:PropertyShape ;
  rdfs:label "dependent" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:dependent .

:NodeShape.description
  a sh:PropertyShape ;
  rdfs:label "description" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path rdfs:comment .

:NodeShape.extends
  a sh:PropertyShape ;
  rdfs:label "extends" ;
  sh:node :NodeShape ;
  sh:nodeKind sh:IRI ;
  sh:path core:isExtending .

:NodeShape.generated
  a sh:PropertyShape ;
  rdfs:label "generated" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:generated .

:NodeShape.generatedShapes
  a sh:PropertyShape ;
  rdfs:label "generatedShapes" ;
  sh:node :NodeShape ;
  sh:nodeKind sh:IRI ;
  sh:path core:generatedShape ;
  core:contains "true"^^xsd:boolean .

:NodeShape.ignoredProperties
  a sh:PropertyShape ;
  rdfs:label "ignoredProperties" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :List ;
  sh:path sh:ignoredProperties ;
  core:contains "true"^^xsd:boolean .

:NodeShape.message
  a sh:PropertyShape ;
  rdfs:label "message" ;
  sh:nodeKind sh:Literal ;
  sh:path sh:message .

:NodeShape.name
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:name .

:NodeShape.notShape
  a sh:PropertyShape ;
  rdfs:label "notShape" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :NodeShape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:not .

:NodeShape.orShapes
  a sh:PropertyShape ;
  rdfs:label "orShapes" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path sh:or .

:NodeShape.properties
  a sh:PropertyShape ;
  rdfs:label "properties" ;
  sh:node :PropertyShape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:property ;
  core:contains "true"^^xsd:boolean .

:NodeShape.severity
  a sh:PropertyShape ;
  rdfs:label "severity" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:severity .

:NodeShape.shapeHash
  a sh:PropertyShape ;
  rdfs:label "shapeHash" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:shapeHash .

:NodeShape.sharedTargetClass
  a sh:PropertyShape ;
  rdfs:label "sharedTargetClass" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:sharedTargetClass .

:NodeShape.targetClass
  a sh:PropertyShape ;
  rdfs:label "targetClass" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:targetClass .

:NodeShape.targetNode
  a sh:PropertyShape ;
  rdfs:label "targetNode" ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:targetNode .

:NodeShape.targetObjectsOf
  a sh:PropertyShape ;
  rdfs:label "targetObjectsOf" ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:targetObjectsOf .

:NodeShape.targetSubjectsOf
  a sh:PropertyShape ;
  rdfs:label "targetSubjectsOf" ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:targetSubjectsOf .

:NodeShape.type
  a sh:PropertyShape ;
  rdfs:label "type" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path rdf:type .

:NodeShape.xoneShapes
  a sh:PropertyShape ;
  rdfs:label "xoneShapes" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path sh:xone .

:OntologyGraph
  a sh:NodeShape ;
  rdfs:comment "The registry record of a package's ontology graph. (graph registry, ontology graph)" ;
  sh:property :OntologyGraph.package ;
  sh:property :OntologyGraph.packageHashes ;
  sh:property :OntologyGraph.version ;
  sh:targetClass core:OntologyGraph ;
  core:isExtending :NamedGraph .

:OntologyGraph.package
  a sh:PropertyShape ;
  rdfs:label "package" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:package .

:OntologyGraph.packageHashes
  a sh:PropertyShape ;
  rdfs:label "packageHashes" ;
  sh:datatype xsd:string ;
  sh:nodeKind sh:Literal ;
  sh:path core:packageHash .

:OntologyGraph.version
  a sh:PropertyShape ;
  rdfs:label "version" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:version .

:OntologySync
  a sh:NodeShape ;
  rdfs:comment "The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)" ;
  sh:property :OntologySync.ontologyHash ;
  sh:targetClass core:OntologySync .

:OntologySync.ontologyHash
  a sh:PropertyShape ;
  rdfs:label "ontologyHash" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:ontologyHash .

:PathList
  a sh:NodeShape ;
  sh:property :PathList.first ;
  sh:property :PathList.rest ;
  sh:targetClass rdf:List ;
  core:sharedTargetClass "true"^^xsd:boolean .

:PathList.first
  a sh:PropertyShape ;
  rdfs:label "first" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path rdf:first .

:PathList.rest
  a sh:PropertyShape ;
  rdfs:label "rest" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :PathList ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path rdf:rest ;
  core:contains "true"^^xsd:boolean .

:PathNode
  a sh:NodeShape ;
  sh:property :PathNode.alternativePath ;
  sh:property :PathNode.inversePath ;
  sh:property :PathNode.oneOrMorePath ;
  sh:property :PathNode.zeroOrMorePath ;
  sh:property :PathNode.zeroOrOnePath ;
  sh:targetClass core:PathNode .

:PathNode.alternativePath
  a sh:PropertyShape ;
  rdfs:label "alternativePath" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :PathList ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path sh:alternativePath ;
  core:contains "true"^^xsd:boolean .

:PathNode.inversePath
  a sh:PropertyShape ;
  rdfs:label "inversePath" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path sh:inversePath .

:PathNode.oneOrMorePath
  a sh:PropertyShape ;
  rdfs:label "oneOrMorePath" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path sh:oneOrMorePath .

:PathNode.zeroOrMorePath
  a sh:PropertyShape ;
  rdfs:label "zeroOrMorePath" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path sh:zeroOrMorePath .

:PathNode.zeroOrOnePath
  a sh:PropertyShape ;
  rdfs:label "zeroOrOnePath" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path sh:zeroOrOnePath .

:PropertyGroup
  a sh:NodeShape ;
  rdfs:comment "Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)" ;
  sh:property :PropertyGroup.description ;
  sh:property :PropertyGroup.order ;
  sh:targetClass sh:PropertyGroup .

:PropertyGroup.description
  a sh:PropertyShape ;
  rdfs:label "description" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path rdfs:comment .

:PropertyGroup.order
  a sh:PropertyShape ;
  rdfs:label "order" ;
  sh:datatype xsd:decimal ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:order .

:PropertyShape
  a sh:NodeShape ;
  rdfs:comment "Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)" ;
  sh:property :PropertyShape.class ;
  sh:property :PropertyShape.contains ;
  sh:property :PropertyShape.datatype ;
  sh:property :PropertyShape.deactivated ;
  sh:property :PropertyShape.defaultValue ;
  sh:property :PropertyShape.description ;
  sh:property :PropertyShape.disjoint ;
  sh:property :PropertyShape.displayHidden ;
  sh:property :PropertyShape.displayRank ;
  sh:property :PropertyShape.equalsConstraint ;
  sh:property :PropertyShape.flags ;
  sh:property :PropertyShape.group ;
  sh:property :PropertyShape.hasValue ;
  sh:property :PropertyShape.in ;
  sh:property :PropertyShape.languageIn ;
  sh:property :PropertyShape.lessThan ;
  sh:property :PropertyShape.lessThanOrEquals ;
  sh:property :PropertyShape.maxCount ;
  sh:property :PropertyShape.maxExclusive ;
  sh:property :PropertyShape.maxInclusive ;
  sh:property :PropertyShape.maxLength ;
  sh:property :PropertyShape.message ;
  sh:property :PropertyShape.minCount ;
  sh:property :PropertyShape.minExclusive ;
  sh:property :PropertyShape.minInclusive ;
  sh:property :PropertyShape.minLength ;
  sh:property :PropertyShape.name ;
  sh:property :PropertyShape.nodeKind ;
  sh:property :PropertyShape.order ;
  sh:property :PropertyShape.path ;
  sh:property :PropertyShape.pattern ;
  sh:property :PropertyShape.properties ;
  sh:property :PropertyShape.qualifiedMaxCount ;
  sh:property :PropertyShape.qualifiedMinCount ;
  sh:property :PropertyShape.qualifiedValueShape ;
  sh:property :PropertyShape.severity ;
  sh:property :PropertyShape.uniqueLang ;
  sh:property :PropertyShape.valueShape ;
  sh:targetClass sh:PropertyShape .

:PropertyShape.class
  a sh:PropertyShape ;
  rdfs:label "class" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:class .

:PropertyShape.contains
  a sh:PropertyShape ;
  rdfs:label "contains" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:contains .

:PropertyShape.datatype
  a sh:PropertyShape ;
  rdfs:label "datatype" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:datatype .

:PropertyShape.deactivated
  a sh:PropertyShape ;
  rdfs:label "deactivated" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:deactivated .

:PropertyShape.defaultValue
  a sh:PropertyShape ;
  rdfs:label "defaultValue" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:path sh:defaultValue .

:PropertyShape.description
  a sh:PropertyShape ;
  rdfs:label "description" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:description .

:PropertyShape.disjoint
  a sh:PropertyShape ;
  rdfs:label "disjoint" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:disjoint .

:PropertyShape.displayHidden
  a sh:PropertyShape ;
  rdfs:label "displayHidden" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:displayHidden .

:PropertyShape.displayRank
  a sh:PropertyShape ;
  rdfs:label "displayRank" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:displayRank .

:PropertyShape.equalsConstraint
  a sh:PropertyShape ;
  rdfs:label "equalsConstraint" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:equals .

:PropertyShape.flags
  a sh:PropertyShape ;
  rdfs:label "flags" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:flags .

:PropertyShape.group
  a sh:PropertyShape ;
  rdfs:label "group" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :PropertyGroup ;
  sh:nodeKind sh:IRI ;
  sh:path sh:group .

:PropertyShape.hasValue
  a sh:PropertyShape ;
  rdfs:label "hasValue" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:path sh:hasValue .

:PropertyShape.in
  a sh:PropertyShape ;
  rdfs:label "in" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :List ;
  sh:path sh:in ;
  core:contains "true"^^xsd:boolean .

:PropertyShape.languageIn
  a sh:PropertyShape ;
  rdfs:label "languageIn" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :List ;
  sh:nodeKind sh:IRI ;
  sh:path sh:languageIn ;
  core:contains "true"^^xsd:boolean .

:PropertyShape.lessThan
  a sh:PropertyShape ;
  rdfs:label "lessThan" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:lessThan .

:PropertyShape.lessThanOrEquals
  a sh:PropertyShape ;
  rdfs:label "lessThanOrEquals" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:lessThanOrEquals .

:PropertyShape.maxCount
  a sh:PropertyShape ;
  rdfs:label "maxCount" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:maxCount .

:PropertyShape.maxExclusive
  a sh:PropertyShape ;
  rdfs:label "maxExclusive" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:maxExclusive .

:PropertyShape.maxInclusive
  a sh:PropertyShape ;
  rdfs:label "maxInclusive" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:maxInclusive .

:PropertyShape.maxLength
  a sh:PropertyShape ;
  rdfs:label "maxLength" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:maxLength .

:PropertyShape.message
  a sh:PropertyShape ;
  rdfs:label "message" ;
  sh:nodeKind sh:Literal ;
  sh:path sh:message .

:PropertyShape.minCount
  a sh:PropertyShape ;
  rdfs:label "minCount" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:minCount .

:PropertyShape.minExclusive
  a sh:PropertyShape ;
  rdfs:label "minExclusive" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:minExclusive .

:PropertyShape.minInclusive
  a sh:PropertyShape ;
  rdfs:label "minInclusive" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:minInclusive .

:PropertyShape.minLength
  a sh:PropertyShape ;
  rdfs:label "minLength" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:minLength .

:PropertyShape.name
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:name .

:PropertyShape.nodeKind
  a sh:PropertyShape ;
  rdfs:label "nodeKind" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:nodeKind .

:PropertyShape.order
  a sh:PropertyShape ;
  rdfs:label "order" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:order .

:PropertyShape.path
  a sh:PropertyShape ;
  rdfs:label "path" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path sh:path .

:PropertyShape.pattern
  a sh:PropertyShape ;
  rdfs:label "pattern" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:pattern .

:PropertyShape.properties
  a sh:PropertyShape ;
  rdfs:label "properties" ;
  sh:node :PropertyShape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:property ;
  core:contains "true"^^xsd:boolean .

:PropertyShape.qualifiedMaxCount
  a sh:PropertyShape ;
  rdfs:label "qualifiedMaxCount" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:qualifiedMaxCount .

:PropertyShape.qualifiedMinCount
  a sh:PropertyShape ;
  rdfs:label "qualifiedMinCount" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:qualifiedMinCount .

:PropertyShape.qualifiedValueShape
  a sh:PropertyShape ;
  rdfs:label "qualifiedValueShape" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :NodeShape ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path sh:qualifiedValueShape .

:PropertyShape.severity
  a sh:PropertyShape ;
  rdfs:label "severity" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:severity .

:PropertyShape.uniqueLang
  a sh:PropertyShape ;
  rdfs:label "uniqueLang" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path sh:uniqueLang .

:PropertyShape.valueShape
  a sh:PropertyShape ;
  rdfs:label "valueShape" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node :NodeShape ;
  sh:nodeKind sh:IRI ;
  sh:path sh:node .

:Shape
  a sh:NodeShape ;
  sh:property :Shape.label ;
  sh:property :Shape.type .

:Shape.label
  a sh:PropertyShape ;
  rdfs:label "label" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path rdfs:label .

:Shape.type
  a sh:PropertyShape ;
  rdfs:label "type" ;
  sh:node :Shape ;
  sh:nodeKind sh:IRI ;
  sh:path rdf:type .

:ShapesGraph
  a sh:NodeShape ;
  rdfs:comment "The registry record of a package's shapes graph. (graph registry, shapes graph)" ;
  sh:property :ShapesGraph.package ;
  sh:property :ShapesGraph.packageHashes ;
  sh:property :ShapesGraph.version ;
  sh:targetClass core:ShapesGraph ;
  core:isExtending :NamedGraph .

:ShapesGraph.package
  a sh:PropertyShape ;
  rdfs:label "package" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:package .

:ShapesGraph.packageHashes
  a sh:PropertyShape ;
  rdfs:label "packageHashes" ;
  sh:datatype xsd:string ;
  sh:nodeKind sh:Literal ;
  sh:path core:packageHash .

:ShapesGraph.version
  a sh:PropertyShape ;
  rdfs:label "version" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path core:version .
```

#### `turtle.packages/package`

A package: its shape namespace is the empty prefix.

```ts
packageShapesTurtle(FIELD_PACKAGE, {prefixes: {field: FIELD}})
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

```turtle
@prefix : <https://linked.cm/shape/field-notes/> .
@prefix core: <https://linked.cm/ont/core/> .
@prefix field: <https://example.org/field/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

:Article
  a sh:NodeShape ;
  sh:closed "true"^^xsd:boolean ;
  sh:ignoredProperties :Article.ignoredProperties.0 ;
  sh:property :Article.author ;
  sh:property :Article.contributors ;
  sh:property :Article.embargo ;
  sh:property :Article.extra ;
  sh:property :Article.keywords ;
  sh:property :Article.license ;
  sh:property :Article.location ;
  sh:property :Article.mainTopic ;
  sh:property :Article.published ;
  sh:property :Article.publishedOn ;
  sh:property :Article.publisher ;
  sh:property :Article.rating ;
  sh:property :Article.references ;
  sh:property :Article.related ;
  sh:property :Article.sections ;
  sh:property :Article.sources ;
  sh:property :Article.status ;
  sh:property :Article.tags ;
  sh:property :Article.title ;
  sh:property :Article.topics ;
  sh:property :Article.updatedAt ;
  sh:property :Article.wordCount ;
  sh:targetClass field:Article ;
  core:isExtending :Entry .

:Article.author
  a sh:PropertyShape ;
  rdfs:label "author" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/Person> ;
  sh:nodeKind sh:IRI ;
  sh:path field:author .

:Article.contributors
  a sh:PropertyShape ;
  rdfs:label "contributors" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/List> ;
  sh:path field:contributor ;
  core:contains "true"^^xsd:boolean .

:Article.embargo
  a sh:PropertyShape ;
  rdfs:label "embargo" ;
  sh:datatype xsd:time ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:embargo .

:Article.extra
  a sh:PropertyShape ;
  rdfs:label "extra" ;
  sh:path field:extra .

:Article.ignoredProperties.0
  a rdf:List ;
  rdf:first field:importedFrom ;
  rdf:rest rdf:nil .

:Article.keywords
  a sh:PropertyShape ;
  rdfs:label "keywords" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/List> ;
  sh:path field:keyword ;
  core:contains "true"^^xsd:boolean .

:Article.license
  a sh:PropertyShape ;
  rdfs:label "license" ;
  sh:in :Article.license.in.0 ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:IRI ;
  sh:path field:license .

:Article.license.in.0
  a rdf:List ;
  rdf:first field:CC0 ;
  rdf:rest :Article.license.in.1 .

:Article.license.in.1
  a rdf:List ;
  rdf:first field:CC-BY ;
  rdf:rest rdf:nil .

:Article.location
  a sh:PropertyShape ;
  rdfs:label "location" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:BlankNodeOrIRI ;
  sh:path field:location .

:Article.mainTopic
  a sh:PropertyShape ;
  rdfs:label "mainTopic" ;
  sh:class field:Topic ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:IRI ;
  sh:path field:mainTopic .

:Article.published
  a sh:PropertyShape ;
  rdfs:label "published" ;
  sh:datatype xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:published .

:Article.publishedOn
  a sh:PropertyShape ;
  rdfs:label "publishedOn" ;
  sh:datatype xsd:date ;
  sh:lessThan field:expiresAt ;
  sh:lessThanOrEquals field:updatedAt ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:publishedOn .

:Article.publisher
  a sh:PropertyShape ;
  rdfs:label "publisher" ;
  sh:hasValue field:FieldPress ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:IRI ;
  sh:path field:publisher .

:Article.rating
  a sh:PropertyShape ;
  rdfs:label "rating" ;
  sh:datatype xsd:decimal ;
  sh:maxCount "1"^^xsd:integer ;
  sh:maxInclusive "5"^^xsd:integer ;
  sh:minInclusive "0"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:rating .

:Article.references
  a sh:PropertyShape ;
  rdfs:label "references" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:node <https://linked.cm/shape/core/List> ;
  sh:path field:reference ;
  core:contains "true"^^xsd:boolean .

:Article.related
  a sh:PropertyShape ;
  rdfs:label "related" ;
  sh:node :Article ;
  sh:nodeKind sh:IRI ;
  sh:path field:related .

:Article.sections
  a sh:PropertyShape ;
  rdfs:label "sections" ;
  sh:node :Section ;
  sh:nodeKind sh:IRI ;
  sh:path field:section ;
  core:contains "true"^^xsd:boolean .

:Article.sources
  a sh:PropertyShape ;
  rdfs:label "sources" ;
  sh:nodeKind sh:IRIOrLiteral ;
  sh:path field:source .

:Article.status
  a sh:PropertyShape ;
  rdfs:label "status" ;
  sh:defaultValue "draft" ;
  sh:in :Article.status.in.0 ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:status .

:Article.status.in.0
  a rdf:List ;
  rdf:first "draft" ;
  rdf:rest :Article.status.in.1 .

:Article.status.in.1
  a rdf:List ;
  rdf:first "published" ;
  rdf:rest :Article.status.in.2 .

:Article.status.in.2
  a rdf:List ;
  rdf:first "archived" ;
  rdf:rest rdf:nil .

:Article.tags
  a sh:PropertyShape ;
  rdfs:label "tags" ;
  sh:disjoint field:title ;
  sh:nodeKind sh:Literal ;
  sh:path field:tag .

:Article.title
  a sh:PropertyShape ;
  rdfs:label "title" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:minLength "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:title .

:Article.topics
  a sh:PropertyShape ;
  rdfs:label "topics" ;
  sh:class field:Topic ;
  sh:nodeKind sh:IRI ;
  sh:path field:topic .

:Article.updatedAt
  a sh:PropertyShape ;
  rdfs:label "updatedAt" ;
  sh:datatype xsd:dateTime ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:updatedAt .

:Article.wordCount
  a sh:PropertyShape ;
  rdfs:label "wordCount" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:maxExclusive "1000000"^^xsd:integer ;
  sh:minExclusive "0"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:wordCount .

:Entry
  a sh:NodeShape ;
  rdfs:comment "Anything with a code." ;
  sh:property :Entry.code ;
  sh:property :Entry.createdAt ;
  sh:property :Entry.legacyId ;
  sh:property :Entry.remarks ;
  sh:targetClass field:Entry ;
  core:sharedTargetClass "true"^^xsd:boolean .

:Entry.code
  a sh:PropertyShape ;
  rdfs:label "code" ;
  sh:datatype xsd:string ;
  sh:description "The code printed on the label." ;
  sh:flags "i" ;
  sh:group field:IdentityGroup ;
  sh:maxCount "1"^^xsd:integer ;
  sh:maxLength "12"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:minLength "4"^^xsd:integer ;
  sh:name "Code" ;
  sh:nodeKind sh:Literal ;
  sh:order "1"^^xsd:integer ;
  sh:path field:code ;
  sh:pattern "^[a-z]{2}-\\d+$" ;
  core:displayRank "1"^^xsd:integer .

:Entry.createdAt
  a sh:PropertyShape ;
  rdfs:label "createdAt" ;
  sh:datatype xsd:dateTime ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:createdAt ;
  core:displayHidden "true"^^xsd:boolean .

:Entry.legacyId
  a sh:PropertyShape ;
  rdfs:label "legacyId" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:legacyId .

:Entry.remarks
  a sh:PropertyShape ;
  rdfs:label "remarks" ;
  sh:deactivated "true"^^xsd:boolean ;
  sh:nodeKind sh:Literal ;
  sh:path field:remark .

:IndexCard
  a sh:NodeShape ;
  sh:property :IndexCard.heading ;
  sh:targetClass field:Trail .

:IndexCard.heading
  a sh:PropertyShape ;
  rdfs:label "heading" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:heading .

:PressRelease
  a sh:NodeShape ;
  sh:property :PressRelease.contacts ;
  sh:property :PressRelease.legacyId ;
  sh:property :PressRelease.title ;
  sh:targetClass field:PressRelease ;
  core:isExtending :Article .

:PressRelease.contacts
  a sh:PropertyShape ;
  rdfs:label "contacts" ;
  sh:datatype xsd:string ;
  sh:maxCount "3"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:contact .

:PressRelease.legacyId
  a sh:PropertyShape ;
  rdfs:label "legacyId" ;
  sh:maxCount "0"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:legacyId .

:PressRelease.title
  a sh:PropertyShape ;
  rdfs:label "title" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:maxLength "80"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:title .

:Section
  a sh:NodeShape ;
  sh:property :Section.heading ;
  sh:property :Section.position ;
  sh:property :Section.subsections ;
  sh:targetClass field:Section ;
  core:dependent "true"^^xsd:boolean .

:Section.heading
  a sh:PropertyShape ;
  rdfs:label "heading" ;
  sh:datatype xsd:string ;
  sh:maxCount "1"^^xsd:integer ;
  sh:minCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:heading .

:Section.position
  a sh:PropertyShape ;
  rdfs:label "position" ;
  sh:datatype xsd:integer ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:position .

:Section.subsections
  a sh:PropertyShape ;
  rdfs:label "subsections" ;
  sh:node :Section ;
  sh:nodeKind sh:IRI ;
  sh:path field:subsection ;
  core:contains "true"^^xsd:boolean .

:Specimen
  a sh:NodeShape ;
  rdfs:comment "Line one.\nA \"quoted\" word, a back\\slash, a\ttab: é ☕ 🎉" ;
  sh:property :Specimen.active ;
  sh:property :Specimen.amount ;
  sh:property :Specimen.awkward ;
  sh:property :Specimen.code ;
  sh:property :Specimen.habitats ;
  sh:property :Specimen.levels ;
  sh:property :Specimen.marks ;
  sh:property :Specimen.opensAt ;
  sh:property :Specimen.seenOn ;
  sh:targetClass field:Specimen .

:Specimen.active
  a sh:PropertyShape ;
  rdfs:label "active" ;
  sh:datatype xsd:boolean ;
  sh:defaultValue "false"^^xsd:boolean ;
  sh:hasValue "true"^^xsd:boolean ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:active .

:Specimen.amount
  a sh:PropertyShape ;
  rdfs:label "amount" ;
  sh:datatype xsd:decimal ;
  sh:defaultValue "1e-7"^^xsd:double ;
  sh:maxExclusive "1e+21"^^xsd:integer ;
  sh:minInclusive "-0.5"^^xsd:double ;
  sh:nodeKind sh:Literal ;
  sh:path field:amount .

:Specimen.awkward
  a sh:PropertyShape ;
  rdfs:label "awkward" ;
  sh:defaultValue field: ;
  sh:hasValue <https://example.org/field/ends-with.> ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/field/a/b> .

:Specimen.code
  a sh:PropertyShape ;
  rdfs:label "code" ;
  sh:nodeKind sh:Literal ;
  sh:order "0"^^xsd:integer ;
  sh:path field:code ;
  sh:pattern "^\\d+\\/\"[\\\\w]\"$" ;
  core:displayHidden "false"^^xsd:boolean ;
  core:displayRank "2"^^xsd:integer .

:Specimen.habitats
  a sh:PropertyShape ;
  rdfs:label "habitats" ;
  sh:class field:Habitat ;
  sh:minCount "0"^^xsd:integer ;
  sh:nodeKind sh:BlankNode ;
  sh:path field:habitat .

:Specimen.levels
  a sh:PropertyShape ;
  rdfs:label "levels" ;
  sh:datatype xsd:integer ;
  sh:hasValue "3"^^xsd:integer ;
  sh:in :Specimen.levels.in.0 ;
  sh:nodeKind sh:Literal ;
  sh:path field:level .

:Specimen.levels.in.0
  a rdf:List ;
  rdf:first "3"^^xsd:integer ;
  rdf:rest :Specimen.levels.in.1 .

:Specimen.levels.in.1
  a rdf:List ;
  rdf:first "1"^^xsd:integer ;
  rdf:rest :Specimen.levels.in.2 .

:Specimen.levels.in.2
  a rdf:List ;
  rdf:first "2.5"^^xsd:double ;
  rdf:rest rdf:nil .

:Specimen.marks
  a sh:PropertyShape ;
  rdfs:label "marks" ;
  sh:in :Specimen.marks.in.0 ;
  sh:nodeKind sh:Literal ;
  sh:path field:mark .

:Specimen.marks.in.0
  a rdf:List ;
  rdf:first "b" ;
  rdf:rest :Specimen.marks.in.1 .

:Specimen.marks.in.1
  a rdf:List ;
  rdf:first "a" ;
  rdf:rest :Specimen.marks.in.2 .

:Specimen.marks.in.2
  a rdf:List ;
  rdf:first "b" ;
  rdf:rest :Specimen.marks.in.3 .

:Specimen.marks.in.3
  a rdf:List ;
  rdf:first "" ;
  rdf:rest :Specimen.marks.in.4 .

:Specimen.marks.in.4
  a rdf:List ;
  rdf:first field:Mark ;
  rdf:rest :Specimen.marks.in.5 .

:Specimen.marks.in.5
  a rdf:List ;
  rdf:first "true"^^xsd:boolean ;
  rdf:rest rdf:nil .

:Specimen.opensAt
  a sh:PropertyShape ;
  rdfs:label "opensAt" ;
  sh:datatype xsd:time ;
  sh:defaultValue "09:30:00" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:opensAt .

:Specimen.seenOn
  a sh:PropertyShape ;
  rdfs:label "seenOn" ;
  sh:datatype xsd:date ;
  sh:defaultValue "2024-02-29T00:00:00.000Z"^^xsd:dateTime ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:seenOn .

:SubTopic
  a sh:NodeShape ;
  sh:property :SubTopic.scope ;
  sh:targetClass field:Topic ;
  core:isExtending :Topic .

:SubTopic.scope
  a sh:PropertyShape ;
  rdfs:label "scope" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:scope .

:Topic
  a sh:NodeShape ;
  rdfs:comment "A subject a note is about." ;
  sh:property :Topic.broader ;
  sh:property :Topic.name ;
  sh:targetClass field:Topic .

:Topic.broader
  a sh:PropertyShape ;
  rdfs:label "broader" ;
  sh:node :Topic ;
  sh:nodeKind sh:IRI ;
  sh:path field:broader .

:Topic.name
  a sh:PropertyShape ;
  rdfs:label "name" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:topicName .

:Trail
  a sh:NodeShape ;
  sh:property :Trail.alternative ;
  sh:property :Trail.grouped ;
  sh:property :Trail.iri ;
  sh:property :Trail.oneOrMore ;
  sh:property :Trail.prefixed ;
  sh:property :Trail.previous ;
  sh:property :Trail.sequence ;
  sh:property :Trail.sequenceList ;
  sh:property :Trail.single ;
  sh:property :Trail.stops ;
  sh:property :Trail.structured ;
  sh:property :Trail.zeroOrMore ;
  sh:property :Trail.zeroOrOne ;
  sh:targetClass field:Trail .

:Trail.alternative
  a sh:PropertyShape ;
  rdfs:label "alternative" ;
  sh:nodeKind sh:Literal ;
  sh:path [ sh:alternativePath ( field:a ( field:b field:c ) ) ] .

:Trail.grouped
  a sh:PropertyShape ;
  rdfs:label "grouped" ;
  sh:nodeKind sh:Literal ;
  sh:path ( [ sh:alternativePath ( field:a [ sh:inversePath field:b ] ) ] [ sh:oneOrMorePath field:c ] ) .

:Trail.iri
  a sh:PropertyShape ;
  rdfs:label "iri" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:iri .

:Trail.oneOrMore
  a sh:PropertyShape ;
  rdfs:label "oneOrMore" ;
  sh:node :Trail ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:oneOrMorePath field:next ] .

:Trail.prefixed
  a sh:PropertyShape ;
  rdfs:label "prefixed" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path field:prefixed .

:Trail.previous
  a sh:PropertyShape ;
  rdfs:label "previous" ;
  sh:node :Trail ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:inversePath field:next ] .

:Trail.sequence
  a sh:PropertyShape ;
  rdfs:label "sequence" ;
  sh:nodeKind sh:Literal ;
  sh:path ( field:a field:b ) .

:Trail.sequenceList
  a sh:PropertyShape ;
  rdfs:label "sequenceList" ;
  sh:nodeKind sh:Literal ;
  sh:path ( field:a field:b field:c ) .

:Trail.single
  a sh:PropertyShape ;
  rdfs:label "single" ;
  sh:equals field:iri ;
  sh:nodeKind sh:Literal ;
  sh:path field:single .

:Trail.stops
  a sh:PropertyShape ;
  rdfs:label "stops" ;
  sh:node :Trail ;
  sh:nodeKind sh:IRI ;
  sh:path ( field:stage field:stop ) ;
  core:contains "true"^^xsd:boolean .

:Trail.structured
  a sh:PropertyShape ;
  rdfs:label "structured" ;
  sh:nodeKind sh:Literal ;
  sh:path [ sh:alternativePath ( [ sh:inversePath field:a ] [ sh:zeroOrOnePath ( field:b field:c ) ] ) ] .

:Trail.zeroOrMore
  a sh:PropertyShape ;
  rdfs:label "zeroOrMore" ;
  sh:node :Trail ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:zeroOrMorePath field:next ] .

:Trail.zeroOrOne
  a sh:PropertyShape ;
  rdfs:label "zeroOrOne" ;
  sh:node :Trail ;
  sh:nodeKind sh:IRI ;
  sh:path [ sh:zeroOrOnePath field:next ] .
```

`FIELD_PACKAGE` is `@example/Field_Notes`, `FIELD` is `https://example.org/field/`. Registered: every fixture but `Route`.

#### `turtle.packages/base-uri`

A package with a root of its own.

```ts
packageShapesTurtle(ACME_PACKAGE)
```

```turtle
@prefix : <https://acme.example.org/shape/acme-inventory/> .
@prefix core: <https://linked.cm/ont/core/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

:Crate
  a sh:NodeShape ;
  sh:property :Crate.lids .

:Crate.lids
  a sh:PropertyShape ;
  rdfs:label "lids" ;
  sh:node :Crate ;
  sh:nodeKind sh:IRI ;
  sh:path <https://example.org/field/lid> ;
  core:contains "true"^^xsd:boolean .

:Part
  a sh:NodeShape ;
  sh:property :Part.sku .

:Part.sku
  a sh:PropertyShape ;
  rdfs:label "sku" ;
  sh:maxCount "1"^^xsd:integer ;
  sh:nodeKind sh:Literal ;
  sh:path <https://example.org/field/sku> .
```

`ACME_PACKAGE` is `acme.inventory`.

#### `turtle.packages/unknown`

A package without shapes.

```ts
packageShapesTurtle('nothing')
```

`null`: nothing to write.

#### `turtle.packages/negated-path`

One path SHACL cannot express refuses the whole package.

```ts
packageShapesTurtle(FIELD_PACKAGE)
```

Refused:

```text
negatedPropertySet cannot be serialized to SHACL sh:path — no SHACL representation.
```

## shape-hash.values

The canonical text of create data, by kind of value.

#### `shape-hash.values/empty`

Nothing.

```ts
({iri: T, data: {}})
```

```text
linked-shape-sync/6
{"data":{},"iri":"https://example.org/T"}
```

SHA-256: `2ebd4649f0078b36472f3eccae0047561cddc230d98b204dd822c0237ce42281`

#### `shape-hash.values/strings`

Strings as in the JSON.

```ts
({iri: T, data: {name: 'a "b"\n\\ é ☕ 🎉 \u2028 \u0001'}})
```

```text
linked-shape-sync/6
{"data":{"name":"a \"b\"\n\\ é ☕ 🎉   \u0001"},"iri":"https://example.org/T"}
```

SHA-256: `7b7ea5232729578d1869145c8747efbbad9dd72ae3f608a135cff4754ae8ead7`

#### `shape-hash.values/numbers`

Numbers.

```ts
({iri: T, data: {a: 0, b: -0, c: 1.5, d: 1e21, e: 1e-7, f: -3, g: 100}})
```

```text
linked-shape-sync/6
{"data":{"a":n:0,"b":n:0,"c":n:1.5,"d":n:1e+21,"e":n:1e-7,"f":n:-3,"g":n:100},"iri":"https://example.org/T"}
```

SHA-256: `2d4385ff26078ea824dfa558fbd5022ea29405e26a2332968c522a9c5c33c14d`

#### `shape-hash.values/booleans`

Booleans.

```ts
({iri: T, data: {closed: true, deactivated: false}})
```

```text
linked-shape-sync/6
{"data":{"closed":b:true,"deactivated":b:false},"iri":"https://example.org/T"}
```

SHA-256: `23948acff9394b897dc261b01d961269f47b699e44743f66de6308ee4e8cf624`

#### `shape-hash.values/dates`

Dates.

```ts
({iri: T, data: {defaultValue: new Date('2024-02-29T10:00:00.000Z')}})
```

```text
linked-shape-sync/6
{"data":{"defaultValue":d:2024-02-29T10:00:00.000Z},"iri":"https://example.org/T"}
```

SHA-256: `0abc1ec5019f2ade6c0f2af24059c7002ca51b9faa9a3132a02401aaf34e32d2`

#### `shape-hash.values/nothing`

`null` stays, "undefined" is no key.

```ts
({iri: T, data: {a: null, b: undefined, c: [undefined, null]}})
```

```text
linked-shape-sync/6
{"data":{"a":null,"c":[null,null]},"iri":"https://example.org/T"}
```

SHA-256: `17827d4565f3a6e7bd55db1fcb99a4426b752c80239c47c90c8daba3473fde22`

#### `shape-hash.values/keys`

Keys sorted by UTF-16 code unit.

```ts
({iri: T, data: {b: 1, a: 1, B: 1, _: 1, ab: 1, '\uffee': 1, '🎉': 1}})
```

```text
linked-shape-sync/6
{"data":{"B":n:1,"_":n:1,"a":n:1,"ab":n:1,"b":n:1,"🎉":n:1,"￮":n:1},"iri":"https://example.org/T"}
```

SHA-256: `62615d93f8add98977c3dbc6f36866e9f3ee64ff078a625001250377520fd52a`

#### `shape-hash.values/sets`

A list of values is a set: its items sorted by their canonical text, repeats kept.

```ts
({
  iri: T,
  data: {message: ['b', 'a', 'b'], targetSubjectsOf: [{id: 'x:2'}, {id: 'x:1'}], mixed: [10, 9, '9', true]},
})
```

```text
linked-shape-sync/6
{"data":{"message":["a","b","b"],"mixed":["9",b:true,n:10,n:9],"targetSubjectsOf":[{"id":"x:1"},{"id":"x:2"}]},"iri":"https://example.org/T"}
```

SHA-256: `f79d9bf872f0fdd48b08b48ce88071dbe397eac24ecfcc7f938c41bba9fe6eab`

#### `shape-hash.values/ordered`

A list property (`in`, `ignoredProperties`) keeps its order.

```ts
({
  iri: T,
  data: {ignoredProperties: [{id: 'x:2'}, {id: 'x:1'}], properties: [{__id: 'x:p', in: ['b', 'a', 'b', 1]}]},
})
```

```text
linked-shape-sync/6
{"data":{"ignoredProperties":({"id":"x:2"},{"id":"x:1"}),"properties":[{"__id":"x:p","in":("b","a","b",n:1)}]},"iri":"https://example.org/T"}
```

SHA-256: `228a4ef46df6a3e8cb1a5e282ff496f75fecec5cb841f5377910a7dcd6c03e90`

#### `shape-hash.values/shapes`

A shape by its IRI.

```ts
({iri: T, data: {path: {shape: PathNode, inversePath: {id: 'x:p'}}}})
```

```text
linked-shape-sync/6
{"data":{"path":{"inversePath":{"id":"x:p"},"shape":c:"https://linked.cm/shape/core/PathNode"}},"iri":"https://example.org/T"}
```

SHA-256: `216e10ded97435317436b7270b36ed6869cdc27b2b22b56d0bc61a880e721a74`

#### `shape-hash.values/cells`

List cells.

```ts
({iri: T, data: {andShapes: rdfList([{id: 'x:2'}, {id: 'x:1'}], {base: 'x:s.and'})}})
```

```text
linked-shape-sync/6
{"data":{"andShapes":{"__id":"x:s.and.0","first":{"id":"x:2"},"rest":{"__id":"x:s.and.1","first":{"id":"x:1"},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/List"},"shape":c:"https://linked.cm/shape/core/List"}},"iri":"https://example.org/T"}
```

SHA-256: `846edba0b81fa9ea7ffd2d940200ad15638486ac81892fd5b5e8217aaa4eb149`

## shape-hash.shapes

The hash of every fixture shape a sync accepts.

#### `shape-hash.shapes/Topic`

The shape Topic.

```ts
shapeSyncHash(buildNodeShapeData(Topic.shape, Topic.shape.id), Topic.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"A subject a note is about.","properties":[{"__id":"https://linked.cm/shape/field-notes/Topic.broader","label":"broader","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://example.org/field/broader"},"valueShape":{"id":"https://linked.cm/shape/field-notes/Topic"}},{"__id":"https://linked.cm/shape/field-notes/Topic.name","label":"name","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/topicName"}}],"targetClass":{"id":"https://example.org/field/Topic"}},"iri":"https://linked.cm/shape/field-notes/Topic"}
```

SHA-256: `3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be`

#### `shape-hash.shapes/Section`

The shape Section.

```ts
shapeSyncHash(buildNodeShapeData(Section.shape, Section.shape.id), Section.shape.id)
```

```text
linked-shape-sync/6
{"data":{"dependent":b:true,"generatedShapes":[{"__id":"https://linked.cm/shape/field-notes/Section.subsections.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/field-notes/Section.subsections.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"https://example.org/field/subsection"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"https://example.org/field/Section"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"https://example.org/field/subsection"}]}],"properties":[{"__id":"https://linked.cm/shape/field-notes/Section.heading","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"heading","maxCount":n:1,"minCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/heading"}},{"__id":"https://linked.cm/shape/field-notes/Section.position","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"position","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/position"}},{"__id":"https://linked.cm/shape/field-notes/Section.subsections","contains":b:true,"label":"subsections","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://example.org/field/subsection"},"valueShape":{"id":"https://linked.cm/shape/field-notes/Section"}}],"targetClass":{"id":"https://example.org/field/Section"}},"iri":"https://linked.cm/shape/field-notes/Section"}
```

SHA-256: `ed5c7a336556ee8ab6d37771466e2eb59bb9546d7f4ea458bf8cca9136f3fdc1`

#### `shape-hash.shapes/Entry`

The shape Entry.

```ts
shapeSyncHash(buildNodeShapeData(Entry.shape, Entry.shape.id), Entry.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"Anything with a code.","properties":[{"__id":"https://linked.cm/shape/field-notes/Entry.code","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"description":"The code printed on the label.","displayRank":n:1,"flags":"i","group":{"id":"https://example.org/field/IdentityGroup"},"label":"code","maxCount":n:1,"maxLength":n:12,"minCount":n:1,"minLength":n:4,"name":"Code","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"order":n:1,"path":{"id":"https://example.org/field/code"},"pattern":"^[a-z]{2}-\\d+$"},{"__id":"https://linked.cm/shape/field-notes/Entry.createdAt","datatype":{"id":"http://www.w3.org/2001/XMLSchema#dateTime"},"displayHidden":b:true,"label":"createdAt","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/createdAt"}},{"__id":"https://linked.cm/shape/field-notes/Entry.legacyId","label":"legacyId","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/legacyId"}},{"__id":"https://linked.cm/shape/field-notes/Entry.remarks","deactivated":b:true,"label":"remarks","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/remark"}}],"sharedTargetClass":b:true,"targetClass":{"id":"https://example.org/field/Entry"}},"iri":"https://linked.cm/shape/field-notes/Entry"}
```

SHA-256: `6db9d376b2d751fc637614a0fbcf0de1380c3b2dfe45211193937265d2b78864`

#### `shape-hash.shapes/Article`

The shape Article.

```ts
shapeSyncHash(buildNodeShapeData(Article.shape, Article.shape.id), Article.shape.id)
```

```text
linked-shape-sync/6
{"data":{"closed":b:true,"extends":{"id":"https://linked.cm/shape/field-notes/Entry"},"generatedShapes":[{"__id":"https://linked.cm/shape/field-notes/Article.contributors.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/field-notes/Article.contributors.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"https://example.org/field/contributor"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"https://example.org/field/Article"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"https://example.org/field/contributor"}]},{"__id":"https://linked.cm/shape/field-notes/Article.keywords.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/field-notes/Article.keywords.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"https://example.org/field/keyword"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"https://example.org/field/Article"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"https://example.org/field/keyword"}]},{"__id":"https://linked.cm/shape/field-notes/Article.references.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/field-notes/Article.references.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"https://example.org/field/reference"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"https://example.org/field/Article"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"https://example.org/field/reference"}]},{"__id":"https://linked.cm/shape/field-notes/Article.sections.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/field-notes/Article.sections.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"https://example.org/field/section"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"https://example.org/field/Article"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"https://example.org/field/section"}]}],"ignoredProperties":({"id":"https://example.org/field/importedFrom"}),"properties":[{"__id":"https://linked.cm/shape/field-notes/Article.author","label":"author","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://example.org/field/author"},"valueShape":{"id":"https://linked.cm/shape/core/Person"}},{"__id":"https://linked.cm/shape/field-notes/Article.contributors","contains":b:true,"label":"contributors","maxCount":n:1,"path":{"id":"https://example.org/field/contributor"},"valueShape":{"id":"https://linked.cm/shape/core/List"}},{"__id":"https://linked.cm/shape/field-notes/Article.embargo","datatype":{"id":"http://www.w3.org/2001/XMLSchema#time"},"label":"embargo","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/embargo"}},{"__id":"https://linked.cm/shape/field-notes/Article.extra","label":"extra","path":{"id":"https://example.org/field/extra"}},{"__id":"https://linked.cm/shape/field-notes/Article.keywords","contains":b:true,"label":"keywords","maxCount":n:1,"path":{"id":"https://example.org/field/keyword"},"valueShape":{"id":"https://linked.cm/shape/core/List"}},{"__id":"https://linked.cm/shape/field-notes/Article.license","in":({"id":"https://example.org/field/CC0"},{"id":"https://example.org/field/CC-BY"}),"label":"license","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://example.org/field/license"}},{"__id":"https://linked.cm/shape/field-notes/Article.location","label":"location","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"https://example.org/field/location"}},{"__id":"https://linked.cm/shape/field-notes/Article.mainTopic","class":{"id":"https://example.org/field/Topic"},"label":"mainTopic","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://example.org/field/mainTopic"}},{"__id":"https://linked.cm/shape/field-notes/Article.published","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"published","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/published"}},{"__id":"https://linked.cm/shape/field-notes/Article.publishedOn","datatype":{"id":"http://www.w3.org/2001/XMLSchema#date"},"label":"publishedOn","lessThan":{"id":"https://example.org/field/expiresAt"},"lessThanOrEquals":{"id":"https://example.org/field/updatedAt"},"maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/publishedOn"}},{"__id":"https://linked.cm/shape/field-notes/Article.publisher","hasValue":{"id":"https://example.org/field/FieldPress"},"label":"publisher","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://example.org/field/publisher"}},{"__id":"https://linked.cm/shape/field-notes/Article.rating","datatype":{"id":"http://www.w3.org/2001/XMLSchema#decimal"},"label":"rating","maxCount":n:1,"maxInclusive":n:5,"minInclusive":n:0,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/rating"}},{"__id":"https://linked.cm/shape/field-notes/Article.references","contains":b:true,"label":"references","maxCount":n:1,"path":{"id":"https://example.org/field/reference"},"valueShape":{"id":"https://linked.cm/shape/core/List"}},{"__id":"https://linked.cm/shape/field-notes/Article.related","label":"related","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://example.org/field/related"},"valueShape":{"id":"https://linked.cm/shape/field-notes/Article"}},{"__id":"https://linked.cm/shape/field-notes/Article.sections","contains":b:true,"label":"sections","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://example.org/field/section"},"valueShape":{"id":"https://linked.cm/shape/field-notes/Section"}},{"__id":"https://linked.cm/shape/field-notes/Article.sources","label":"sources","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRIOrLiteral"},"path":{"id":"https://example.org/field/source"}},{"__id":"https://linked.cm/shape/field-notes/Article.status","defaultValue":"draft","in":("draft","published","archived"),"label":"status","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/status"}},{"__id":"https://linked.cm/shape/field-notes/Article.tags","disjoint":{"id":"https://example.org/field/title"},"label":"tags","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/tag"}},{"__id":"https://linked.cm/shape/field-notes/Article.title","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"title","maxCount":n:1,"minCount":n:1,"minLength":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/title"}},{"__id":"https://linked.cm/shape/field-notes/Article.topics","class":{"id":"https://example.org/field/Topic"},"label":"topics","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://example.org/field/topic"}},{"__id":"https://linked.cm/shape/field-notes/Article.updatedAt","datatype":{"id":"http://www.w3.org/2001/XMLSchema#dateTime"},"label":"updatedAt","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/updatedAt"}},{"__id":"https://linked.cm/shape/field-notes/Article.wordCount","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"wordCount","maxCount":n:1,"maxExclusive":n:1000000,"minExclusive":n:0,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/wordCount"}}],"targetClass":{"id":"https://example.org/field/Article"}},"iri":"https://linked.cm/shape/field-notes/Article"}
```

SHA-256: `48a47968435dd8f3c8182d483669ae8b2d84406ce7da66f57cdb2f71ad81880e`

#### `shape-hash.shapes/PressRelease`

The shape PressRelease.

```ts
shapeSyncHash(buildNodeShapeData(PressReleaseShape.shape, PressReleaseShape.shape.id), PressReleaseShape.shape.id)
```

```text
linked-shape-sync/6
{"data":{"extends":{"id":"https://linked.cm/shape/field-notes/Article"},"properties":[{"__id":"https://linked.cm/shape/field-notes/PressRelease.contacts","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"contacts","maxCount":n:3,"minCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/contact"}},{"__id":"https://linked.cm/shape/field-notes/PressRelease.legacyId","label":"legacyId","maxCount":n:0,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/legacyId"}},{"__id":"https://linked.cm/shape/field-notes/PressRelease.title","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"title","maxCount":n:1,"maxLength":n:80,"minCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/title"}}],"targetClass":{"id":"https://example.org/field/PressRelease"}},"iri":"https://linked.cm/shape/field-notes/PressRelease"}
```

SHA-256: `64ba0ba83d3f52e66988d1a365c8c9cadadffc310a12ddfd463f7e86bf921a75`

#### `shape-hash.shapes/Part`

The shape Part.

```ts
shapeSyncHash(buildNodeShapeData(Part.shape, Part.shape.id), Part.shape.id)
```

```text
linked-shape-sync/6
{"data":{"properties":[{"__id":"https://acme.example.org/shape/acme-inventory/Part.sku","label":"sku","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/sku"}}]},"iri":"https://acme.example.org/shape/acme-inventory/Part"}
```

SHA-256: `62d1a307f3cb4cbc53acc042d07f21e929fe38ebc91537e0d74c622251f1ac6c`

#### `shape-hash.shapes/SubTopic`

The shape SubTopic.

```ts
shapeSyncHash(buildNodeShapeData(SubTopic.shape, SubTopic.shape.id), SubTopic.shape.id)
```

```text
linked-shape-sync/6
{"data":{"extends":{"id":"https://linked.cm/shape/field-notes/Topic"},"properties":[{"__id":"https://linked.cm/shape/field-notes/SubTopic.scope","label":"scope","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/scope"}}],"targetClass":{"id":"https://example.org/field/Topic"}},"iri":"https://linked.cm/shape/field-notes/SubTopic"}
```

SHA-256: `d92afc5c3d25d285a48bb20bb64a7f0af072ca8107381216533c356b8c33183f`

#### `shape-hash.shapes/IndexCard`

The shape IndexCard.

```ts
shapeSyncHash(buildNodeShapeData(IndexCard.shape, IndexCard.shape.id), IndexCard.shape.id)
```

```text
linked-shape-sync/6
{"data":{"properties":[{"__id":"https://linked.cm/shape/field-notes/IndexCard.heading","label":"heading","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/heading"}}],"targetClass":{"id":"https://example.org/field/Trail"}},"iri":"https://linked.cm/shape/field-notes/IndexCard"}
```

SHA-256: `9c3e1828eb418c2c9387af621f770d01ea9167bf1422a315d356046b54cf984d`

#### `shape-hash.shapes/Trail`

The shape Trail.

```ts
shapeSyncHash(buildNodeShapeData(Trail.shape, Trail.shape.id), Trail.shape.id)
```

```text
linked-shape-sync/6
{"data":{"properties":[{"__id":"https://linked.cm/shape/field-notes/Trail.alternative","label":"alternative","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"alternativePath":{"first":{"id":"https://example.org/field/a"},"rest":{"first":{"first":{"id":"https://example.org/field/b"},"rest":{"first":{"id":"https://example.org/field/c"},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathList"},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathNode"}},{"__id":"https://linked.cm/shape/field-notes/Trail.grouped","label":"grouped","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"first":{"alternativePath":{"first":{"id":"https://example.org/field/a"},"rest":{"first":{"inversePath":{"id":"https://example.org/field/b"},"shape":c:"https://linked.cm/shape/core/PathNode"},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathNode"},"rest":{"first":{"oneOrMorePath":{"id":"https://example.org/field/c"},"shape":c:"https://linked.cm/shape/core/PathNode"},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathList"}},{"__id":"https://linked.cm/shape/field-notes/Trail.iri","label":"iri","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/iri"}},{"__id":"https://linked.cm/shape/field-notes/Trail.oneOrMore","label":"oneOrMore","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"oneOrMorePath":{"id":"https://example.org/field/next"},"shape":c:"https://linked.cm/shape/core/PathNode"},"valueShape":{"id":"https://linked.cm/shape/field-notes/Trail"}},{"__id":"https://linked.cm/shape/field-notes/Trail.prefixed","label":"prefixed","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/prefixed"}},{"__id":"https://linked.cm/shape/field-notes/Trail.previous","label":"previous","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"inversePath":{"id":"https://example.org/field/next"},"shape":c:"https://linked.cm/shape/core/PathNode"},"valueShape":{"id":"https://linked.cm/shape/field-notes/Trail"}},{"__id":"https://linked.cm/shape/field-notes/Trail.sequence","label":"sequence","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"first":{"id":"https://example.org/field/a"},"rest":{"first":{"id":"https://example.org/field/b"},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathList"}},{"__id":"https://linked.cm/shape/field-notes/Trail.sequenceList","label":"sequenceList","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"first":{"id":"https://example.org/field/a"},"rest":{"first":{"id":"https://example.org/field/b"},"rest":{"first":{"id":"https://example.org/field/c"},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathList"}},{"__id":"https://linked.cm/shape/field-notes/Trail.single","equalsConstraint":{"id":"https://example.org/field/iri"},"label":"single","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/single"}},{"__id":"https://linked.cm/shape/field-notes/Trail.stops","contains":b:true,"label":"stops","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"first":{"id":"https://example.org/field/stage"},"rest":{"first":{"id":"https://example.org/field/stop"},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathList"},"valueShape":{"id":"https://linked.cm/shape/field-notes/Trail"}},{"__id":"https://linked.cm/shape/field-notes/Trail.structured","label":"structured","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"alternativePath":{"first":{"inversePath":{"id":"https://example.org/field/a"},"shape":c:"https://linked.cm/shape/core/PathNode"},"rest":{"first":{"shape":c:"https://linked.cm/shape/core/PathNode","zeroOrOnePath":{"first":{"id":"https://example.org/field/b"},"rest":{"first":{"id":"https://example.org/field/c"},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathList"}},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathList"},"shape":c:"https://linked.cm/shape/core/PathNode"}},{"__id":"https://linked.cm/shape/field-notes/Trail.zeroOrMore","label":"zeroOrMore","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"shape":c:"https://linked.cm/shape/core/PathNode","zeroOrMorePath":{"id":"https://example.org/field/next"}},"valueShape":{"id":"https://linked.cm/shape/field-notes/Trail"}},{"__id":"https://linked.cm/shape/field-notes/Trail.zeroOrOne","label":"zeroOrOne","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"shape":c:"https://linked.cm/shape/core/PathNode","zeroOrOnePath":{"id":"https://example.org/field/next"}},"valueShape":{"id":"https://linked.cm/shape/field-notes/Trail"}}],"targetClass":{"id":"https://example.org/field/Trail"}},"iri":"https://linked.cm/shape/field-notes/Trail"}
```

SHA-256: `820941e24186e11737c616359aee4f060811d6e2b74f3c3ac7011575f35f42a8`

#### `shape-hash.shapes/Specimen`

The shape Specimen.

```ts
shapeSyncHash(buildNodeShapeData(Specimen.shape, Specimen.shape.id), Specimen.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"Line one.\nA \"quoted\" word, a back\\slash, a\ttab: é ☕ 🎉","properties":[{"__id":"https://linked.cm/shape/field-notes/Specimen.active","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"defaultValue":b:false,"hasValue":b:true,"label":"active","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/active"}},{"__id":"https://linked.cm/shape/field-notes/Specimen.amount","datatype":{"id":"http://www.w3.org/2001/XMLSchema#decimal"},"defaultValue":n:1e-7,"label":"amount","maxExclusive":n:1e+21,"minInclusive":n:-0.5,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/amount"}},{"__id":"https://linked.cm/shape/field-notes/Specimen.awkward","defaultValue":{"id":"https://example.org/field/"},"hasValue":{"id":"https://example.org/field/ends-with."},"label":"awkward","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://example.org/field/a/b"}},{"__id":"https://linked.cm/shape/field-notes/Specimen.code","displayHidden":b:false,"displayRank":n:2,"label":"code","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"order":n:0,"path":{"id":"https://example.org/field/code"},"pattern":"^\\d+\\/\"[\\\\w]\"$"},{"__id":"https://linked.cm/shape/field-notes/Specimen.habitats","class":{"id":"https://example.org/field/Habitat"},"label":"habitats","minCount":n:0,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNode"},"path":{"id":"https://example.org/field/habitat"}},{"__id":"https://linked.cm/shape/field-notes/Specimen.levels","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"hasValue":n:3,"in":(n:3,n:1,n:2.5),"label":"levels","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/level"}},{"__id":"https://linked.cm/shape/field-notes/Specimen.marks","in":("b","a","b","",{"id":"https://example.org/field/Mark"},b:true),"label":"marks","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/mark"}},{"__id":"https://linked.cm/shape/field-notes/Specimen.opensAt","datatype":{"id":"http://www.w3.org/2001/XMLSchema#time"},"defaultValue":"09:30:00","label":"opensAt","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/opensAt"}},{"__id":"https://linked.cm/shape/field-notes/Specimen.seenOn","datatype":{"id":"http://www.w3.org/2001/XMLSchema#date"},"defaultValue":d:2024-02-29T00:00:00.000Z,"label":"seenOn","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/seenOn"}}],"targetClass":{"id":"https://example.org/field/Specimen"}},"iri":"https://linked.cm/shape/field-notes/Specimen"}
```

SHA-256: `32cf24db12f88dadfeef7d391fa91b3689784f401922b385f5b80a45dd32b996`

#### `shape-hash.shapes/Crate`

The shape Crate.

```ts
shapeSyncHash(buildNodeShapeData(Crate.shape, Crate.shape.id), Crate.shape.id)
```

```text
linked-shape-sync/6
{"data":{"properties":[{"__id":"https://acme.example.org/shape/acme-inventory/Crate.lids","contains":b:true,"label":"lids","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://example.org/field/lid"},"valueShape":{"id":"https://acme.example.org/shape/acme-inventory/Crate"}}]},"iri":"https://acme.example.org/shape/acme-inventory/Crate"}
```

SHA-256: `52a6d65a358d18941d95bd1b44e78dfb45d5adeeeecc0ee184768f7fa3dab306`

#### `shape-hash.shapes/Extended`

The shape given as data.

```ts
shapeSyncHash(buildNodeShapeData(fromWire(Extended), Extended.id), Extended.id)
```

```text
linked-shape-sync/6
{"data":{"andShapes":{"__id":"https://linked.cm/shape/field-notes/Extended.and.0","first":{"id":"https://linked.cm/shape/field-notes/Topic"},"rest":{"__id":"https://linked.cm/shape/field-notes/Extended.and.1","first":{"id":"https://linked.cm/shape/field-notes/Entry"},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/List"},"shape":c:"https://linked.cm/shape/core/List"},"closed":b:false,"deactivated":b:false,"dependent":b:true,"extends":{"id":"https://linked.cm/shape/field-notes/Entry"},"message":["Not an extended entry","Zie de \"regels\""],"name":"Extended entry","notShape":{"id":"https://linked.cm/shape/field-notes/Route"},"properties":[{"__id":"https://linked.cm/shape/field-notes/Extended.nothing","in":(),"label":"nothing","languageIn":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"path":{"id":"https://example.org/field/nothing"}},{"__id":"https://linked.cm/shape/field-notes/Extended.summary","deactivated":b:true,"flags":"i","label":"summary","languageIn":{"__id":"https://linked.cm/shape/field-notes/Extended.summary.languageIn.0","first":"nl","rest":{"__id":"https://linked.cm/shape/field-notes/Extended.summary.languageIn.1","first":"en-GB","rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/List"},"shape":c:"https://linked.cm/shape/core/List"},"message":["No summary"],"minCount":n:0,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/summary"},"pattern":"^\\S","properties":[{"id":"https://linked.cm/shape/field-notes/Entry.code"}],"qualifiedMinCount":n:1,"severity":{"id":"http://www.w3.org/ns/shacl#Info"},"uniqueLang":b:true}],"severity":{"id":"http://www.w3.org/ns/shacl#Warning"},"sharedTargetClass":b:true,"targetClass":{"id":"https://example.org/field/Extended"},"targetSubjectsOf":[{"id":"https://example.org/field/code"},{"id":"https://example.org/field/extends"}],"xoneShapes":{"__id":"https://linked.cm/shape/field-notes/Extended.xone.0","first":{"id":"https://linked.cm/shape/field-notes/Section"},"rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/List"}},"iri":"https://linked.cm/shape/field-notes/Extended"}
```

SHA-256: `6bcae2abc7ea03d9d5f877f5863b1cbe7c97b4916eb180ba0326712ab4a61a0d`

#### `shape-hash.shapes/Sparse`

A shape given as data, with empty texts, empty lists, false marks and noughts.

```ts
shapeSyncHash(buildNodeShapeData(fromWire(Sparse), Sparse.id), Sparse.id)
```

```text
linked-shape-sync/6
{"data":{"closed":b:false,"deactivated":b:false,"properties":[{"__id":"https://linked.cm/shape/field-notes/Sparse.counts","defaultValue":n:0,"displayRank":n:0,"label":"counts","maxCount":n:0,"maxInclusive":n:0,"maxLength":n:0,"minCount":n:0,"minInclusive":n:0,"minLength":n:0,"order":n:0,"path":{"id":"https://example.org/field/counts"},"qualifiedMinCount":n:0},{"__id":"https://linked.cm/shape/field-notes/Sparse.lists","in":(),"label":"lists","languageIn":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"path":{"id":"https://example.org/field/lists"}},{"__id":"https://linked.cm/shape/field-notes/Sparse.marks","deactivated":b:false,"defaultValue":b:false,"displayHidden":b:false,"hasValue":b:false,"label":"marks","path":{"id":"https://example.org/field/marks"},"uniqueLang":b:false},{"__id":"https://linked.cm/shape/field-notes/Sparse.texts","defaultValue":"","hasValue":"","in":(""),"label":"texts","languageIn":{"__id":"https://linked.cm/shape/field-notes/Sparse.texts.languageIn.0","first":"","rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/List"},"message":[""],"path":{"id":"https://example.org/field/texts"},"pattern":"(?:)"}],"targetClass":{"id":"https://example.org/field/Sparse"}},"iri":"https://linked.cm/shape/field-notes/Sparse"}
```

SHA-256: `10d4f9dcd9320f221d036e381d60bdf010b3224ac8e38e5074f35aee886ab751`

#### `shape-hash.shapes/Patterns`

Patterns are hashed as `RegExp.source` writes them.

```ts
shapeSyncHash(buildNodeShapeData(Patterns.shape, Patterns.shape.id), Patterns.shape.id)
```

Registered after the built-in shapes: `Patterns`.

```text
linked-shape-sync/6
{"data":{"properties":[{"__id":"https://linked.cm/shape/field-notes/Patterns.empty","label":"empty","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/empty"},"pattern":"(?:)"},{"__id":"https://linked.cm/shape/field-notes/Patterns.lineEndEscaped","label":"lineEndEscaped","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/lineEndEscaped"},"pattern":"a\\nb\\\\\\n"},{"__id":"https://linked.cm/shape/field-notes/Patterns.lineEnds","label":"lineEnds","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/lineEnds"},"pattern":"a\\nb\\r[\\n]\\u2028\\u2029\t"},{"__id":"https://linked.cm/shape/field-notes/Patterns.slash","label":"slash","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/slash"},"pattern":"^a\\/b$"},{"__id":"https://linked.cm/shape/field-notes/Patterns.slashEscaped","label":"slashEscaped","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/slashEscaped"},"pattern":"^a\\/b$"},{"__id":"https://linked.cm/shape/field-notes/Patterns.slashInClass","label":"slashInClass","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/slashInClass"},"pattern":"[[/\\]/]\\/\\[\\/"}],"targetClass":{"id":"https://example.org/field/Patterns"}},"iri":"https://linked.cm/shape/field-notes/Patterns"}
```

SHA-256: `572991a2f588045cf0a27751d71deb4c42445c9f5382978e3702513af714fb58`

#### `shape-hash.shapes/Translated`

Languages, and the flags of a pattern that SHACL has.

```ts
shapeSyncHash(buildNodeShapeData(Translated.shape, Translated.shape.id), Translated.shape.id)
```

Registered after the built-in shapes: `Translated`.

```text
linked-shape-sync/6
{"data":{"properties":[{"__id":"https://linked.cm/shape/field-notes/Translated.code","flags":"ims","label":"code","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/code"},"pattern":"^a.b$"},{"__id":"https://linked.cm/shape/field-notes/Translated.title","label":"title","languageIn":{"__id":"https://linked.cm/shape/field-notes/Translated.title.languageIn.0","first":"nl","rest":{"__id":"https://linked.cm/shape/field-notes/Translated.title.languageIn.1","first":"en-GB","rest":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"},"shape":c:"https://linked.cm/shape/core/List"},"shape":c:"https://linked.cm/shape/core/List"},"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/title"},"uniqueLang":b:true}],"targetClass":{"id":"https://example.org/field/Translated"}},"iri":"https://linked.cm/shape/field-notes/Translated"}
```

SHA-256: `7af460183b9ff31cacf835204065dd0f774148ff369dd324767bff23d01a52a6`

#### `shape-hash.shapes/Blank`

An empty text as a value is hashed, an empty description is not.

```ts
shapeSyncHash(buildNodeShapeData(Blank.shape, Blank.shape.id), Blank.shape.id)
```

Registered after the built-in shapes: `Blank`.

```text
linked-shape-sync/6
{"data":{"properties":[{"__id":"https://linked.cm/shape/field-notes/Blank.defaults","defaultValue":"","label":"defaults","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/defaults"}},{"__id":"https://linked.cm/shape/field-notes/Blank.has","hasValue":"","label":"has","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/has"}},{"__id":"https://linked.cm/shape/field-notes/Blank.texts","label":"texts","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/texts"}}],"targetClass":{"id":"https://example.org/field/Blank"}},"iri":"https://linked.cm/shape/field-notes/Blank"}
```

SHA-256: `b05226a75be7665adfec5abd74308cf328c90aa4e328a4a7e3d199637d32132b`

#### `shape-hash.shapes/Sealed`

Disallowed properties: `maxCount` 0, whatever was stated before.

```ts
shapeSyncHash(buildNodeShapeData(Sealed.shape, Sealed.shape.id), Sealed.shape.id)
```

Registered after the built-in shapes: `Unsealed`, `HalfSealed`, `Sealed`.

```text
linked-shape-sync/6
{"data":{"extends":{"id":"https://linked.cm/shape/field-notes/HalfSealed"},"generatedShapes":[{"__id":"https://linked.cm/shape/field-notes/Sealed.listed.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/field-notes/Sealed.listed.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"https://example.org/field/listed"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"https://example.org/field/Sealed"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"https://example.org/field/listed"}]}],"properties":[{"__id":"https://linked.cm/shape/field-notes/Sealed.listed","contains":b:true,"label":"listed","maxCount":n:0,"path":{"id":"https://example.org/field/listed"},"valueShape":{"id":"https://linked.cm/shape/core/List"}},{"__id":"https://linked.cm/shape/field-notes/Sealed.narrowed","label":"narrowed","maxCount":n:0,"maxLength":n:9,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/narrowed"}},{"__id":"https://linked.cm/shape/field-notes/Sealed.stated","label":"stated","maxCount":n:0,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/stated"}},{"__id":"https://linked.cm/shape/field-notes/Sealed.unlimited","label":"unlimited","maxCount":n:0,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/unlimited"}}],"targetClass":{"id":"https://example.org/field/Sealed"}},"iri":"https://linked.cm/shape/field-notes/Sealed"}
```

SHA-256: `e70a1c38cf06cbcf395c76b463fb2968850145a09d95a0f5c870ff27898291cc`

#### `shape-hash.shapes/Resealed`

Disallowed after a sub-shape stated a `maxCount`.

```ts
shapeSyncHash(buildNodeShapeData(Resealed.shape, Resealed.shape.id), Resealed.shape.id)
```

Registered after the built-in shapes: `Unsealed`, `Restated`, `Resealed`.

```text
linked-shape-sync/6
{"data":{"extends":{"id":"https://linked.cm/shape/field-notes/Restated"},"properties":[{"__id":"https://linked.cm/shape/field-notes/Resealed.unlimited","label":"unlimited","maxCount":n:0,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/unlimited"}}],"targetClass":{"id":"https://example.org/field/Resealed"}},"iri":"https://linked.cm/shape/field-notes/Resealed"}
```

SHA-256: `3ae9be2b23864e39ceb6b38c0aedd261002b8d7e0e133d11f7a7499b9c06f913`

#### `shape-hash.shapes/Reopened`

Declared again after it was disallowed.

```ts
shapeSyncHash(buildNodeShapeData(Reopened.shape, Reopened.shape.id), Reopened.shape.id)
```

Registered after the built-in shapes: `Unsealed`, `HalfSealed`, `Sealed`, `Reopened`.

```text
linked-shape-sync/6
{"data":{"extends":{"id":"https://linked.cm/shape/field-notes/Sealed"},"properties":[{"__id":"https://linked.cm/shape/field-notes/Reopened.stated","label":"stated","maxCount":n:0,"maxLength":n:4,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/stated"}}],"targetClass":{"id":"https://example.org/field/Reopened"}},"iri":"https://linked.cm/shape/field-notes/Reopened"}
```

SHA-256: `10342eeb82bcf8788a7fefbc5a4cea5c023429d407cec69f1198491e886de737`

#### `shape-hash.shapes/Awake`

Disallowing a property that is switched off.

```ts
shapeSyncHash(buildNodeShapeData(Awake.shape, Awake.shape.id), Awake.shape.id)
```

Registered after the built-in shapes: `Dormant`, `Awake`.

```text
linked-shape-sync/6
{"data":{"extends":{"id":"https://linked.cm/shape/field-notes/Dormant"},"properties":[{"__id":"https://linked.cm/shape/field-notes/Awake.idle","deactivated":b:false,"label":"idle","maxCount":n:0,"maxLength":n:9,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/idle"}}],"targetClass":{"id":"https://example.org/field/Awake"}},"iri":"https://linked.cm/shape/field-notes/Awake"}
```

SHA-256: `8f43a5304422b06a8ed2003fe28ac27bf61749a634d84676054f1a8e16cec822`

#### `shape-hash.shapes/NativeTypes`

The datatypes that follow from native types.

```ts
shapeSyncHash(buildNodeShapeData(NativeTypes.shape, NativeTypes.shape.id), NativeTypes.shape.id)
```

Registered after the built-in shapes: `NativeTypes`.

```text
linked-shape-sync/6
{"data":{"properties":[{"__id":"https://linked.cm/shape/field-notes/NativeTypes.binary","datatype":{"id":"http://www.w3.org/2001/XMLSchema#double"},"label":"binary","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/binary"}},{"__id":"https://linked.cm/shape/field-notes/NativeTypes.day","datatype":{"id":"http://www.w3.org/2001/XMLSchema#date"},"label":"day","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/day"}},{"__id":"https://linked.cm/shape/field-notes/NativeTypes.exact","datatype":{"id":"http://www.w3.org/2001/XMLSchema#decimal"},"label":"exact","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/exact"}},{"__id":"https://linked.cm/shape/field-notes/NativeTypes.flag","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"flag","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/flag"}},{"__id":"https://linked.cm/shape/field-notes/NativeTypes.moment","datatype":{"id":"http://www.w3.org/2001/XMLSchema#dateTime"},"label":"moment","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/moment"}},{"__id":"https://linked.cm/shape/field-notes/NativeTypes.named","datatype":{"id":"http://www.w3.org/2001/XMLSchema#long"},"label":"named","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/named"}},{"__id":"https://linked.cm/shape/field-notes/NativeTypes.text","label":"text","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/text"}},{"__id":"https://linked.cm/shape/field-notes/NativeTypes.whole","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"whole","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/whole"}},{"__id":"https://linked.cm/shape/field-notes/NativeTypes.wholes","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"wholes","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://example.org/field/wholes"}}],"targetClass":{"id":"https://example.org/field/NativeTypes"}},"iri":"https://linked.cm/shape/field-notes/NativeTypes"}
```

SHA-256: `01d2b4fb3b3353549cebcaf0ade6c4b16955fe9207929d1e7f5b834a54739709`

Declare every property but `named` with the native type and no datatype: whole numbers of any width for `whole` and `wholes`, a float of any width for `binary`, an exact decimal for `exact`. Where the language has no such type, name the datatype.

#### `shape-hash.shapes/core-Shape`

The built-in shape Shape.

```ts
shapeSyncHash(buildNodeShapeData(Shape.shape, Shape.shape.id), Shape.shape.id)
```

```text
linked-shape-sync/6
{"data":{"properties":[{"__id":"https://linked.cm/shape/core/Shape.label","label":"label","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/2000/01/rdf-schema#label"}},{"__id":"https://linked.cm/shape/core/Shape.type","label":"type","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#type"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}}]},"iri":"https://linked.cm/shape/core/Shape"}
```

SHA-256: `fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9`

#### `shape-hash.shapes/core-NodeShape`

The built-in shape NodeShape.

```ts
shapeSyncHash(buildNodeShapeData(NodeShape.shape, NodeShape.shape.id), NodeShape.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)","generatedShapes":[{"__id":"https://linked.cm/shape/core/NodeShape.generatedShapes.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/core/NodeShape.generatedShapes.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"https://linked.cm/ont/core/generatedShape"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"http://www.w3.org/ns/shacl#NodeShape"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"https://linked.cm/ont/core/generatedShape"}]},{"__id":"https://linked.cm/shape/core/NodeShape.ignoredProperties.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/core/NodeShape.ignoredProperties.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"http://www.w3.org/ns/shacl#ignoredProperties"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"http://www.w3.org/ns/shacl#NodeShape"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"http://www.w3.org/ns/shacl#ignoredProperties"}]},{"__id":"https://linked.cm/shape/core/NodeShape.properties.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/core/NodeShape.properties.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"http://www.w3.org/ns/shacl#property"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"http://www.w3.org/ns/shacl#NodeShape"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"http://www.w3.org/ns/shacl#property"}]}],"properties":[{"__id":"https://linked.cm/shape/core/NodeShape.andShapes","label":"andShapes","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/ns/shacl#and"}},{"__id":"https://linked.cm/shape/core/NodeShape.class","label":"class","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#class"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/NodeShape.closed","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"closed","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#closed"}},{"__id":"https://linked.cm/shape/core/NodeShape.deactivated","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"deactivated","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#deactivated"}},{"__id":"https://linked.cm/shape/core/NodeShape.dependent","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"dependent","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/dependent"}},{"__id":"https://linked.cm/shape/core/NodeShape.description","label":"description","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/2000/01/rdf-schema#comment"}},{"__id":"https://linked.cm/shape/core/NodeShape.extends","label":"extends","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://linked.cm/ont/core/isExtending"},"valueShape":{"id":"https://linked.cm/shape/core/NodeShape"}},{"__id":"https://linked.cm/shape/core/NodeShape.generated","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"generated","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/generated"}},{"__id":"https://linked.cm/shape/core/NodeShape.generatedShapes","contains":b:true,"label":"generatedShapes","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"https://linked.cm/ont/core/generatedShape"},"valueShape":{"id":"https://linked.cm/shape/core/NodeShape"}},{"__id":"https://linked.cm/shape/core/NodeShape.ignoredProperties","contains":b:true,"label":"ignoredProperties","maxCount":n:1,"path":{"id":"http://www.w3.org/ns/shacl#ignoredProperties"},"valueShape":{"id":"https://linked.cm/shape/core/List"}},{"__id":"https://linked.cm/shape/core/NodeShape.message","label":"message","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#message"}},{"__id":"https://linked.cm/shape/core/NodeShape.name","label":"name","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#name"}},{"__id":"https://linked.cm/shape/core/NodeShape.notShape","label":"notShape","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#not"},"valueShape":{"id":"https://linked.cm/shape/core/NodeShape"}},{"__id":"https://linked.cm/shape/core/NodeShape.orShapes","label":"orShapes","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/ns/shacl#or"}},{"__id":"https://linked.cm/shape/core/NodeShape.properties","contains":b:true,"label":"properties","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#property"},"valueShape":{"id":"https://linked.cm/shape/core/PropertyShape"}},{"__id":"https://linked.cm/shape/core/NodeShape.severity","label":"severity","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#severity"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/NodeShape.shapeHash","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"shapeHash","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/shapeHash"}},{"__id":"https://linked.cm/shape/core/NodeShape.sharedTargetClass","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"sharedTargetClass","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/sharedTargetClass"}},{"__id":"https://linked.cm/shape/core/NodeShape.targetClass","label":"targetClass","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#targetClass"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/NodeShape.targetNode","label":"targetNode","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#targetNode"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/NodeShape.targetObjectsOf","label":"targetObjectsOf","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#targetObjectsOf"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/NodeShape.targetSubjectsOf","label":"targetSubjectsOf","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#targetSubjectsOf"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/NodeShape.type","label":"type","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#type"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/NodeShape.xoneShapes","label":"xoneShapes","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/ns/shacl#xone"}}],"targetClass":{"id":"http://www.w3.org/ns/shacl#NodeShape"}},"iri":"https://linked.cm/shape/core/NodeShape"}
```

SHA-256: `4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd`

#### `shape-hash.shapes/core-PropertyShape`

The built-in shape PropertyShape.

```ts
shapeSyncHash(buildNodeShapeData(PropertyShape.shape, PropertyShape.shape.id), PropertyShape.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)","generatedShapes":[{"__id":"https://linked.cm/shape/core/PropertyShape.in.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/core/PropertyShape.in.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"http://www.w3.org/ns/shacl#in"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"http://www.w3.org/ns/shacl#PropertyShape"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"http://www.w3.org/ns/shacl#in"}]},{"__id":"https://linked.cm/shape/core/PropertyShape.languageIn.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/core/PropertyShape.languageIn.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"http://www.w3.org/ns/shacl#languageIn"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"http://www.w3.org/ns/shacl#PropertyShape"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"http://www.w3.org/ns/shacl#languageIn"}]},{"__id":"https://linked.cm/shape/core/PropertyShape.properties.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/core/PropertyShape.properties.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"http://www.w3.org/ns/shacl#property"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"http://www.w3.org/ns/shacl#PropertyShape"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"http://www.w3.org/ns/shacl#property"}]}],"properties":[{"__id":"https://linked.cm/shape/core/PropertyShape.class","label":"class","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#class"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/PropertyShape.contains","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"contains","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/contains"}},{"__id":"https://linked.cm/shape/core/PropertyShape.datatype","label":"datatype","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#datatype"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/PropertyShape.deactivated","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"deactivated","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#deactivated"}},{"__id":"https://linked.cm/shape/core/PropertyShape.defaultValue","label":"defaultValue","maxCount":n:1,"path":{"id":"http://www.w3.org/ns/shacl#defaultValue"}},{"__id":"https://linked.cm/shape/core/PropertyShape.description","label":"description","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#description"}},{"__id":"https://linked.cm/shape/core/PropertyShape.disjoint","label":"disjoint","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#disjoint"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/PropertyShape.displayHidden","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"displayHidden","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/displayHidden"}},{"__id":"https://linked.cm/shape/core/PropertyShape.displayRank","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"displayRank","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/displayRank"}},{"__id":"https://linked.cm/shape/core/PropertyShape.equalsConstraint","label":"equalsConstraint","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#equals"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/PropertyShape.flags","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"flags","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#flags"}},{"__id":"https://linked.cm/shape/core/PropertyShape.group","label":"group","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#group"},"valueShape":{"id":"https://linked.cm/shape/core/PropertyGroup"}},{"__id":"https://linked.cm/shape/core/PropertyShape.hasValue","label":"hasValue","maxCount":n:1,"path":{"id":"http://www.w3.org/ns/shacl#hasValue"}},{"__id":"https://linked.cm/shape/core/PropertyShape.in","contains":b:true,"label":"in","maxCount":n:1,"path":{"id":"http://www.w3.org/ns/shacl#in"},"valueShape":{"id":"https://linked.cm/shape/core/List"}},{"__id":"https://linked.cm/shape/core/PropertyShape.languageIn","contains":b:true,"label":"languageIn","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#languageIn"},"valueShape":{"id":"https://linked.cm/shape/core/List"}},{"__id":"https://linked.cm/shape/core/PropertyShape.lessThan","label":"lessThan","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#lessThan"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/PropertyShape.lessThanOrEquals","label":"lessThanOrEquals","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#lessThanOrEquals"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/PropertyShape.maxCount","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"maxCount","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#maxCount"}},{"__id":"https://linked.cm/shape/core/PropertyShape.maxExclusive","label":"maxExclusive","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#maxExclusive"}},{"__id":"https://linked.cm/shape/core/PropertyShape.maxInclusive","label":"maxInclusive","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#maxInclusive"}},{"__id":"https://linked.cm/shape/core/PropertyShape.maxLength","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"maxLength","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#maxLength"}},{"__id":"https://linked.cm/shape/core/PropertyShape.message","label":"message","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#message"}},{"__id":"https://linked.cm/shape/core/PropertyShape.minCount","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"minCount","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#minCount"}},{"__id":"https://linked.cm/shape/core/PropertyShape.minExclusive","label":"minExclusive","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#minExclusive"}},{"__id":"https://linked.cm/shape/core/PropertyShape.minInclusive","label":"minInclusive","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#minInclusive"}},{"__id":"https://linked.cm/shape/core/PropertyShape.minLength","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"minLength","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#minLength"}},{"__id":"https://linked.cm/shape/core/PropertyShape.name","label":"name","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#name"}},{"__id":"https://linked.cm/shape/core/PropertyShape.nodeKind","label":"nodeKind","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#nodeKind"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/PropertyShape.order","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"order","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#order"}},{"__id":"https://linked.cm/shape/core/PropertyShape.path","label":"path","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/ns/shacl#path"}},{"__id":"https://linked.cm/shape/core/PropertyShape.pattern","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"pattern","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#pattern"}},{"__id":"https://linked.cm/shape/core/PropertyShape.properties","contains":b:true,"label":"properties","nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#property"},"valueShape":{"id":"https://linked.cm/shape/core/PropertyShape"}},{"__id":"https://linked.cm/shape/core/PropertyShape.qualifiedMaxCount","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"qualifiedMaxCount","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#qualifiedMaxCount"}},{"__id":"https://linked.cm/shape/core/PropertyShape.qualifiedMinCount","datatype":{"id":"http://www.w3.org/2001/XMLSchema#integer"},"label":"qualifiedMinCount","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#qualifiedMinCount"}},{"__id":"https://linked.cm/shape/core/PropertyShape.qualifiedValueShape","label":"qualifiedValueShape","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/ns/shacl#qualifiedValueShape"},"valueShape":{"id":"https://linked.cm/shape/core/NodeShape"}},{"__id":"https://linked.cm/shape/core/PropertyShape.severity","label":"severity","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#severity"},"valueShape":{"id":"https://linked.cm/shape/core/Shape"}},{"__id":"https://linked.cm/shape/core/PropertyShape.uniqueLang","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"uniqueLang","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#uniqueLang"}},{"__id":"https://linked.cm/shape/core/PropertyShape.valueShape","label":"valueShape","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/shacl#node"},"valueShape":{"id":"https://linked.cm/shape/core/NodeShape"}}],"targetClass":{"id":"http://www.w3.org/ns/shacl#PropertyShape"}},"iri":"https://linked.cm/shape/core/PropertyShape"}
```

SHA-256: `86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa`

#### `shape-hash.shapes/core-List`

The built-in shape List.

```ts
shapeSyncHash(buildNodeShapeData(List.shape, List.shape.id), List.shape.id)
```

```text
linked-shape-sync/6
{"data":{"generatedShapes":[{"__id":"https://linked.cm/shape/core/List.rest.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/core/List.rest.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#List"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"}]}],"properties":[{"__id":"https://linked.cm/shape/core/List.first","label":"first","maxCount":n:1,"path":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#first"}},{"__id":"https://linked.cm/shape/core/List.rest","contains":b:true,"label":"rest","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"},"valueShape":{"id":"https://linked.cm/shape/core/List"}}],"targetClass":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#List"}},"iri":"https://linked.cm/shape/core/List"}
```

SHA-256: `75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2`

#### `shape-hash.shapes/core-PathNode`

The built-in shape PathNode.

```ts
shapeSyncHash(buildNodeShapeData(PathNode.shape, PathNode.shape.id), PathNode.shape.id)
```

```text
linked-shape-sync/6
{"data":{"generatedShapes":[{"__id":"https://linked.cm/shape/core/PathNode.alternativePath.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/core/PathNode.alternativePath.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"http://www.w3.org/ns/shacl#alternativePath"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"https://linked.cm/ont/core/PathNode"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"http://www.w3.org/ns/shacl#alternativePath"}]}],"properties":[{"__id":"https://linked.cm/shape/core/PathNode.alternativePath","contains":b:true,"label":"alternativePath","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/ns/shacl#alternativePath"},"valueShape":{"id":"https://linked.cm/shape/core/PathList"}},{"__id":"https://linked.cm/shape/core/PathNode.inversePath","label":"inversePath","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/ns/shacl#inversePath"}},{"__id":"https://linked.cm/shape/core/PathNode.oneOrMorePath","label":"oneOrMorePath","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/ns/shacl#oneOrMorePath"}},{"__id":"https://linked.cm/shape/core/PathNode.zeroOrMorePath","label":"zeroOrMorePath","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/ns/shacl#zeroOrMorePath"}},{"__id":"https://linked.cm/shape/core/PathNode.zeroOrOnePath","label":"zeroOrOnePath","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/ns/shacl#zeroOrOnePath"}}],"targetClass":{"id":"https://linked.cm/ont/core/PathNode"}},"iri":"https://linked.cm/shape/core/PathNode"}
```

SHA-256: `9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2`

#### `shape-hash.shapes/core-PathList`

The built-in shape PathList.

```ts
shapeSyncHash(buildNodeShapeData(PathList.shape, PathList.shape.id), PathList.shape.id)
```

```text
linked-shape-sync/6
{"data":{"generatedShapes":[{"__id":"https://linked.cm/shape/core/PathList.rest.singleOwner","generated":b:true,"properties":[{"__id":"https://linked.cm/shape/core/PathList.rest.singleOwner.owners","label":"owners","path":{"inversePath":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"},"shape":c:"https://linked.cm/shape/core/PathNode"},"qualifiedMaxCount":n:1,"qualifiedValueShape":{"class":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#List"},"shape":c:"https://linked.cm/shape/core/NodeShape"}}],"targetObjectsOf":[{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"}]}],"properties":[{"__id":"https://linked.cm/shape/core/PathList.first","label":"first","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#first"}},{"__id":"https://linked.cm/shape/core/PathList.rest","contains":b:true,"label":"rest","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#BlankNodeOrIRI"},"path":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"},"valueShape":{"id":"https://linked.cm/shape/core/PathList"}}],"sharedTargetClass":b:true,"targetClass":{"id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#List"}},"iri":"https://linked.cm/shape/core/PathList"}
```

SHA-256: `0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c`

#### `shape-hash.shapes/core-PropertyGroup`

The built-in shape PropertyGroup.

```ts
shapeSyncHash(buildNodeShapeData(PropertyGroup.shape, PropertyGroup.shape.id), PropertyGroup.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)","properties":[{"__id":"https://linked.cm/shape/core/PropertyGroup.description","label":"description","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/2000/01/rdf-schema#comment"}},{"__id":"https://linked.cm/shape/core/PropertyGroup.order","datatype":{"id":"http://www.w3.org/2001/XMLSchema#decimal"},"label":"order","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://www.w3.org/ns/shacl#order"}}],"targetClass":{"id":"http://www.w3.org/ns/shacl#PropertyGroup"}},"iri":"https://linked.cm/shape/core/PropertyGroup"}
```

SHA-256: `c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57`

#### `shape-hash.shapes/core-OntologySync`

The built-in shape OntologySync.

```ts
shapeSyncHash(buildNodeShapeData(OntologySync.shape, OntologySync.shape.id), OntologySync.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)","properties":[{"__id":"https://linked.cm/shape/core/OntologySync.ontologyHash","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"ontologyHash","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/ontologyHash"}}],"targetClass":{"id":"https://linked.cm/ont/core/OntologySync"}},"iri":"https://linked.cm/shape/core/OntologySync"}
```

SHA-256: `018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658`

#### `shape-hash.shapes/core-NamedGraph`

The built-in shape NamedGraph.

```ts
shapeSyncHash(buildNodeShapeData(NamedGraph.shape, NamedGraph.shape.id), NamedGraph.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)","properties":[{"__id":"https://linked.cm/shape/core/NamedGraph.attributedTo","label":"attributedTo","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/prov#wasAttributedTo"}},{"__id":"https://linked.cm/shape/core/NamedGraph.contentHash","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"contentHash","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/contentHash"}},{"__id":"https://linked.cm/shape/core/NamedGraph.feedsHierarchy","datatype":{"id":"http://www.w3.org/2001/XMLSchema#boolean"},"label":"feedsHierarchy","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/feedsHierarchy"}},{"__id":"https://linked.cm/shape/core/NamedGraph.modified","datatype":{"id":"http://www.w3.org/2001/XMLSchema#dateTime"},"label":"modified","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://purl.org/dc/terms/modified"}},{"__id":"https://linked.cm/shape/core/NamedGraph.name","label":"name","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#IRI"},"path":{"id":"http://www.w3.org/ns/sparql-service-description#name"}},{"__id":"https://linked.cm/shape/core/NamedGraph.sources","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"sources","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"http://purl.org/dc/terms/source"}}],"targetClass":{"id":"http://www.w3.org/ns/sparql-service-description#NamedGraph"}},"iri":"https://linked.cm/shape/core/NamedGraph"}
```

SHA-256: `a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce`

#### `shape-hash.shapes/core-OntologyGraph`

The built-in shape OntologyGraph.

```ts
shapeSyncHash(buildNodeShapeData(OntologyGraph.shape, OntologyGraph.shape.id), OntologyGraph.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"The registry record of a package's ontology graph. (graph registry, ontology graph)","extends":{"id":"https://linked.cm/shape/core/NamedGraph"},"properties":[{"__id":"https://linked.cm/shape/core/OntologyGraph.package","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"package","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/package"}},{"__id":"https://linked.cm/shape/core/OntologyGraph.packageHashes","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"packageHashes","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/packageHash"}},{"__id":"https://linked.cm/shape/core/OntologyGraph.version","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"version","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/version"}}],"targetClass":{"id":"https://linked.cm/ont/core/OntologyGraph"}},"iri":"https://linked.cm/shape/core/OntologyGraph"}
```

SHA-256: `192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923`

#### `shape-hash.shapes/core-ShapesGraph`

The built-in shape ShapesGraph.

```ts
shapeSyncHash(buildNodeShapeData(ShapesGraph.shape, ShapesGraph.shape.id), ShapesGraph.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"The registry record of a package's shapes graph. (graph registry, shapes graph)","extends":{"id":"https://linked.cm/shape/core/NamedGraph"},"properties":[{"__id":"https://linked.cm/shape/core/ShapesGraph.package","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"package","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/package"}},{"__id":"https://linked.cm/shape/core/ShapesGraph.packageHashes","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"packageHashes","nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/packageHash"}},{"__id":"https://linked.cm/shape/core/ShapesGraph.version","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"version","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/version"}}],"targetClass":{"id":"https://linked.cm/ont/core/ShapesGraph"}},"iri":"https://linked.cm/shape/core/ShapesGraph"}
```

SHA-256: `db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff`

#### `shape-hash.shapes/core-ComponentsGraph`

The built-in shape ComponentsGraph.

```ts
shapeSyncHash(buildNodeShapeData(ComponentsGraph.shape, ComponentsGraph.shape.id), ComponentsGraph.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"The registry record of a package's component index graph. (graph registry, components graph)","extends":{"id":"https://linked.cm/shape/core/NamedGraph"},"properties":[{"__id":"https://linked.cm/shape/core/ComponentsGraph.commit","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"commit","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/commit"}},{"__id":"https://linked.cm/shape/core/ComponentsGraph.package","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"package","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/package"}},{"__id":"https://linked.cm/shape/core/ComponentsGraph.version","datatype":{"id":"http://www.w3.org/2001/XMLSchema#string"},"label":"version","maxCount":n:1,"nodeKind":{"id":"http://www.w3.org/ns/shacl#Literal"},"path":{"id":"https://linked.cm/ont/core/version"}}],"targetClass":{"id":"https://linked.cm/ont/core/ComponentsGraph"}},"iri":"https://linked.cm/shape/core/ComponentsGraph"}
```

SHA-256: `ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350`

#### `shape-hash.shapes/core-DraftGraph`

The built-in shape DraftGraph.

```ts
shapeSyncHash(buildNodeShapeData(DraftGraph.shape, DraftGraph.shape.id), DraftGraph.shape.id)
```

```text
linked-shape-sync/6
{"data":{"description":"The registry record of a draft graph a dataset owns. (graph registry, draft graph)","extends":{"id":"https://linked.cm/shape/core/NamedGraph"},"properties":[],"targetClass":{"id":"https://linked.cm/ont/core/DraftGraph"}},"iri":"https://linked.cm/shape/core/DraftGraph"}
```

SHA-256: `c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf`

## shape-sync.data

What a sync writes for every fixture shape.

#### `shape-sync.data/Topic`

The shape Topic.

```ts
syncShape(Topic, ds, {force: true})
```

Registered after the built-in shapes: `Topic`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

#### `shape-sync.data/Section`

The shape Section.

```ts
syncShape(Section, ds, {force: true})
```

Registered after the built-in shapes: `Section`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Section"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Section",
    "targetClass": {
      "@id": "https://example.org/field/Section"
    },
    "dependent": true,
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Section.heading",
          "path": {
            "@id": "https://example.org/field/heading"
          },
          "label": "heading",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "minCount": 1,
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Section.position",
          "path": {
            "@id": "https://example.org/field/position"
          },
          "label": "position",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Section.subsections",
          "path": {
            "@id": "https://example.org/field/subsection"
          },
          "label": "subsections",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Section"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Section.subsections.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "https://example.org/field/subsection"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/field-notes/Section.subsections.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "https://example.org/field/subsection"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "https://example.org/field/Section"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "ed5c7a336556ee8ab6d37771466e2eb59bb9546d7f4ea458bf8cca9136f3fdc1"
  }
}
```

#### `shape-sync.data/Entry`

The shape Entry.

```ts
syncShape(Entry, ds, {force: true})
```

Registered after the built-in shapes: `Entry`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Entry"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Entry",
    "targetClass": {
      "@id": "https://example.org/field/Entry"
    },
    "description": "Anything with a code.",
    "sharedTargetClass": true,
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Entry.code",
          "path": {
            "@id": "https://example.org/field/code"
          },
          "label": "code",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "minCount": 1,
          "maxCount": 1,
          "name": "Code",
          "description": "The code printed on the label.",
          "order": 1,
          "group": {
            "@id": "https://example.org/field/IdentityGroup"
          },
          "displayRank": 1,
          "minLength": 4,
          "maxLength": 12,
          "pattern": "^[a-z]{2}-\\d+$",
          "flags": "i"
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Entry.createdAt",
          "path": {
            "@id": "https://example.org/field/createdAt"
          },
          "label": "createdAt",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#dateTime"
          },
          "maxCount": 1,
          "displayHidden": true
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Entry.remarks",
          "path": {
            "@id": "https://example.org/field/remark"
          },
          "label": "remarks",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "deactivated": true
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Entry.legacyId",
          "path": {
            "@id": "https://example.org/field/legacyId"
          },
          "label": "legacyId",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "6db9d376b2d751fc637614a0fbcf0de1380c3b2dfe45211193937265d2b78864"
  }
}
```

#### `shape-sync.data/Article`

The shape Article.

```ts
syncShape(Article, ds, {force: true})
```

Registered after the built-in shapes: `Article`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Article"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Article",
    "targetClass": {
      "@id": "https://example.org/field/Article"
    },
    "extends": {
      "@id": "https://linked.cm/shape/field-notes/Entry"
    },
    "closed": true,
    "ignoredProperties": {
      "@list": [
        {
          "@id": "https://example.org/field/importedFrom"
        }
      ]
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Article.title",
          "path": {
            "@id": "https://example.org/field/title"
          },
          "label": "title",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "minCount": 1,
          "maxCount": 1,
          "minLength": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.status",
          "path": {
            "@id": "https://example.org/field/status"
          },
          "label": "status",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1,
          "in": {
            "@list": [
              "draft",
              "published",
              "archived"
            ]
          },
          "defaultValue": "draft"
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.rating",
          "path": {
            "@id": "https://example.org/field/rating"
          },
          "label": "rating",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#decimal"
          },
          "maxCount": 1,
          "minInclusive": 0,
          "maxInclusive": 5
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.wordCount",
          "path": {
            "@id": "https://example.org/field/wordCount"
          },
          "label": "wordCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1,
          "minExclusive": 0,
          "maxExclusive": 1000000
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.tags",
          "path": {
            "@id": "https://example.org/field/tag"
          },
          "label": "tags",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "disjoint": {
            "@id": "https://example.org/field/title"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.published",
          "path": {
            "@id": "https://example.org/field/published"
          },
          "label": "published",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.publishedOn",
          "path": {
            "@id": "https://example.org/field/publishedOn"
          },
          "label": "publishedOn",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#date"
          },
          "maxCount": 1,
          "lessThan": {
            "@id": "https://example.org/field/expiresAt"
          },
          "lessThanOrEquals": {
            "@id": "https://example.org/field/updatedAt"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.updatedAt",
          "path": {
            "@id": "https://example.org/field/updatedAt"
          },
          "label": "updatedAt",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#dateTime"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.embargo",
          "path": {
            "@id": "https://example.org/field/embargo"
          },
          "label": "embargo",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#time"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.author",
          "path": {
            "@id": "https://example.org/field/author"
          },
          "label": "author",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Person"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.sections",
          "path": {
            "@id": "https://example.org/field/section"
          },
          "label": "sections",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Section"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.related",
          "path": {
            "@id": "https://example.org/field/related"
          },
          "label": "related",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Article"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.topics",
          "path": {
            "@id": "https://example.org/field/topic"
          },
          "label": "topics",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "class": {
            "@id": "https://example.org/field/Topic"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.mainTopic",
          "path": {
            "@id": "https://example.org/field/mainTopic"
          },
          "label": "mainTopic",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "class": {
            "@id": "https://example.org/field/Topic"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.license",
          "path": {
            "@id": "https://example.org/field/license"
          },
          "label": "license",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "in": {
            "@list": [
              {
                "@id": "https://example.org/field/CC0"
              },
              {
                "@id": "https://example.org/field/CC-BY"
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.publisher",
          "path": {
            "@id": "https://example.org/field/publisher"
          },
          "label": "publisher",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "hasValue": {
            "@id": "https://example.org/field/FieldPress"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.sources",
          "path": {
            "@id": "https://example.org/field/source"
          },
          "label": "sources",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRIOrLiteral"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.location",
          "path": {
            "@id": "https://example.org/field/location"
          },
          "label": "location",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.extra",
          "path": {
            "@id": "https://example.org/field/extra"
          },
          "label": "extra"
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.keywords",
          "path": {
            "@id": "https://example.org/field/keyword"
          },
          "label": "keywords",
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.contributors",
          "path": {
            "@id": "https://example.org/field/contributor"
          },
          "label": "contributors",
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.references",
          "path": {
            "@id": "https://example.org/field/reference"
          },
          "label": "references",
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Article.sections.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "https://example.org/field/section"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/field-notes/Article.sections.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "https://example.org/field/section"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "https://example.org/field/Article"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.keywords.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "https://example.org/field/keyword"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/field-notes/Article.keywords.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "https://example.org/field/keyword"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "https://example.org/field/Article"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.contributors.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "https://example.org/field/contributor"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/field-notes/Article.contributors.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "https://example.org/field/contributor"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "https://example.org/field/Article"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Article.references.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "https://example.org/field/reference"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/field-notes/Article.references.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "https://example.org/field/reference"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "https://example.org/field/Article"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "48a47968435dd8f3c8182d483669ae8b2d84406ce7da66f57cdb2f71ad81880e"
  }
}
```

#### `shape-sync.data/PressRelease`

The shape PressRelease.

```ts
syncShape(PressReleaseShape, ds, {force: true})
```

Registered after the built-in shapes: `PressRelease`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/PressRelease"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/PressRelease",
    "targetClass": {
      "@id": "https://example.org/field/PressRelease"
    },
    "extends": {
      "@id": "https://linked.cm/shape/field-notes/Article"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/PressRelease.title",
          "path": {
            "@id": "https://example.org/field/title"
          },
          "label": "title",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "minCount": 1,
          "maxCount": 1,
          "maxLength": 80
        },
        {
          "__id": "https://linked.cm/shape/field-notes/PressRelease.contacts",
          "path": {
            "@id": "https://example.org/field/contact"
          },
          "label": "contacts",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "minCount": 1,
          "maxCount": 3
        },
        {
          "__id": "https://linked.cm/shape/field-notes/PressRelease.legacyId",
          "path": {
            "@id": "https://example.org/field/legacyId"
          },
          "label": "legacyId",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 0
        }
      ]
    },
    "shapeHash": "64ba0ba83d3f52e66988d1a365c8c9cadadffc310a12ddfd463f7e86bf921a75"
  }
}
```

#### `shape-sync.data/Part`

The shape Part.

```ts
syncShape(Part, ds, {force: true})
```

Registered after the built-in shapes: `Part`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://acme.example.org/shape/acme-inventory/Part"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://acme.example.org/shape/acme-inventory/Part",
    "properties": {
      "@list": [
        {
          "__id": "https://acme.example.org/shape/acme-inventory/Part.sku",
          "path": {
            "@id": "https://example.org/field/sku"
          },
          "label": "sku",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "62d1a307f3cb4cbc53acc042d07f21e929fe38ebc91537e0d74c622251f1ac6c"
  }
}
```

#### `shape-sync.data/SubTopic`

The shape SubTopic.

```ts
syncShape(SubTopic, ds, {force: true})
```

Registered after the built-in shapes: `SubTopic`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/SubTopic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/SubTopic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "extends": {
      "@id": "https://linked.cm/shape/field-notes/Topic"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/SubTopic.scope",
          "path": {
            "@id": "https://example.org/field/scope"
          },
          "label": "scope",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "d92afc5c3d25d285a48bb20bb64a7f0af072ca8107381216533c356b8c33183f"
  }
}
```

#### `shape-sync.data/IndexCard`

The shape IndexCard.

```ts
syncShape(IndexCard, ds, {force: true})
```

Registered after the built-in shapes: `IndexCard`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/IndexCard"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/IndexCard",
    "targetClass": {
      "@id": "https://example.org/field/Trail"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/IndexCard.heading",
          "path": {
            "@id": "https://example.org/field/heading"
          },
          "label": "heading",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "9c3e1828eb418c2c9387af621f770d01ea9167bf1422a315d356046b54cf984d"
  }
}
```

#### `shape-sync.data/Trail`

The shape Trail.

```ts
syncShape(Trail, ds, {force: true})
```

Registered after the built-in shapes: `Trail`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Trail"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Trail",
    "targetClass": {
      "@id": "https://example.org/field/Trail"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.iri",
          "path": {
            "@id": "https://example.org/field/iri"
          },
          "label": "iri",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.prefixed",
          "path": {
            "@id": "https://example.org/field/prefixed"
          },
          "label": "prefixed",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.sequence",
          "path": {
            "__shape": "https://linked.cm/shape/core/PathList",
            "first": {
              "@id": "https://example.org/field/a"
            },
            "rest": {
              "first": {
                "@id": "https://example.org/field/b"
              },
              "rest": {
                "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
              }
            }
          },
          "label": "sequence",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.sequenceList",
          "path": {
            "__shape": "https://linked.cm/shape/core/PathList",
            "first": {
              "@id": "https://example.org/field/a"
            },
            "rest": {
              "first": {
                "@id": "https://example.org/field/b"
              },
              "rest": {
                "first": {
                  "@id": "https://example.org/field/c"
                },
                "rest": {
                  "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
                }
              }
            }
          },
          "label": "sequenceList",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.alternative",
          "path": {
            "__shape": "https://linked.cm/shape/core/PathNode",
            "alternativePath": {
              "first": {
                "@id": "https://example.org/field/a"
              },
              "rest": {
                "first": {
                  "__shape": "https://linked.cm/shape/core/PathList",
                  "first": {
                    "@id": "https://example.org/field/b"
                  },
                  "rest": {
                    "first": {
                      "@id": "https://example.org/field/c"
                    },
                    "rest": {
                      "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
                    }
                  }
                },
                "rest": {
                  "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
                }
              }
            }
          },
          "label": "alternative",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.previous",
          "path": {
            "__shape": "https://linked.cm/shape/core/PathNode",
            "inversePath": {
              "@id": "https://example.org/field/next"
            }
          },
          "label": "previous",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Trail"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.zeroOrMore",
          "path": {
            "__shape": "https://linked.cm/shape/core/PathNode",
            "zeroOrMorePath": {
              "@id": "https://example.org/field/next"
            }
          },
          "label": "zeroOrMore",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Trail"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.oneOrMore",
          "path": {
            "__shape": "https://linked.cm/shape/core/PathNode",
            "oneOrMorePath": {
              "@id": "https://example.org/field/next"
            }
          },
          "label": "oneOrMore",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Trail"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.zeroOrOne",
          "path": {
            "__shape": "https://linked.cm/shape/core/PathNode",
            "zeroOrOnePath": {
              "@id": "https://example.org/field/next"
            }
          },
          "label": "zeroOrOne",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Trail"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.grouped",
          "path": {
            "__shape": "https://linked.cm/shape/core/PathList",
            "first": {
              "__shape": "https://linked.cm/shape/core/PathNode",
              "alternativePath": {
                "first": {
                  "@id": "https://example.org/field/a"
                },
                "rest": {
                  "first": {
                    "__shape": "https://linked.cm/shape/core/PathNode",
                    "inversePath": {
                      "@id": "https://example.org/field/b"
                    }
                  },
                  "rest": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
                  }
                }
              }
            },
            "rest": {
              "first": {
                "__shape": "https://linked.cm/shape/core/PathNode",
                "oneOrMorePath": {
                  "@id": "https://example.org/field/c"
                }
              },
              "rest": {
                "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
              }
            }
          },
          "label": "grouped",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.structured",
          "path": {
            "__shape": "https://linked.cm/shape/core/PathNode",
            "alternativePath": {
              "first": {
                "__shape": "https://linked.cm/shape/core/PathNode",
                "inversePath": {
                  "@id": "https://example.org/field/a"
                }
              },
              "rest": {
                "first": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "zeroOrOnePath": {
                    "__shape": "https://linked.cm/shape/core/PathList",
                    "first": {
                      "@id": "https://example.org/field/b"
                    },
                    "rest": {
                      "first": {
                        "@id": "https://example.org/field/c"
                      },
                      "rest": {
                        "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
                      }
                    }
                  }
                },
                "rest": {
                  "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
                }
              }
            }
          },
          "label": "structured",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.single",
          "path": {
            "@id": "https://example.org/field/single"
          },
          "label": "single",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "equalsConstraint": {
            "@id": "https://example.org/field/iri"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Trail.stops",
          "path": {
            "__shape": "https://linked.cm/shape/core/PathList",
            "first": {
              "@id": "https://example.org/field/stage"
            },
            "rest": {
              "first": {
                "@id": "https://example.org/field/stop"
              },
              "rest": {
                "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
              }
            }
          },
          "label": "stops",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Trail"
          },
          "contains": true
        }
      ]
    },
    "shapeHash": "820941e24186e11737c616359aee4f060811d6e2b74f3c3ac7011575f35f42a8"
  }
}
```

#### `shape-sync.data/Specimen`

The shape Specimen.

```ts
syncShape(Specimen, ds, {force: true})
```

Registered after the built-in shapes: `Specimen`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Specimen"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Specimen",
    "targetClass": {
      "@id": "https://example.org/field/Specimen"
    },
    "description": "Line one.\nA \"quoted\" word, a back\\slash, a\ttab: é ☕ 🎉",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Specimen.amount",
          "path": {
            "@id": "https://example.org/field/amount"
          },
          "label": "amount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#decimal"
          },
          "minInclusive": -0.5,
          "maxExclusive": 1e+21,
          "defaultValue": 1e-7
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Specimen.levels",
          "path": {
            "@id": "https://example.org/field/level"
          },
          "label": "levels",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "in": {
            "@list": [
              3,
              1,
              2.5
            ]
          },
          "hasValue": 3
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Specimen.active",
          "path": {
            "@id": "https://example.org/field/active"
          },
          "label": "active",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1,
          "hasValue": true,
          "defaultValue": false
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Specimen.seenOn",
          "path": {
            "@id": "https://example.org/field/seenOn"
          },
          "label": "seenOn",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#date"
          },
          "maxCount": 1,
          "defaultValue": {
            "@date": "2024-02-29T00:00:00.000Z"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Specimen.opensAt",
          "path": {
            "@id": "https://example.org/field/opensAt"
          },
          "label": "opensAt",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#time"
          },
          "maxCount": 1,
          "defaultValue": "09:30:00"
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Specimen.marks",
          "path": {
            "@id": "https://example.org/field/mark"
          },
          "label": "marks",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "in": {
            "@list": [
              "b",
              "a",
              "b",
              "",
              {
                "@id": "https://example.org/field/Mark"
              },
              true
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Specimen.code",
          "path": {
            "@id": "https://example.org/field/code"
          },
          "label": "code",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "order": 0,
          "displayRank": 2,
          "displayHidden": false,
          "pattern": "^\\d+\\/\"[\\\\w]\"$"
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Specimen.habitats",
          "path": {
            "@id": "https://example.org/field/habitat"
          },
          "label": "habitats",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNode"
          },
          "minCount": 0,
          "class": {
            "@id": "https://example.org/field/Habitat"
          }
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Specimen.awkward",
          "path": {
            "@id": "https://example.org/field/a/b"
          },
          "label": "awkward",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "hasValue": {
            "@id": "https://example.org/field/ends-with."
          },
          "defaultValue": {
            "@id": "https://example.org/field/"
          }
        }
      ]
    },
    "shapeHash": "32cf24db12f88dadfeef7d391fa91b3689784f401922b385f5b80a45dd32b996"
  }
}
```

#### `shape-sync.data/Crate`

The shape Crate.

```ts
syncShape(Crate, ds, {force: true})
```

Registered after the built-in shapes: `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://acme.example.org/shape/acme-inventory/Crate"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://acme.example.org/shape/acme-inventory/Crate",
    "properties": {
      "@list": [
        {
          "__id": "https://acme.example.org/shape/acme-inventory/Crate.lids",
          "path": {
            "@id": "https://example.org/field/lid"
          },
          "label": "lids",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://acme.example.org/shape/acme-inventory/Crate"
          },
          "contains": true
        }
      ]
    },
    "shapeHash": "52a6d65a358d18941d95bd1b44e78dfb45d5adeeeecc0ee184768f7fa3dab306"
  }
}
```

## shape-sync.one

Syncing one shape.

#### `shape-sync.one/new`

A shape the store does not have.

```ts
syncShape(Topic, ds)
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[]`

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

#### `shape-sync.one/by-iri`

Named by its IRI.

```ts
syncShape('https://linked.cm/shape/field-notes/Topic', ds)
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[]`

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

#### `shape-sync.one/unchanged`

The stored hash is the same: nothing is written.

```ts
syncShape(Topic, ds)
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/field-notes/Topic","shapeHash":"3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"}]`

#### `shape-sync.one/changed`

The stored hash differs: deleted and written again.

```ts
syncShape(Topic, ds)
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/field-notes/Topic","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"}]`

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

Also what removing a property comes down to: the delete takes the old property shapes with it.

#### `shape-sync.one/no-hash`

Stored without a hash.

```ts
syncShape(Topic, ds)
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/field-notes/Topic"}]`

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

#### `shape-sync.one/no-answer`

A store that answers `null`.

```ts
syncShape(Topic, ds)
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `null`

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

#### `shape-sync.one/other-rows`

Rows about other shapes are ignored.

```ts
syncShape(Topic, ds)
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/field-notes/Section","shapeHash":"3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"}]`

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

#### `shape-sync.one/force`

Forced: no read, always written.

```ts
syncShape(Topic, ds, {force: true})
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

## shape-sync.all

Syncing every registered shape.

#### `shape-sync.all/empty-store`

An empty store: the built-in shapes first, then the rest as registered.

```ts
syncShapes(ds)
```

Registered after the built-in shapes: `Topic`, `Section`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic",
    "https://linked.cm/shape/field-notes/Section"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[]`

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/Shape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/Shape",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/Shape.label",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#label"
          },
          "label": "label",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/Shape.type",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#type"
          },
          "label": "type",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        }
      ]
    },
    "shapeHash": "fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"
  }
}
```

Task 2 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/NodeShape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/NodeShape",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#NodeShape"
    },
    "description": "Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NodeShape.properties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#property"
          },
          "label": "properties",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyShape"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.description",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#comment"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.type",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#type"
          },
          "label": "type",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetClass",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetClass"
          },
          "label": "targetClass",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetNode",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetNode"
          },
          "label": "targetNode",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.extends",
          "path": {
            "@id": "https://linked.cm/ont/core/isExtending"
          },
          "label": "extends",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.closed",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#closed"
          },
          "label": "closed",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
          },
          "label": "ignoredProperties",
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.dependent",
          "path": {
            "@id": "https://linked.cm/ont/core/dependent"
          },
          "label": "dependent",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.sharedTargetClass",
          "path": {
            "@id": "https://linked.cm/ont/core/sharedTargetClass"
          },
          "label": "sharedTargetClass",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetObjectsOf",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetObjectsOf"
          },
          "label": "targetObjectsOf",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generated",
          "path": {
            "@id": "https://linked.cm/ont/core/generated"
          },
          "label": "generated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes",
          "path": {
            "@id": "https://linked.cm/ont/core/generatedShape"
          },
          "label": "generatedShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.shapeHash",
          "path": {
            "@id": "https://linked.cm/ont/core/shapeHash"
          },
          "label": "shapeHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.class",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#class"
          },
          "label": "class",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.orShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#or"
          },
          "label": "orShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.name",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetSubjectsOf",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetSubjectsOf"
          },
          "label": "targetSubjectsOf",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.deactivated",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#deactivated"
          },
          "label": "deactivated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.message",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#message"
          },
          "label": "message",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.severity",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#severity"
          },
          "label": "severity",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.andShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#and"
          },
          "label": "andShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.xoneShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#xone"
          },
          "label": "xoneShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.notShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#not"
          },
          "label": "notShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NodeShape.properties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#property"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.properties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#property"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "https://linked.cm/ont/core/generatedShape"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "https://linked.cm/ont/core/generatedShape"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"
  }
}
```

Task 3 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PropertyShape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PropertyShape",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#PropertyShape"
    },
    "description": "Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.path",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#path"
          },
          "label": "path",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.valueShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#node"
          },
          "label": "valueShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.nodeKind",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#nodeKind"
          },
          "label": "nodeKind",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.datatype",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#datatype"
          },
          "label": "datatype",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxCount"
          },
          "label": "maxCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minCount"
          },
          "label": "minCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.name",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.description",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#description"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.class",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#class"
          },
          "label": "class",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.in",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#in"
          },
          "label": "in",
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.equalsConstraint",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#equals"
          },
          "label": "equalsConstraint",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.disjoint",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#disjoint"
          },
          "label": "disjoint",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.lessThan",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#lessThan"
          },
          "label": "lessThan",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.lessThanOrEquals",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#lessThanOrEquals"
          },
          "label": "lessThanOrEquals",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.hasValue",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#hasValue"
          },
          "label": "hasValue",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.defaultValue",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#defaultValue"
          },
          "label": "defaultValue",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minInclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minInclusive"
          },
          "label": "minInclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxInclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxInclusive"
          },
          "label": "maxInclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minExclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minExclusive"
          },
          "label": "minExclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxExclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxExclusive"
          },
          "label": "maxExclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minLength",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minLength"
          },
          "label": "minLength",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxLength",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxLength"
          },
          "label": "maxLength",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.pattern",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#pattern"
          },
          "label": "pattern",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.order",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#order"
          },
          "label": "order",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.group",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#group"
          },
          "label": "group",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyGroup"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.displayRank",
          "path": {
            "@id": "https://linked.cm/ont/core/displayRank"
          },
          "label": "displayRank",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.displayHidden",
          "path": {
            "@id": "https://linked.cm/ont/core/displayHidden"
          },
          "label": "displayHidden",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.contains",
          "path": {
            "@id": "https://linked.cm/ont/core/contains"
          },
          "label": "contains",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedValueShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedValueShape"
          },
          "label": "qualifiedValueShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedMaxCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedMaxCount"
          },
          "label": "qualifiedMaxCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.deactivated",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#deactivated"
          },
          "label": "deactivated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.message",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#message"
          },
          "label": "message",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.severity",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#severity"
          },
          "label": "severity",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.flags",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#flags"
          },
          "label": "flags",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.languageIn",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#languageIn"
          },
          "label": "languageIn",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.uniqueLang",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#uniqueLang"
          },
          "label": "uniqueLang",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedMinCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedMinCount"
          },
          "label": "qualifiedMinCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.properties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#property"
          },
          "label": "properties",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyShape"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.in.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#in"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.in.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#in"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.languageIn.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#languageIn"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.languageIn.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#languageIn"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.properties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#property"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.properties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#property"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"
  }
}
```

Task 4 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/List"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/List",
    "targetClass": {
      "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/List.first",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#first"
          },
          "label": "first",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/List.rest",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
          },
          "label": "rest",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/List.rest.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/List.rest.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"
  }
}
```

Task 5 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PathNode"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PathNode",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/PathNode"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathNode.inversePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#inversePath"
          },
          "label": "inversePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.alternativePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#alternativePath"
          },
          "label": "alternativePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PathList"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.zeroOrMorePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#zeroOrMorePath"
          },
          "label": "zeroOrMorePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.oneOrMorePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#oneOrMorePath"
          },
          "label": "oneOrMorePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.zeroOrOnePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#zeroOrOnePath"
          },
          "label": "zeroOrOnePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathNode.alternativePath.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#alternativePath"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PathNode.alternativePath.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#alternativePath"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "https://linked.cm/ont/core/PathNode"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"
  }
}
```

Task 6 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PathList"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PathList",
    "targetClass": {
      "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
    },
    "sharedTargetClass": true,
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathList.first",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#first"
          },
          "label": "first",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathList.rest",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
          },
          "label": "rest",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PathList"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathList.rest.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PathList.rest.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"
  }
}
```

Task 7 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PropertyGroup"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PropertyGroup",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#PropertyGroup"
    },
    "description": "Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyGroup.description",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#comment"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyGroup.order",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#order"
          },
          "label": "order",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#decimal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"
  }
}
```

Task 8 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/OntologySync"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/OntologySync",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/OntologySync"
    },
    "description": "The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/OntologySync.ontologyHash",
          "path": {
            "@id": "https://linked.cm/ont/core/ontologyHash"
          },
          "label": "ontologyHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"
  }
}
```

Task 9 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/NamedGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/NamedGraph",
    "targetClass": {
      "@id": "http://www.w3.org/ns/sparql-service-description#NamedGraph"
    },
    "description": "A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.name",
          "path": {
            "@id": "http://www.w3.org/ns/sparql-service-description#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.contentHash",
          "path": {
            "@id": "https://linked.cm/ont/core/contentHash"
          },
          "label": "contentHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.feedsHierarchy",
          "path": {
            "@id": "https://linked.cm/ont/core/feedsHierarchy"
          },
          "label": "feedsHierarchy",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.modified",
          "path": {
            "@id": "http://purl.org/dc/terms/modified"
          },
          "label": "modified",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#dateTime"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.sources",
          "path": {
            "@id": "http://purl.org/dc/terms/source"
          },
          "label": "sources",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.attributedTo",
          "path": {
            "@id": "http://www.w3.org/ns/prov#wasAttributedTo"
          },
          "label": "attributedTo",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"
  }
}
```

Task 10 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/OntologyGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/OntologyGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/OntologyGraph"
    },
    "description": "The registry record of a package's ontology graph. (graph registry, ontology graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.packageHashes",
          "path": {
            "@id": "https://linked.cm/ont/core/packageHash"
          },
          "label": "packageHashes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        }
      ]
    },
    "shapeHash": "192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"
  }
}
```

Task 11 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/ShapesGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/ShapesGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/ShapesGraph"
    },
    "description": "The registry record of a package's shapes graph. (graph registry, shapes graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.packageHashes",
          "path": {
            "@id": "https://linked.cm/ont/core/packageHash"
          },
          "label": "packageHashes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        }
      ]
    },
    "shapeHash": "db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"
  }
}
```

Task 12 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/ComponentsGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/ComponentsGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/ComponentsGraph"
    },
    "description": "The registry record of a package's component index graph. (graph registry, components graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.commit",
          "path": {
            "@id": "https://linked.cm/ont/core/commit"
          },
          "label": "commit",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"
  }
}
```

Task 13 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/DraftGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/DraftGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/DraftGraph"
    },
    "description": "The registry record of a draft graph a dataset owns. (graph registry, draft graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": []
    },
    "shapeHash": "c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"
  }
}
```

Task 14 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

Task 15 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Section"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Section",
    "targetClass": {
      "@id": "https://example.org/field/Section"
    },
    "dependent": true,
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Section.heading",
          "path": {
            "@id": "https://example.org/field/heading"
          },
          "label": "heading",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "minCount": 1,
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Section.position",
          "path": {
            "@id": "https://example.org/field/position"
          },
          "label": "position",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Section.subsections",
          "path": {
            "@id": "https://example.org/field/subsection"
          },
          "label": "subsections",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Section"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Section.subsections.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "https://example.org/field/subsection"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/field-notes/Section.subsections.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "https://example.org/field/subsection"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "https://example.org/field/Section"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "ed5c7a336556ee8ab6d37771466e2eb59bb9546d7f4ea458bf8cca9136f3fdc1"
  }
}
```

#### `shape-sync.all/unchanged`

Nothing changed: one read, no tasks.

```ts
syncShapes(ds)
```

Registered after the built-in shapes: `Topic`, `Section`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic",
    "https://linked.cm/shape/field-notes/Section"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/core/Shape","shapeHash":"fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"},{"id":"https://linked.cm/shape/core/NodeShape","shapeHash":"4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"},{"id":"https://linked.cm/shape/core/PropertyShape","shapeHash":"86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"},{"id":"https://linked.cm/shape/core/List","shapeHash":"75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"},{"id":"https://linked.cm/shape/core/PathNode","shapeHash":"9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"},{"id":"https://linked.cm/shape/core/PathList","shapeHash":"0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"},{"id":"https://linked.cm/shape/core/PropertyGroup","shapeHash":"c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"},{"id":"https://linked.cm/shape/core/OntologySync","shapeHash":"018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"},{"id":"https://linked.cm/shape/core/NamedGraph","shapeHash":"a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"},{"id":"https://linked.cm/shape/core/OntologyGraph","shapeHash":"192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"},{"id":"https://linked.cm/shape/core/ShapesGraph","shapeHash":"db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"},{"id":"https://linked.cm/shape/core/ComponentsGraph","shapeHash":"ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"},{"id":"https://linked.cm/shape/core/DraftGraph","shapeHash":"c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"},{"id":"https://linked.cm/shape/field-notes/Topic","shapeHash":"3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"},{"id":"https://linked.cm/shape/field-notes/Section","shapeHash":"ed5c7a336556ee8ab6d37771466e2eb59bb9546d7f4ea458bf8cca9136f3fdc1"}]`

No tasks.

#### `shape-sync.all/one-changed`

One shape changed.

```ts
syncShapes(ds)
```

Registered after the built-in shapes: `Topic`, `Section`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic",
    "https://linked.cm/shape/field-notes/Section"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/core/Shape","shapeHash":"fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"},{"id":"https://linked.cm/shape/core/NodeShape","shapeHash":"4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"},{"id":"https://linked.cm/shape/core/PropertyShape","shapeHash":"86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"},{"id":"https://linked.cm/shape/core/List","shapeHash":"75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"},{"id":"https://linked.cm/shape/core/PathNode","shapeHash":"9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"},{"id":"https://linked.cm/shape/core/PathList","shapeHash":"0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"},{"id":"https://linked.cm/shape/core/PropertyGroup","shapeHash":"c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"},{"id":"https://linked.cm/shape/core/OntologySync","shapeHash":"018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"},{"id":"https://linked.cm/shape/core/NamedGraph","shapeHash":"a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"},{"id":"https://linked.cm/shape/core/OntologyGraph","shapeHash":"192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"},{"id":"https://linked.cm/shape/core/ShapesGraph","shapeHash":"db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"},{"id":"https://linked.cm/shape/core/ComponentsGraph","shapeHash":"ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"},{"id":"https://linked.cm/shape/core/DraftGraph","shapeHash":"c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"},{"id":"https://linked.cm/shape/field-notes/Topic","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"},{"id":"https://linked.cm/shape/field-notes/Section","shapeHash":"ed5c7a336556ee8ab6d37771466e2eb59bb9546d7f4ea458bf8cca9136f3fdc1"}]`

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

#### `shape-sync.all/order`

Tasks follow the registration, not the answer.

```ts
syncShapes(ds)
```

Registered after the built-in shapes: `Section`, `SubTopic`, `Part`, `Topic`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Section",
    "https://linked.cm/shape/field-notes/SubTopic",
    "https://acme.example.org/shape/acme-inventory/Part",
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/field-notes/Topic","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"},{"id":"https://linked.cm/shape/field-notes/SubTopic"},{"id":"https://linked.cm/shape/core/Shape","shapeHash":"fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"},{"id":"https://linked.cm/shape/core/NodeShape","shapeHash":"4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"},{"id":"https://linked.cm/shape/core/PropertyShape","shapeHash":"86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"},{"id":"https://linked.cm/shape/core/List","shapeHash":"75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"},{"id":"https://linked.cm/shape/core/PathNode","shapeHash":"9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"},{"id":"https://linked.cm/shape/core/PathList","shapeHash":"0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"},{"id":"https://linked.cm/shape/core/PropertyGroup","shapeHash":"c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"},{"id":"https://linked.cm/shape/core/OntologySync","shapeHash":"018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"},{"id":"https://linked.cm/shape/core/NamedGraph","shapeHash":"a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"},{"id":"https://linked.cm/shape/core/OntologyGraph","shapeHash":"192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"},{"id":"https://linked.cm/shape/core/ShapesGraph","shapeHash":"db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"},{"id":"https://linked.cm/shape/core/ComponentsGraph","shapeHash":"ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"},{"id":"https://linked.cm/shape/core/DraftGraph","shapeHash":"c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"}]`

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Section"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Section",
    "targetClass": {
      "@id": "https://example.org/field/Section"
    },
    "dependent": true,
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Section.heading",
          "path": {
            "@id": "https://example.org/field/heading"
          },
          "label": "heading",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "minCount": 1,
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Section.position",
          "path": {
            "@id": "https://example.org/field/position"
          },
          "label": "position",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Section.subsections",
          "path": {
            "@id": "https://example.org/field/subsection"
          },
          "label": "subsections",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Section"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Section.subsections.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "https://example.org/field/subsection"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/field-notes/Section.subsections.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "https://example.org/field/subsection"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "https://example.org/field/Section"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "ed5c7a336556ee8ab6d37771466e2eb59bb9546d7f4ea458bf8cca9136f3fdc1"
  }
}
```

Task 2 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/SubTopic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/SubTopic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "extends": {
      "@id": "https://linked.cm/shape/field-notes/Topic"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/SubTopic.scope",
          "path": {
            "@id": "https://example.org/field/scope"
          },
          "label": "scope",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "d92afc5c3d25d285a48bb20bb64a7f0af072ca8107381216533c356b8c33183f"
  }
}
```

Task 3 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://acme.example.org/shape/acme-inventory/Part"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://acme.example.org/shape/acme-inventory/Part",
    "properties": {
      "@list": [
        {
          "__id": "https://acme.example.org/shape/acme-inventory/Part.sku",
          "path": {
            "@id": "https://example.org/field/sku"
          },
          "label": "sku",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "62d1a307f3cb4cbc53acc042d07f21e929fe38ebc91537e0d74c622251f1ac6c"
  }
}
```

Task 4 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

#### `shape-sync.all/core-package`

Other shapes of core's package are left out.

```ts
syncShapes(ds)
```

Registered after the built-in shapes: `Person`, `Topic`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/core/Shape","shapeHash":"fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"},{"id":"https://linked.cm/shape/core/NodeShape","shapeHash":"4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"},{"id":"https://linked.cm/shape/core/PropertyShape","shapeHash":"86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"},{"id":"https://linked.cm/shape/core/List","shapeHash":"75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"},{"id":"https://linked.cm/shape/core/PathNode","shapeHash":"9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"},{"id":"https://linked.cm/shape/core/PathList","shapeHash":"0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"},{"id":"https://linked.cm/shape/core/PropertyGroup","shapeHash":"c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"},{"id":"https://linked.cm/shape/core/OntologySync","shapeHash":"018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"},{"id":"https://linked.cm/shape/core/NamedGraph","shapeHash":"a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"},{"id":"https://linked.cm/shape/core/OntologyGraph","shapeHash":"192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"},{"id":"https://linked.cm/shape/core/ShapesGraph","shapeHash":"db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"},{"id":"https://linked.cm/shape/core/ComponentsGraph","shapeHash":"ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"},{"id":"https://linked.cm/shape/core/DraftGraph","shapeHash":"c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"},{"id":"https://linked.cm/shape/field-notes/Topic","shapeHash":"3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"}]`

No tasks.

#### `shape-sync.all/orphan-left`

A stored shape without code is left alone.

```ts
syncShapes(ds)
```

Registered after the built-in shapes: `Topic`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/core/Shape","shapeHash":"fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"},{"id":"https://linked.cm/shape/core/NodeShape","shapeHash":"4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"},{"id":"https://linked.cm/shape/core/PropertyShape","shapeHash":"86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"},{"id":"https://linked.cm/shape/core/List","shapeHash":"75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"},{"id":"https://linked.cm/shape/core/PathNode","shapeHash":"9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"},{"id":"https://linked.cm/shape/core/PathList","shapeHash":"0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"},{"id":"https://linked.cm/shape/core/PropertyGroup","shapeHash":"c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"},{"id":"https://linked.cm/shape/core/OntologySync","shapeHash":"018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"},{"id":"https://linked.cm/shape/core/NamedGraph","shapeHash":"a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"},{"id":"https://linked.cm/shape/core/OntologyGraph","shapeHash":"192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"},{"id":"https://linked.cm/shape/core/ShapesGraph","shapeHash":"db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"},{"id":"https://linked.cm/shape/core/ComponentsGraph","shapeHash":"ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"},{"id":"https://linked.cm/shape/core/DraftGraph","shapeHash":"c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"},{"id":"https://linked.cm/shape/field-notes/Topic","shapeHash":"3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"},{"id":"https://linked.cm/shape/field-notes/Gone","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"}]`

No tasks.

#### `shape-sync.all/force`

Forced: no read, every shape written.

```ts
syncShapes(ds, {force: true})
```

Registered after the built-in shapes: `Part`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/Shape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/Shape",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/Shape.label",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#label"
          },
          "label": "label",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/Shape.type",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#type"
          },
          "label": "type",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        }
      ]
    },
    "shapeHash": "fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"
  }
}
```

Task 2 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/NodeShape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/NodeShape",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#NodeShape"
    },
    "description": "Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NodeShape.properties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#property"
          },
          "label": "properties",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyShape"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.description",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#comment"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.type",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#type"
          },
          "label": "type",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetClass",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetClass"
          },
          "label": "targetClass",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetNode",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetNode"
          },
          "label": "targetNode",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.extends",
          "path": {
            "@id": "https://linked.cm/ont/core/isExtending"
          },
          "label": "extends",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.closed",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#closed"
          },
          "label": "closed",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
          },
          "label": "ignoredProperties",
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.dependent",
          "path": {
            "@id": "https://linked.cm/ont/core/dependent"
          },
          "label": "dependent",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.sharedTargetClass",
          "path": {
            "@id": "https://linked.cm/ont/core/sharedTargetClass"
          },
          "label": "sharedTargetClass",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetObjectsOf",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetObjectsOf"
          },
          "label": "targetObjectsOf",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generated",
          "path": {
            "@id": "https://linked.cm/ont/core/generated"
          },
          "label": "generated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes",
          "path": {
            "@id": "https://linked.cm/ont/core/generatedShape"
          },
          "label": "generatedShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.shapeHash",
          "path": {
            "@id": "https://linked.cm/ont/core/shapeHash"
          },
          "label": "shapeHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.class",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#class"
          },
          "label": "class",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.orShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#or"
          },
          "label": "orShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.name",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetSubjectsOf",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetSubjectsOf"
          },
          "label": "targetSubjectsOf",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.deactivated",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#deactivated"
          },
          "label": "deactivated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.message",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#message"
          },
          "label": "message",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.severity",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#severity"
          },
          "label": "severity",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.andShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#and"
          },
          "label": "andShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.xoneShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#xone"
          },
          "label": "xoneShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.notShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#not"
          },
          "label": "notShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NodeShape.properties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#property"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.properties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#property"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "https://linked.cm/ont/core/generatedShape"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "https://linked.cm/ont/core/generatedShape"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"
  }
}
```

Task 3 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PropertyShape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PropertyShape",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#PropertyShape"
    },
    "description": "Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.path",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#path"
          },
          "label": "path",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.valueShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#node"
          },
          "label": "valueShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.nodeKind",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#nodeKind"
          },
          "label": "nodeKind",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.datatype",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#datatype"
          },
          "label": "datatype",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxCount"
          },
          "label": "maxCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minCount"
          },
          "label": "minCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.name",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.description",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#description"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.class",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#class"
          },
          "label": "class",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.in",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#in"
          },
          "label": "in",
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.equalsConstraint",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#equals"
          },
          "label": "equalsConstraint",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.disjoint",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#disjoint"
          },
          "label": "disjoint",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.lessThan",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#lessThan"
          },
          "label": "lessThan",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.lessThanOrEquals",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#lessThanOrEquals"
          },
          "label": "lessThanOrEquals",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.hasValue",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#hasValue"
          },
          "label": "hasValue",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.defaultValue",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#defaultValue"
          },
          "label": "defaultValue",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minInclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minInclusive"
          },
          "label": "minInclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxInclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxInclusive"
          },
          "label": "maxInclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minExclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minExclusive"
          },
          "label": "minExclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxExclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxExclusive"
          },
          "label": "maxExclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minLength",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minLength"
          },
          "label": "minLength",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxLength",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxLength"
          },
          "label": "maxLength",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.pattern",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#pattern"
          },
          "label": "pattern",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.order",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#order"
          },
          "label": "order",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.group",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#group"
          },
          "label": "group",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyGroup"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.displayRank",
          "path": {
            "@id": "https://linked.cm/ont/core/displayRank"
          },
          "label": "displayRank",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.displayHidden",
          "path": {
            "@id": "https://linked.cm/ont/core/displayHidden"
          },
          "label": "displayHidden",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.contains",
          "path": {
            "@id": "https://linked.cm/ont/core/contains"
          },
          "label": "contains",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedValueShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedValueShape"
          },
          "label": "qualifiedValueShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedMaxCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedMaxCount"
          },
          "label": "qualifiedMaxCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.deactivated",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#deactivated"
          },
          "label": "deactivated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.message",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#message"
          },
          "label": "message",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.severity",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#severity"
          },
          "label": "severity",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.flags",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#flags"
          },
          "label": "flags",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.languageIn",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#languageIn"
          },
          "label": "languageIn",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.uniqueLang",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#uniqueLang"
          },
          "label": "uniqueLang",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedMinCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedMinCount"
          },
          "label": "qualifiedMinCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.properties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#property"
          },
          "label": "properties",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyShape"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.in.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#in"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.in.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#in"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.languageIn.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#languageIn"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.languageIn.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#languageIn"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.properties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#property"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.properties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#property"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"
  }
}
```

Task 4 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/List"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/List",
    "targetClass": {
      "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/List.first",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#first"
          },
          "label": "first",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/List.rest",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
          },
          "label": "rest",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/List.rest.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/List.rest.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"
  }
}
```

Task 5 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PathNode"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PathNode",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/PathNode"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathNode.inversePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#inversePath"
          },
          "label": "inversePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.alternativePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#alternativePath"
          },
          "label": "alternativePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PathList"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.zeroOrMorePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#zeroOrMorePath"
          },
          "label": "zeroOrMorePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.oneOrMorePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#oneOrMorePath"
          },
          "label": "oneOrMorePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.zeroOrOnePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#zeroOrOnePath"
          },
          "label": "zeroOrOnePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathNode.alternativePath.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#alternativePath"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PathNode.alternativePath.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#alternativePath"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "https://linked.cm/ont/core/PathNode"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"
  }
}
```

Task 6 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PathList"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PathList",
    "targetClass": {
      "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
    },
    "sharedTargetClass": true,
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathList.first",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#first"
          },
          "label": "first",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathList.rest",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
          },
          "label": "rest",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PathList"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathList.rest.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PathList.rest.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"
  }
}
```

Task 7 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PropertyGroup"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PropertyGroup",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#PropertyGroup"
    },
    "description": "Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyGroup.description",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#comment"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyGroup.order",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#order"
          },
          "label": "order",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#decimal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"
  }
}
```

Task 8 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/OntologySync"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/OntologySync",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/OntologySync"
    },
    "description": "The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/OntologySync.ontologyHash",
          "path": {
            "@id": "https://linked.cm/ont/core/ontologyHash"
          },
          "label": "ontologyHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"
  }
}
```

Task 9 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/NamedGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/NamedGraph",
    "targetClass": {
      "@id": "http://www.w3.org/ns/sparql-service-description#NamedGraph"
    },
    "description": "A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.name",
          "path": {
            "@id": "http://www.w3.org/ns/sparql-service-description#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.contentHash",
          "path": {
            "@id": "https://linked.cm/ont/core/contentHash"
          },
          "label": "contentHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.feedsHierarchy",
          "path": {
            "@id": "https://linked.cm/ont/core/feedsHierarchy"
          },
          "label": "feedsHierarchy",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.modified",
          "path": {
            "@id": "http://purl.org/dc/terms/modified"
          },
          "label": "modified",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#dateTime"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.sources",
          "path": {
            "@id": "http://purl.org/dc/terms/source"
          },
          "label": "sources",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.attributedTo",
          "path": {
            "@id": "http://www.w3.org/ns/prov#wasAttributedTo"
          },
          "label": "attributedTo",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"
  }
}
```

Task 10 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/OntologyGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/OntologyGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/OntologyGraph"
    },
    "description": "The registry record of a package's ontology graph. (graph registry, ontology graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.packageHashes",
          "path": {
            "@id": "https://linked.cm/ont/core/packageHash"
          },
          "label": "packageHashes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        }
      ]
    },
    "shapeHash": "192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"
  }
}
```

Task 11 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/ShapesGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/ShapesGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/ShapesGraph"
    },
    "description": "The registry record of a package's shapes graph. (graph registry, shapes graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.packageHashes",
          "path": {
            "@id": "https://linked.cm/ont/core/packageHash"
          },
          "label": "packageHashes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        }
      ]
    },
    "shapeHash": "db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"
  }
}
```

Task 12 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/ComponentsGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/ComponentsGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/ComponentsGraph"
    },
    "description": "The registry record of a package's component index graph. (graph registry, components graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.commit",
          "path": {
            "@id": "https://linked.cm/ont/core/commit"
          },
          "label": "commit",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"
  }
}
```

Task 13 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/DraftGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/DraftGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/DraftGraph"
    },
    "description": "The registry record of a draft graph a dataset owns. (graph registry, draft graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": []
    },
    "shapeHash": "c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"
  }
}
```

Task 14 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://acme.example.org/shape/acme-inventory/Part"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://acme.example.org/shape/acme-inventory/Part",
    "properties": {
      "@list": [
        {
          "__id": "https://acme.example.org/shape/acme-inventory/Part.sku",
          "path": {
            "@id": "https://example.org/field/sku"
          },
          "label": "sku",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "62d1a307f3cb4cbc53acc042d07f21e929fe38ebc91537e0d74c622251f1ac6c"
  }
}
```

## shape-sync.orphans

Removing stored shapes without code.

#### `shape-sync.orphans/all`

Every orphan.

```ts
syncShapes(ds, {orphanScope: 'all'})
```

Registered after the built-in shapes: `Topic`, `Section`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic",
    "https://linked.cm/shape/field-notes/Section"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/core/Shape","shapeHash":"fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"},{"id":"https://linked.cm/shape/core/NodeShape","shapeHash":"4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"},{"id":"https://linked.cm/shape/core/PropertyShape","shapeHash":"86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"},{"id":"https://linked.cm/shape/core/List","shapeHash":"75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"},{"id":"https://linked.cm/shape/core/PathNode","shapeHash":"9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"},{"id":"https://linked.cm/shape/core/PathList","shapeHash":"0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"},{"id":"https://linked.cm/shape/core/PropertyGroup","shapeHash":"c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"},{"id":"https://linked.cm/shape/core/OntologySync","shapeHash":"018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"},{"id":"https://linked.cm/shape/core/NamedGraph","shapeHash":"a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"},{"id":"https://linked.cm/shape/core/OntologyGraph","shapeHash":"192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"},{"id":"https://linked.cm/shape/core/ShapesGraph","shapeHash":"db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"},{"id":"https://linked.cm/shape/core/ComponentsGraph","shapeHash":"ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"},{"id":"https://linked.cm/shape/core/DraftGraph","shapeHash":"c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"},{"id":"https://linked.cm/shape/field-notes/Topic","shapeHash":"3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"},{"id":"https://linked.cm/shape/field-notes/Section","shapeHash":"ed5c7a336556ee8ab6d37771466e2eb59bb9546d7f4ea458bf8cca9136f3fdc1"}]`

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/field-notes/Gone","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"},{"id":"https://linked.cm/shape/field-notes/Topic"},{"id":"https://linked.cm/shape/other/Shape","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"},{"id":"https://linked.cm/shape/field-notes/Section.subsections.singleOwner"},{"id":"https://linked.cm/shape/core/Shape"},{"id":"https://linked.cm/shape/core/NodeShape"},{"id":"https://linked.cm/shape/core/PropertyShape"},{"id":"https://linked.cm/shape/core/List"},{"id":"https://linked.cm/shape/core/PathNode"},{"id":"https://linked.cm/shape/core/PathList"},{"id":"https://linked.cm/shape/core/PropertyGroup"},{"id":"https://linked.cm/shape/core/OntologySync"},{"id":"https://linked.cm/shape/core/NamedGraph"},{"id":"https://linked.cm/shape/core/OntologyGraph"},{"id":"https://linked.cm/shape/core/ShapesGraph"},{"id":"https://linked.cm/shape/core/ComponentsGraph"},{"id":"https://linked.cm/shape/core/DraftGraph"},{"id":"https://linked.cm/shape/core/Gone","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"}]`

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Gone"
  ]
}
```

Task 2 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/other/Shape"
  ]
}
```

Task 3 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/Gone"
  ]
}
```

The second read is about every stored shape. Generated constraints of a registered shape are no orphans.

#### `shape-sync.orphans/owned`

Only in the namespaces of the registered shapes.

```ts
syncShapes(ds, {orphanScope: 'ownedNamespaces'})
```

Registered after the built-in shapes: `Topic`, `Part`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic",
    "https://acme.example.org/shape/acme-inventory/Part"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/core/Shape","shapeHash":"fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"},{"id":"https://linked.cm/shape/core/NodeShape","shapeHash":"4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"},{"id":"https://linked.cm/shape/core/PropertyShape","shapeHash":"86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"},{"id":"https://linked.cm/shape/core/List","shapeHash":"75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"},{"id":"https://linked.cm/shape/core/PathNode","shapeHash":"9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"},{"id":"https://linked.cm/shape/core/PathList","shapeHash":"0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"},{"id":"https://linked.cm/shape/core/PropertyGroup","shapeHash":"c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"},{"id":"https://linked.cm/shape/core/OntologySync","shapeHash":"018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"},{"id":"https://linked.cm/shape/core/NamedGraph","shapeHash":"a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"},{"id":"https://linked.cm/shape/core/OntologyGraph","shapeHash":"192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"},{"id":"https://linked.cm/shape/core/ShapesGraph","shapeHash":"db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"},{"id":"https://linked.cm/shape/core/ComponentsGraph","shapeHash":"ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"},{"id":"https://linked.cm/shape/core/DraftGraph","shapeHash":"c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"},{"id":"https://linked.cm/shape/field-notes/Topic","shapeHash":"3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"},{"id":"https://acme.example.org/shape/acme-inventory/Part","shapeHash":"62d1a307f3cb4cbc53acc042d07f21e929fe38ebc91537e0d74c622251f1ac6c"}]`

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/other/Shape","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"},{"id":"https://acme.example.org/shape/acme-inventory/Gone","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"},{"id":"https://linked.cm/shape/core/Gone","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"},{"id":"https://linked.cm/shape/field-notes/Gone","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"},{"id":"https://linked.cm/shape/field-notes/nested/Gone","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"}]`

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://acme.example.org/shape/acme-inventory/Gone"
  ]
}
```

Task 2 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Gone"
  ]
}
```

A namespace is the IRI up to its last `/` or `#`. That of the built-in shapes is not owned.

#### `shape-sync.orphans/owned-built-in-only`

With nothing but the built-in shapes no namespace is owned: nothing is deleted.

```ts
syncShapes(ds, {orphanScope: 'ownedNamespaces'})
```

Registered: the built-in shapes only.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/core/Shape","shapeHash":"fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"},{"id":"https://linked.cm/shape/core/NodeShape","shapeHash":"4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"},{"id":"https://linked.cm/shape/core/PropertyShape","shapeHash":"86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"},{"id":"https://linked.cm/shape/core/List","shapeHash":"75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"},{"id":"https://linked.cm/shape/core/PathNode","shapeHash":"9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"},{"id":"https://linked.cm/shape/core/PathList","shapeHash":"0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"},{"id":"https://linked.cm/shape/core/PropertyGroup","shapeHash":"c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"},{"id":"https://linked.cm/shape/core/OntologySync","shapeHash":"018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"},{"id":"https://linked.cm/shape/core/NamedGraph","shapeHash":"a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"},{"id":"https://linked.cm/shape/core/OntologyGraph","shapeHash":"192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"},{"id":"https://linked.cm/shape/core/ShapesGraph","shapeHash":"db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"},{"id":"https://linked.cm/shape/core/ComponentsGraph","shapeHash":"ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"},{"id":"https://linked.cm/shape/core/DraftGraph","shapeHash":"c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"}]`

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/field-notes/Gone","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"},{"id":"https://linked.cm/shape/core/Gone","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"},{"id":"https://linked.cm/shape/core/Shape"},{"id":"https://linked.cm/shape/core/NodeShape"},{"id":"https://linked.cm/shape/core/PropertyShape"},{"id":"https://linked.cm/shape/core/List"},{"id":"https://linked.cm/shape/core/PathNode"},{"id":"https://linked.cm/shape/core/PathList"},{"id":"https://linked.cm/shape/core/PropertyGroup"},{"id":"https://linked.cm/shape/core/OntologySync"},{"id":"https://linked.cm/shape/core/NamedGraph"},{"id":"https://linked.cm/shape/core/OntologyGraph"},{"id":"https://linked.cm/shape/core/ShapesGraph"},{"id":"https://linked.cm/shape/core/ComponentsGraph"},{"id":"https://linked.cm/shape/core/DraftGraph"}]`

No tasks.

#### `shape-sync.orphans/none`

The default, stated.

```ts
syncShapes(ds, {orphanScope: 'none'})
```

Registered after the built-in shapes: `Topic`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/core/Shape","shapeHash":"fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"},{"id":"https://linked.cm/shape/core/NodeShape","shapeHash":"4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"},{"id":"https://linked.cm/shape/core/PropertyShape","shapeHash":"86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"},{"id":"https://linked.cm/shape/core/List","shapeHash":"75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"},{"id":"https://linked.cm/shape/core/PathNode","shapeHash":"9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"},{"id":"https://linked.cm/shape/core/PathList","shapeHash":"0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"},{"id":"https://linked.cm/shape/core/PropertyGroup","shapeHash":"c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"},{"id":"https://linked.cm/shape/core/OntologySync","shapeHash":"018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"},{"id":"https://linked.cm/shape/core/NamedGraph","shapeHash":"a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"},{"id":"https://linked.cm/shape/core/OntologyGraph","shapeHash":"192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"},{"id":"https://linked.cm/shape/core/ShapesGraph","shapeHash":"db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"},{"id":"https://linked.cm/shape/core/ComponentsGraph","shapeHash":"ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"},{"id":"https://linked.cm/shape/core/DraftGraph","shapeHash":"c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"},{"id":"https://linked.cm/shape/field-notes/Topic","shapeHash":"3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"}]`

No tasks.

#### `shape-sync.orphans/after-writes`

After the changed shapes.

```ts
syncShapes(ds, {orphanScope: 'all'})
```

Registered after the built-in shapes: `Topic`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/core/Shape","shapeHash":"fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"},{"id":"https://linked.cm/shape/core/NodeShape","shapeHash":"4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"},{"id":"https://linked.cm/shape/core/PropertyShape","shapeHash":"86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"},{"id":"https://linked.cm/shape/core/List","shapeHash":"75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"},{"id":"https://linked.cm/shape/core/PathNode","shapeHash":"9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"},{"id":"https://linked.cm/shape/core/PathList","shapeHash":"0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"},{"id":"https://linked.cm/shape/core/PropertyGroup","shapeHash":"c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"},{"id":"https://linked.cm/shape/core/OntologySync","shapeHash":"018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"},{"id":"https://linked.cm/shape/core/NamedGraph","shapeHash":"a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"},{"id":"https://linked.cm/shape/core/OntologyGraph","shapeHash":"192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"},{"id":"https://linked.cm/shape/core/ShapesGraph","shapeHash":"db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"},{"id":"https://linked.cm/shape/core/ComponentsGraph","shapeHash":"ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"},{"id":"https://linked.cm/shape/core/DraftGraph","shapeHash":"c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"}]`

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/field-notes/Gone","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"}]`

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

Task 2 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Gone"
  ]
}
```

#### `shape-sync.orphans/force`

Forced: only the read about orphans.

```ts
syncShapes(ds, {orphanScope: 'all', force: true})
```

Registered after the built-in shapes: `Topic`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/field-notes/Gone","shapeHash":"0000000000000000000000000000000000000000000000000000000000000000"}]`

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/Shape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/Shape",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/Shape.label",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#label"
          },
          "label": "label",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/Shape.type",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#type"
          },
          "label": "type",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        }
      ]
    },
    "shapeHash": "fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"
  }
}
```

Task 2 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/NodeShape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/NodeShape",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#NodeShape"
    },
    "description": "Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NodeShape.properties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#property"
          },
          "label": "properties",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyShape"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.description",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#comment"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.type",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#type"
          },
          "label": "type",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetClass",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetClass"
          },
          "label": "targetClass",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetNode",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetNode"
          },
          "label": "targetNode",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.extends",
          "path": {
            "@id": "https://linked.cm/ont/core/isExtending"
          },
          "label": "extends",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.closed",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#closed"
          },
          "label": "closed",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
          },
          "label": "ignoredProperties",
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.dependent",
          "path": {
            "@id": "https://linked.cm/ont/core/dependent"
          },
          "label": "dependent",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.sharedTargetClass",
          "path": {
            "@id": "https://linked.cm/ont/core/sharedTargetClass"
          },
          "label": "sharedTargetClass",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetObjectsOf",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetObjectsOf"
          },
          "label": "targetObjectsOf",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generated",
          "path": {
            "@id": "https://linked.cm/ont/core/generated"
          },
          "label": "generated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes",
          "path": {
            "@id": "https://linked.cm/ont/core/generatedShape"
          },
          "label": "generatedShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.shapeHash",
          "path": {
            "@id": "https://linked.cm/ont/core/shapeHash"
          },
          "label": "shapeHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.class",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#class"
          },
          "label": "class",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.orShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#or"
          },
          "label": "orShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.name",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetSubjectsOf",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetSubjectsOf"
          },
          "label": "targetSubjectsOf",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.deactivated",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#deactivated"
          },
          "label": "deactivated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.message",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#message"
          },
          "label": "message",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.severity",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#severity"
          },
          "label": "severity",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.andShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#and"
          },
          "label": "andShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.xoneShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#xone"
          },
          "label": "xoneShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.notShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#not"
          },
          "label": "notShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NodeShape.properties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#property"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.properties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#property"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "https://linked.cm/ont/core/generatedShape"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "https://linked.cm/ont/core/generatedShape"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"
  }
}
```

Task 3 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PropertyShape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PropertyShape",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#PropertyShape"
    },
    "description": "Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.path",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#path"
          },
          "label": "path",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.valueShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#node"
          },
          "label": "valueShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.nodeKind",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#nodeKind"
          },
          "label": "nodeKind",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.datatype",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#datatype"
          },
          "label": "datatype",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxCount"
          },
          "label": "maxCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minCount"
          },
          "label": "minCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.name",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.description",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#description"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.class",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#class"
          },
          "label": "class",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.in",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#in"
          },
          "label": "in",
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.equalsConstraint",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#equals"
          },
          "label": "equalsConstraint",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.disjoint",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#disjoint"
          },
          "label": "disjoint",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.lessThan",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#lessThan"
          },
          "label": "lessThan",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.lessThanOrEquals",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#lessThanOrEquals"
          },
          "label": "lessThanOrEquals",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.hasValue",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#hasValue"
          },
          "label": "hasValue",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.defaultValue",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#defaultValue"
          },
          "label": "defaultValue",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minInclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minInclusive"
          },
          "label": "minInclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxInclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxInclusive"
          },
          "label": "maxInclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minExclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minExclusive"
          },
          "label": "minExclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxExclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxExclusive"
          },
          "label": "maxExclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minLength",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minLength"
          },
          "label": "minLength",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxLength",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxLength"
          },
          "label": "maxLength",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.pattern",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#pattern"
          },
          "label": "pattern",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.order",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#order"
          },
          "label": "order",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.group",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#group"
          },
          "label": "group",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyGroup"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.displayRank",
          "path": {
            "@id": "https://linked.cm/ont/core/displayRank"
          },
          "label": "displayRank",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.displayHidden",
          "path": {
            "@id": "https://linked.cm/ont/core/displayHidden"
          },
          "label": "displayHidden",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.contains",
          "path": {
            "@id": "https://linked.cm/ont/core/contains"
          },
          "label": "contains",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedValueShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedValueShape"
          },
          "label": "qualifiedValueShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedMaxCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedMaxCount"
          },
          "label": "qualifiedMaxCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.deactivated",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#deactivated"
          },
          "label": "deactivated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.message",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#message"
          },
          "label": "message",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.severity",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#severity"
          },
          "label": "severity",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.flags",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#flags"
          },
          "label": "flags",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.languageIn",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#languageIn"
          },
          "label": "languageIn",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.uniqueLang",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#uniqueLang"
          },
          "label": "uniqueLang",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedMinCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedMinCount"
          },
          "label": "qualifiedMinCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.properties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#property"
          },
          "label": "properties",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyShape"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.in.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#in"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.in.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#in"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.languageIn.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#languageIn"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.languageIn.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#languageIn"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.properties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#property"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.properties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#property"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"
  }
}
```

Task 4 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/List"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/List",
    "targetClass": {
      "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/List.first",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#first"
          },
          "label": "first",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/List.rest",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
          },
          "label": "rest",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/List.rest.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/List.rest.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"
  }
}
```

Task 5 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PathNode"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PathNode",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/PathNode"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathNode.inversePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#inversePath"
          },
          "label": "inversePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.alternativePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#alternativePath"
          },
          "label": "alternativePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PathList"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.zeroOrMorePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#zeroOrMorePath"
          },
          "label": "zeroOrMorePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.oneOrMorePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#oneOrMorePath"
          },
          "label": "oneOrMorePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.zeroOrOnePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#zeroOrOnePath"
          },
          "label": "zeroOrOnePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathNode.alternativePath.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#alternativePath"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PathNode.alternativePath.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#alternativePath"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "https://linked.cm/ont/core/PathNode"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"
  }
}
```

Task 6 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PathList"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PathList",
    "targetClass": {
      "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
    },
    "sharedTargetClass": true,
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathList.first",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#first"
          },
          "label": "first",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathList.rest",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
          },
          "label": "rest",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PathList"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathList.rest.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PathList.rest.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"
  }
}
```

Task 7 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PropertyGroup"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PropertyGroup",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#PropertyGroup"
    },
    "description": "Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyGroup.description",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#comment"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyGroup.order",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#order"
          },
          "label": "order",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#decimal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"
  }
}
```

Task 8 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/OntologySync"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/OntologySync",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/OntologySync"
    },
    "description": "The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/OntologySync.ontologyHash",
          "path": {
            "@id": "https://linked.cm/ont/core/ontologyHash"
          },
          "label": "ontologyHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"
  }
}
```

Task 9 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/NamedGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/NamedGraph",
    "targetClass": {
      "@id": "http://www.w3.org/ns/sparql-service-description#NamedGraph"
    },
    "description": "A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.name",
          "path": {
            "@id": "http://www.w3.org/ns/sparql-service-description#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.contentHash",
          "path": {
            "@id": "https://linked.cm/ont/core/contentHash"
          },
          "label": "contentHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.feedsHierarchy",
          "path": {
            "@id": "https://linked.cm/ont/core/feedsHierarchy"
          },
          "label": "feedsHierarchy",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.modified",
          "path": {
            "@id": "http://purl.org/dc/terms/modified"
          },
          "label": "modified",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#dateTime"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.sources",
          "path": {
            "@id": "http://purl.org/dc/terms/source"
          },
          "label": "sources",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.attributedTo",
          "path": {
            "@id": "http://www.w3.org/ns/prov#wasAttributedTo"
          },
          "label": "attributedTo",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"
  }
}
```

Task 10 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/OntologyGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/OntologyGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/OntologyGraph"
    },
    "description": "The registry record of a package's ontology graph. (graph registry, ontology graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.packageHashes",
          "path": {
            "@id": "https://linked.cm/ont/core/packageHash"
          },
          "label": "packageHashes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        }
      ]
    },
    "shapeHash": "192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"
  }
}
```

Task 11 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/ShapesGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/ShapesGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/ShapesGraph"
    },
    "description": "The registry record of a package's shapes graph. (graph registry, shapes graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.packageHashes",
          "path": {
            "@id": "https://linked.cm/ont/core/packageHash"
          },
          "label": "packageHashes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        }
      ]
    },
    "shapeHash": "db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"
  }
}
```

Task 12 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/ComponentsGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/ComponentsGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/ComponentsGraph"
    },
    "description": "The registry record of a package's component index graph. (graph registry, components graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.commit",
          "path": {
            "@id": "https://linked.cm/ont/core/commit"
          },
          "label": "commit",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"
  }
}
```

Task 13 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/DraftGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/DraftGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/DraftGraph"
    },
    "description": "The registry record of a draft graph a dataset owns. (graph registry, draft graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": []
    },
    "shapeHash": "c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"
  }
}
```

Task 14 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

Task 15 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Gone"
  ]
}
```

## shape-sync.failures

What a sync refuses, and a store that fails.

#### `shape-sync.failures/unknown-iri`

An IRI no shape has.

```ts
syncShape('https://linked.cm/shape/field-notes/Nothing')
```

Refused:

```text
syncShape: no registered shape for IRI https://linked.cm/shape/field-notes/Nothing
```

#### `shape-sync.failures/no-shape`

A class that is not registered.

```ts
syncShape(class Unregistered {} as never)
```

Refused:

```text
syncShape: shape class has no static .shape
```

#### `shape-sync.failures/core-package`

A shape of core's package.

```ts
syncShape(Person)
```

Refused:

```text
syncShape: refusing to sync framework/meta shape https://linked.cm/shape/core/Person
```

#### `shape-sync.failures/built-in`

A built-in shape.

```ts
syncShape(Shape)
```

Refused:

```text
syncShape: refusing to sync framework/meta shape https://linked.cm/shape/core/Shape
```

#### `shape-sync.failures/generated-iri`

A registered shape has the IRI of a generated constraint.

```ts
syncShape(Section)
```

Registered after the built-in shapes: `Section`, `Section.subsections.singleOwner`.

Refused:

```text
Shape IRI https://linked.cm/shape/field-notes/Section.subsections.singleOwner collides with a generated single-owner shape
```

#### `shape-sync.failures/generated-iri-all`

The same, syncing all: nothing is read.

```ts
syncShapes(ds)
```

Registered after the built-in shapes: `Section`, `Section.subsections.singleOwner`.

Refused:

```text
Shape IRI https://linked.cm/shape/field-notes/Section.subsections.singleOwner collides with a generated single-owner shape
```

#### `shape-sync.failures/negated-path`

A path SHACL cannot express: refused after the read, before a write.

```ts
syncShape(Route, ds)
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/field-notes/Route"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[]`

Task 1 fails: The shape https://linked.cm/shape/field-notes/Route cannot be stored: negatedPropertySet cannot be serialized to SHACL sh:path — no SHACL representation.

#### `shape-sync.failures/negated-path-all`

One such path refuses the sync of all.

```ts
syncShapes(ds)
```

Registered after the built-in shapes: `Topic`, `Route`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic",
    "https://linked.cm/shape/field-notes/Route"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[]`

Refused:

```text
The shape https://linked.cm/shape/field-notes/Route cannot be stored: negatedPropertySet cannot be serialized to SHACL sh:path — no SHACL representation.
```

#### `shape-sync.failures/negated-path-force`

Forced, only its own task fails.

```ts
syncShapes(ds, {force: true})
```

Registered after the built-in shapes: `Route`.

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/Shape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/Shape",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/Shape.label",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#label"
          },
          "label": "label",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/Shape.type",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#type"
          },
          "label": "type",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        }
      ]
    },
    "shapeHash": "fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"
  }
}
```

Task 2 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/NodeShape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/NodeShape",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#NodeShape"
    },
    "description": "Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NodeShape.properties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#property"
          },
          "label": "properties",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyShape"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.description",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#comment"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.type",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#type"
          },
          "label": "type",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetClass",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetClass"
          },
          "label": "targetClass",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetNode",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetNode"
          },
          "label": "targetNode",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.extends",
          "path": {
            "@id": "https://linked.cm/ont/core/isExtending"
          },
          "label": "extends",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.closed",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#closed"
          },
          "label": "closed",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
          },
          "label": "ignoredProperties",
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.dependent",
          "path": {
            "@id": "https://linked.cm/ont/core/dependent"
          },
          "label": "dependent",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.sharedTargetClass",
          "path": {
            "@id": "https://linked.cm/ont/core/sharedTargetClass"
          },
          "label": "sharedTargetClass",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetObjectsOf",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetObjectsOf"
          },
          "label": "targetObjectsOf",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generated",
          "path": {
            "@id": "https://linked.cm/ont/core/generated"
          },
          "label": "generated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes",
          "path": {
            "@id": "https://linked.cm/ont/core/generatedShape"
          },
          "label": "generatedShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.shapeHash",
          "path": {
            "@id": "https://linked.cm/ont/core/shapeHash"
          },
          "label": "shapeHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.class",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#class"
          },
          "label": "class",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.orShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#or"
          },
          "label": "orShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.name",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.targetSubjectsOf",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#targetSubjectsOf"
          },
          "label": "targetSubjectsOf",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.deactivated",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#deactivated"
          },
          "label": "deactivated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.message",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#message"
          },
          "label": "message",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.severity",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#severity"
          },
          "label": "severity",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.andShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#and"
          },
          "label": "andShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.xoneShapes",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#xone"
          },
          "label": "xoneShapes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.notShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#not"
          },
          "label": "notShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NodeShape.properties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#property"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.properties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#property"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.ignoredProperties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#ignoredProperties"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "https://linked.cm/ont/core/generatedShape"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/NodeShape.generatedShapes.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "https://linked.cm/ont/core/generatedShape"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#NodeShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"
  }
}
```

Task 3 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PropertyShape"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PropertyShape",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#PropertyShape"
    },
    "description": "Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.path",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#path"
          },
          "label": "path",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.valueShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#node"
          },
          "label": "valueShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.nodeKind",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#nodeKind"
          },
          "label": "nodeKind",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.datatype",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#datatype"
          },
          "label": "datatype",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxCount"
          },
          "label": "maxCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minCount"
          },
          "label": "minCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.name",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.description",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#description"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.class",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#class"
          },
          "label": "class",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.in",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#in"
          },
          "label": "in",
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.equalsConstraint",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#equals"
          },
          "label": "equalsConstraint",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.disjoint",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#disjoint"
          },
          "label": "disjoint",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.lessThan",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#lessThan"
          },
          "label": "lessThan",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.lessThanOrEquals",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#lessThanOrEquals"
          },
          "label": "lessThanOrEquals",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.hasValue",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#hasValue"
          },
          "label": "hasValue",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.defaultValue",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#defaultValue"
          },
          "label": "defaultValue",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minInclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minInclusive"
          },
          "label": "minInclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxInclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxInclusive"
          },
          "label": "maxInclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minExclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minExclusive"
          },
          "label": "minExclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxExclusive",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxExclusive"
          },
          "label": "maxExclusive",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.minLength",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#minLength"
          },
          "label": "minLength",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.maxLength",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#maxLength"
          },
          "label": "maxLength",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.pattern",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#pattern"
          },
          "label": "pattern",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.order",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#order"
          },
          "label": "order",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.group",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#group"
          },
          "label": "group",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyGroup"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.displayRank",
          "path": {
            "@id": "https://linked.cm/ont/core/displayRank"
          },
          "label": "displayRank",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.displayHidden",
          "path": {
            "@id": "https://linked.cm/ont/core/displayHidden"
          },
          "label": "displayHidden",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.contains",
          "path": {
            "@id": "https://linked.cm/ont/core/contains"
          },
          "label": "contains",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedValueShape",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedValueShape"
          },
          "label": "qualifiedValueShape",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/NodeShape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedMaxCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedMaxCount"
          },
          "label": "qualifiedMaxCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.deactivated",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#deactivated"
          },
          "label": "deactivated",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.message",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#message"
          },
          "label": "message",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.severity",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#severity"
          },
          "label": "severity",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/Shape"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.flags",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#flags"
          },
          "label": "flags",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.languageIn",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#languageIn"
          },
          "label": "languageIn",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.uniqueLang",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#uniqueLang"
          },
          "label": "uniqueLang",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.qualifiedMinCount",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#qualifiedMinCount"
          },
          "label": "qualifiedMinCount",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#integer"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.properties",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#property"
          },
          "label": "properties",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PropertyShape"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.in.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#in"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.in.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#in"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.languageIn.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#languageIn"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.languageIn.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#languageIn"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyShape.properties.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#property"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PropertyShape.properties.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#property"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/ns/shacl#PropertyShape"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"
  }
}
```

Task 4 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/List"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/List",
    "targetClass": {
      "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/List.first",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#first"
          },
          "label": "first",
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/List.rest",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
          },
          "label": "rest",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/List"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/List.rest.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/List.rest.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"
  }
}
```

Task 5 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PathNode"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PathNode",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/PathNode"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathNode.inversePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#inversePath"
          },
          "label": "inversePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.alternativePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#alternativePath"
          },
          "label": "alternativePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PathList"
          },
          "contains": true
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.zeroOrMorePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#zeroOrMorePath"
          },
          "label": "zeroOrMorePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.oneOrMorePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#oneOrMorePath"
          },
          "label": "oneOrMorePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathNode.zeroOrOnePath",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#zeroOrOnePath"
          },
          "label": "zeroOrOnePath",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathNode.alternativePath.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/ns/shacl#alternativePath"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PathNode.alternativePath.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/ns/shacl#alternativePath"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "https://linked.cm/ont/core/PathNode"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"
  }
}
```

Task 6 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PathList"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PathList",
    "targetClass": {
      "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
    },
    "sharedTargetClass": true,
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathList.first",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#first"
          },
          "label": "first",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PathList.rest",
          "path": {
            "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
          },
          "label": "rest",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#BlankNodeOrIRI"
          },
          "maxCount": 1,
          "valueShape": {
            "@id": "https://linked.cm/shape/core/PathList"
          },
          "contains": true
        }
      ]
    },
    "generatedShapes": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PathList.rest.singleOwner",
          "generated": true,
          "targetObjectsOf": {
            "@list": [
              {
                "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
              }
            ]
          },
          "properties": {
            "@list": [
              {
                "__id": "https://linked.cm/shape/core/PathList.rest.singleOwner.owners",
                "label": "owners",
                "path": {
                  "__shape": "https://linked.cm/shape/core/PathNode",
                  "inversePath": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest"
                  }
                },
                "qualifiedValueShape": {
                  "class": {
                    "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#List"
                  }
                },
                "qualifiedMaxCount": 1
              }
            ]
          }
        }
      ]
    },
    "shapeHash": "0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"
  }
}
```

Task 7 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/PropertyGroup"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/PropertyGroup",
    "targetClass": {
      "@id": "http://www.w3.org/ns/shacl#PropertyGroup"
    },
    "description": "Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/PropertyGroup.description",
          "path": {
            "@id": "http://www.w3.org/2000/01/rdf-schema#comment"
          },
          "label": "description",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/PropertyGroup.order",
          "path": {
            "@id": "http://www.w3.org/ns/shacl#order"
          },
          "label": "order",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#decimal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"
  }
}
```

Task 8 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/OntologySync"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/OntologySync",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/OntologySync"
    },
    "description": "The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/OntologySync.ontologyHash",
          "path": {
            "@id": "https://linked.cm/ont/core/ontologyHash"
          },
          "label": "ontologyHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"
  }
}
```

Task 9 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/NamedGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/NamedGraph",
    "targetClass": {
      "@id": "http://www.w3.org/ns/sparql-service-description#NamedGraph"
    },
    "description": "A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.name",
          "path": {
            "@id": "http://www.w3.org/ns/sparql-service-description#name"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.contentHash",
          "path": {
            "@id": "https://linked.cm/ont/core/contentHash"
          },
          "label": "contentHash",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.feedsHierarchy",
          "path": {
            "@id": "https://linked.cm/ont/core/feedsHierarchy"
          },
          "label": "feedsHierarchy",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#boolean"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.modified",
          "path": {
            "@id": "http://purl.org/dc/terms/modified"
          },
          "label": "modified",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#dateTime"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.sources",
          "path": {
            "@id": "http://purl.org/dc/terms/source"
          },
          "label": "sources",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        },
        {
          "__id": "https://linked.cm/shape/core/NamedGraph.attributedTo",
          "path": {
            "@id": "http://www.w3.org/ns/prov#wasAttributedTo"
          },
          "label": "attributedTo",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"
  }
}
```

Task 10 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/OntologyGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/OntologyGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/OntologyGraph"
    },
    "description": "The registry record of a package's ontology graph. (graph registry, ontology graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/OntologyGraph.packageHashes",
          "path": {
            "@id": "https://linked.cm/ont/core/packageHash"
          },
          "label": "packageHashes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        }
      ]
    },
    "shapeHash": "192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"
  }
}
```

Task 11 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/ShapesGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/ShapesGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/ShapesGraph"
    },
    "description": "The registry record of a package's shapes graph. (graph registry, shapes graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ShapesGraph.packageHashes",
          "path": {
            "@id": "https://linked.cm/ont/core/packageHash"
          },
          "label": "packageHashes",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          }
        }
      ]
    },
    "shapeHash": "db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"
  }
}
```

Task 12 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/ComponentsGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/ComponentsGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/ComponentsGraph"
    },
    "description": "The registry record of a package's component index graph. (graph registry, components graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.package",
          "path": {
            "@id": "https://linked.cm/ont/core/package"
          },
          "label": "package",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.version",
          "path": {
            "@id": "https://linked.cm/ont/core/version"
          },
          "label": "version",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/core/ComponentsGraph.commit",
          "path": {
            "@id": "https://linked.cm/ont/core/commit"
          },
          "label": "commit",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "datatype": {
            "@id": "http://www.w3.org/2001/XMLSchema#string"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"
  }
}
```

Task 13 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/core/DraftGraph"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/core/DraftGraph",
    "targetClass": {
      "@id": "https://linked.cm/ont/core/DraftGraph"
    },
    "description": "The registry record of a draft graph a dataset owns. (graph registry, draft graph)",
    "extends": {
      "@id": "https://linked.cm/shape/core/NamedGraph"
    },
    "properties": {
      "@list": []
    },
    "shapeHash": "c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"
  }
}
```

Task 14 sends nothing.

Task 14 fails: The shape https://linked.cm/shape/field-notes/Route cannot be stored: negatedPropertySet cannot be serialized to SHACL sh:path — no SHACL representation.

#### `shape-sync.failures/read-fails`

The read fails: nothing is written.

```ts
syncShape(Topic, ds)
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

The store fails: The store is unavailable.

Task 1 fails: Error while executing query: Error: The store is unavailable..

Query related to this error: {"v":"1.11","shape":"https://linked.cm/shape/core/NodeShape","fields":["shapeHash"],"subjects":["https://linked.cm/shape/field-notes/Topic"],"graphs":["https://linked.cm/pkg/core/graph/default"]}

#### `shape-sync.failures/read-fails-all`

The read fails, syncing all.

```ts
syncShapes(ds)
```

Registered after the built-in shapes: `Topic`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

The store fails: The store is unavailable.

Refused:

```text
Error while executing query: Error: The store is unavailable..

Query related to this error: {"v":"1.11","shape":"https://linked.cm/shape/core/NodeShape","fields":["shapeHash"],"subjects":["https://linked.cm/shape/core/Shape","https://linked.cm/shape/core/NodeShape","https://linked.cm/shape/core/PropertyShape","https://linked.cm/shape/core/List","https://linked.cm/shape/core/PathNode","https://linked.cm/shape/core/PathList","https://linked.cm/shape/core/PropertyGroup","https://linked.cm/shape/core/OntologySync","https://linked.cm/shape/core/NamedGraph","https://linked.cm/shape/core/OntologyGraph","https://linked.cm/shape/core/ShapesGraph","https://linked.cm/shape/core/ComponentsGraph","https://linked.cm/shape/core/DraftGraph","https://linked.cm/shape/field-notes/Topic"],"graphs":["https://linked.cm/pkg/core/graph/default"]}
```

#### `shape-sync.failures/delete-fails`

The delete fails: no create follows.

```ts
syncShape(Topic, ds)
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[]`

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

The store fails: The store is unavailable.

Task 1 fails: The store is unavailable.

#### `shape-sync.failures/create-fails`

The create fails: the shape stays deleted.

```ts
syncShape(Topic, ds)
```

Registered after the built-in shapes: `Person`, `Employee`, `Pet`, `Dog`, `Metric`, `Topic`, `Section`, `Entry`, `Article`, `PressRelease`, `Route`, `Part`, `SubTopic`, `IndexCard`, `Trail`, `Specimen`, `Crate`.

Task 1 sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[]`

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://linked.cm/shape/field-notes/Topic",
    "targetClass": {
      "@id": "https://example.org/field/Topic"
    },
    "description": "A subject a note is about.",
    "properties": {
      "@list": [
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.name",
          "path": {
            "@id": "https://example.org/field/topicName"
          },
          "label": "name",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        },
        {
          "__id": "https://linked.cm/shape/field-notes/Topic.broader",
          "path": {
            "@id": "https://example.org/field/broader"
          },
          "label": "broader",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://linked.cm/shape/field-notes/Topic"
          }
        }
      ]
    },
    "shapeHash": "3da22851698a7e0e572ab55ea7e28bc1e2c85bcf87d46f964d2e0072fce500be"
  }
}
```

The store fails: The store is unavailable.

Task 1 fails: The store is unavailable.

#### `shape-sync.failures/one-task-fails`

One task fails, the others stand on their own.

```ts
syncShapes(ds)
```

Registered after the built-in shapes: `Topic`, `Crate`, `Part`.

Planning sends:

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "fields": [
    "shapeHash"
  ],
  "subjects": [
    "https://linked.cm/shape/core/Shape",
    "https://linked.cm/shape/core/NodeShape",
    "https://linked.cm/shape/core/PropertyShape",
    "https://linked.cm/shape/core/List",
    "https://linked.cm/shape/core/PathNode",
    "https://linked.cm/shape/core/PathList",
    "https://linked.cm/shape/core/PropertyGroup",
    "https://linked.cm/shape/core/OntologySync",
    "https://linked.cm/shape/core/NamedGraph",
    "https://linked.cm/shape/core/OntologyGraph",
    "https://linked.cm/shape/core/ShapesGraph",
    "https://linked.cm/shape/core/ComponentsGraph",
    "https://linked.cm/shape/core/DraftGraph",
    "https://linked.cm/shape/field-notes/Topic",
    "https://acme.example.org/shape/acme-inventory/Crate",
    "https://acme.example.org/shape/acme-inventory/Part"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

Answer: `[{"id":"https://linked.cm/shape/core/Shape","shapeHash":"fc738d9a98d9efa5122905d1db2df9c73959c301dde1dcf90f002c866bf990f9"},{"id":"https://linked.cm/shape/core/NodeShape","shapeHash":"4fc67cbc052800752717400fc0b7e56b23cdc58fe051dba372f6a627503be9dd"},{"id":"https://linked.cm/shape/core/PropertyShape","shapeHash":"86d4c0cf0990fe7b0977d235bd133e21a27196ce9fc4b4b6566e5e3324aaf7fa"},{"id":"https://linked.cm/shape/core/List","shapeHash":"75d31adddbd5bbd3fab012c66edc6d439c6c599339c4ff98022f44fe07a0cee2"},{"id":"https://linked.cm/shape/core/PathNode","shapeHash":"9a4fe2465796c07a364fbc8b17ea7376b8a0a54e9209edf618bc0d63431883e2"},{"id":"https://linked.cm/shape/core/PathList","shapeHash":"0f75ac88c1e0c0d509a43dfe4695f750cadeb91c83c8d8903cf62ed59bdc7c3c"},{"id":"https://linked.cm/shape/core/PropertyGroup","shapeHash":"c04cd08aa9ffe53ba015262d99e7a91fdfe4c2081b5710e3ceaab02940d99a57"},{"id":"https://linked.cm/shape/core/OntologySync","shapeHash":"018729402e6e46957a5f4b995fcc5b58c5ffac9230ea17fcf8d92609ad986658"},{"id":"https://linked.cm/shape/core/NamedGraph","shapeHash":"a8863f426877d78a9e76448c847bb431a4a632acc877ca86f397237e87bbc1ce"},{"id":"https://linked.cm/shape/core/OntologyGraph","shapeHash":"192d75c22169b9ba3a9b8fa5ad51b9ed34852d9ad7fa33d9c1a19bc7acbcb923"},{"id":"https://linked.cm/shape/core/ShapesGraph","shapeHash":"db775bdc02615b5765b4131338085962f58c2d357863af43ab41a338e341bfff"},{"id":"https://linked.cm/shape/core/ComponentsGraph","shapeHash":"ced4d541ce0f45b119164cb0d11da5a656fcff97f2487390405b1969aed16350"},{"id":"https://linked.cm/shape/core/DraftGraph","shapeHash":"c9421668367db1c8fc1afc6e013a8b69b8fe4923fa48260fd19859eafe743fdf"}]`

Task 1 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://linked.cm/shape/field-notes/Topic"
  ],
  "keepIncoming": true
}
```

The store fails: The store is unavailable.

Task 1 fails: The store is unavailable.

Task 2 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://acme.example.org/shape/acme-inventory/Crate"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://acme.example.org/shape/acme-inventory/Crate",
    "properties": {
      "@list": [
        {
          "__id": "https://acme.example.org/shape/acme-inventory/Crate.lids",
          "path": {
            "@id": "https://example.org/field/lid"
          },
          "label": "lids",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#IRI"
          },
          "valueShape": {
            "@id": "https://acme.example.org/shape/acme-inventory/Crate"
          },
          "contains": true
        }
      ]
    },
    "shapeHash": "52a6d65a358d18941d95bd1b44e78dfb45d5adeeeecc0ee184768f7fa3dab306"
  }
}
```

Task 3 sends:

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "mode": "ids",
  "ids": [
    "https://acme.example.org/shape/acme-inventory/Part"
  ],
  "keepIncoming": true
}
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/NodeShape",
  "data": {
    "__id": "https://acme.example.org/shape/acme-inventory/Part",
    "properties": {
      "@list": [
        {
          "__id": "https://acme.example.org/shape/acme-inventory/Part.sku",
          "path": {
            "@id": "https://example.org/field/sku"
          },
          "label": "sku",
          "nodeKind": {
            "@id": "http://www.w3.org/ns/shacl#Literal"
          },
          "maxCount": 1
        }
      ]
    },
    "shapeHash": "62d1a307f3cb4cbc53acc042d07f21e929fe38ebc91537e0d74c622251f1ac6c"
  }
}
```
