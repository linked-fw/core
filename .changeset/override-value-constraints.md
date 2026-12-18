---
'@_linked/core': minor
---

An override inherits every value constraint it does not restate, and a restated one may only tighten. Before, an override such as `required: true` on an inherited `email` dropped the inherited `pattern`, lengths, ranges and the rest, so `validate` was weaker than SHACL.

```ts
@linkedShape
class Person extends Shape {
  static targetClass = ex.Person;
  @literalProperty({path: ex.email, pattern: /^[^@\s]+@[^@\s]+$/, maxLength: 80})
  get email(): string { return ''; }
}

@linkedShape
class Employee extends Person {
  static targetClass = ex.Employee;
  @literalProperty({path: ex.email, required: true}) // keeps the pattern and maxLength
  get email(): string { return ''; }
}

validate(Employee, {email: 'not-an-email'}); // now a sh:PatternConstraintComponent violation (was: conforms)
```

- Inherited when omitted: `pattern` (with its flags), `minLength`, `maxLength`, `minInclusive`, `maxInclusive`, `minExclusive`, `maxExclusive`, `in`, `languageIn`, `uniqueLang`, `hasValue`, `equals`, `disjoint`, `lessThan`, `lessThanOrEquals`. `validate`, `getUniquePropertyShapes` and form readers see them; a shape registered from data inherits the ones it omits too.
- Tighten only: `minLength` and lower bounds may go up, `maxLength` and upper bounds down, `in` and `languageIn` may keep a subset, `uniqueLang` may go from `false` to `true`; a `pattern` must be the same source and flags, and `hasValue` and the pair constraints the same value. A widening throws at registration (`maxLength cannot be increased (80 -> 200)`), is a warning for a shape known only as data, and an `override-not-tightened` finding in the shape check.
- An override's Turtle states only what it declares: `shapesToTurtle`, a package's `shapes.ttl` and shape sync leave out every field the override inherited (cardinality, node kind, datatype, class, value shape, `contains`, `group`, the value constraints), so a SHACL validator no longer reports a parent's failure twice. The registry keeps the inherited values and lists them as `inheritedFields` (`declaredPropertyShape(ps)` gives the declared part); `registerRuntimeShape` and `ShapeCatalog.from` inherit what a stored override omits. Stored shapes are rewritten once (`SHAPE_HASH_VERSION` 8).

```turtle
# Employee.email, declared as @literalProperty({path: ex.email, required: true})
<…/Employee.email>
  a sh:PropertyShape ;
  rdfs:label "email" ;
  sh:minCount "1"^^xsd:integer ;
  sh:path ex:email .
# the pattern and maxLength apply through Person.email
```
