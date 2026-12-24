# Linked for Java

Declare the shapes of your data as interfaces, and write queries that the compiler checks. A query is a value; its
`toJson()` is DSL-JSON 1.10, byte for byte what `@_linked/core` writes, so any Linked server can run it.

```java
Person_.select(p -> fields(p.name, p.friends().name))
        .where(p -> p.name.eq("Semmy").and(p.friends().some(f -> f.name.eq("Moa"))))
        .orderBy(p -> p.name)
        .limit(10)
        .toJson();
```

Java 17 or later, no dependencies at run time.

## Install

Not published yet: run `./mvnw install -DskipTests` here first. Then add the library, and its annotation processor to the
compiler plugin (in Gradle: `implementation` and `annotationProcessor`):

```xml
<dependency>
  <groupId>cm.linked</groupId>
  <artifactId>linked-core</artifactId>
  <version>0.1.0-SNAPSHOT</version>
</dependency>

<plugin>
  <artifactId>maven-compiler-plugin</artifactId>
  <configuration>
    <annotationProcessorPaths>
      <path>
        <groupId>cm.linked</groupId>
        <artifactId>linked-processor</artifactId>
        <version>0.1.0-SNAPSHOT</version>
      </path>
    </annotationProcessorPaths>
  </configuration>
</plugin>
```

## Shapes

Name the package once, in `package-info.java`. The name decides the IRIs of its shapes.

```text
@LinkedPackage(name = "@acme/crm")
package com.acme.crm;
```

A shape is an interface, and a property is a method. The Java type gives the datatype and how many values there can be.

```java
@LinkedShape(targetClass = "https://acme.example/Person")
public interface Person extends Shape {

    @LiteralProperty(path = "https://acme.example/name", required = true, maxLength = 80)
    String name();

    @LiteralProperty(path = "https://acme.example/hobby")
    String hobby();

    @LiteralProperty(path = "https://acme.example/birthDate")
    LocalDate birthDate();

    @ObjectProperty(path = "https://acme.example/bestFriend")
    Person bestFriend();

    @ObjectProperty(path = "https://acme.example/friend")
    Set<Person> friends();
}
```

```java
@LinkedShape(targetClass = "https://acme.example/Employee")
public interface Employee extends Person {

    @LiteralProperty(path = "https://acme.example/department")
    String department();

    // Narrows the inherited relation. Repeat pattern, lengths, ranges and in: those are not inherited.
    @ObjectProperty(path = "https://acme.example/bestFriend")
    @Override
    Employee bestFriend();
}
```

The interfaces only declare; you do not implement them. For each, the processor generates a model, `Person_`, and
lists the shape in `META-INF/services`, where the library finds it. A declaration that makes no sense is a compile error
at the line that causes it. `@Property` lists what each Java type means and all other options.

A shape that is not found is an error at its first query, in two setups:

- **A `module-info.java`** needs `requires cm.linked.core;` and, for each shape, `provides
  cm.linked.shape.ShapeProvider with com.acme.crm.Person_.Provider;`.
- **Jars merged into one** must merge the services files too: the `ServicesResourceTransformer` of the Shade plugin.

## Queries

In a model, literals are fields and relations are methods, so that a shape can refer to itself: `p.name`,
`p.bestFriend().name`, `p.friends().friends().name`. The examples import `cm.linked.query.Linked.*` and
`cm.linked.query.Order.*` statically.

**Select.** Several fields go in `fields(…)`, or in a function each. `as` names one.

```java
Person_.select(p -> fields(
        p.name,
        p.birthDate.year().as("born"),
        p.friends().size().as("friendCount"),
        p.friends().where(f -> f.hobby.eq("Chess")).select(f -> f.name).orderBy(f -> f.name, DESC).limit(5).as("players"),
        p.friends().as(Employee_.SHAPE).department));
Person_.select(p -> fields(p.name, p.bestFriend().name));
Person_.selectAll();
```

**One node, or some.** An id is a full IRI, or a prefixed name after `Prefix.add`.

```java
Person_.select(p -> p.name).forId("https://acme.example/moa");
Person_.select(p -> p.name).forIds(ref("https://acme.example/moa"), ref("https://acme.example/jinx"));
Person_.exists("https://acme.example/moa");
```

**`forIds` with an empty collection reads every node**, as in the TypeScript library. Check for it before you pass a list
of ids that can be empty.

**Conditions.** A path only has the methods its type allows: a string has `startsWith`, a set of nodes `some`, `every` and
`none`.

```java
Person_.select(p -> p.name)
        .where(p -> p.hobby.oneOf("Chess", "Go").or(p.hobby.isNotDefined()))
        .minus(Employee_.SHAPE);
Person_.select().where(p -> p.friends().every(f -> f.birthDate.lt(LocalDate.of(2000, 1, 1)))).count();
```

A second `where` adds to the first, here and on updates and deletes; in `@_linked/core` it replaces it.

**Groups.**

```java
Person_.select(p -> fields(p.hobby.as("hobby"), count().as("people")))
        .groupBy("hobby")
        .having("people", n -> n.gt(1))
        .orderBy("people", DESC);
```

What is no key needs an aggregate: `count()`, `min()`, `max()` or `countDistinct()`. There is no sum or average: the
query language of Linked has none.

```java
Person_.select(p -> fields(
                p.hobby.as("hobby"),
                p.birthDate.max().as("youngest"),
                p.bestFriend().countDistinct().as("friends")))
        .groupBy("hobby");
```

**Changes.** Data is checked against the shape when the query is made; the exception lists every problem. Setting `null`
clears a property, as `unsetHobby()` does; a required one only with `forceUnset("name")`. In `update` a second parameter
reads the present values.

```java
Person_.create(p -> p.name("Moa").bestFriend(f -> f.name("Jinx")).friends(ref("https://acme.example/semmy")));
Person_.update(p -> p.addFriends(ref("https://acme.example/moa")).unsetHobby()).forId("https://acme.example/semmy");
Person_.update((p, old) -> p.name(old.name.ucase())).where(p -> p.hobby.eq("Chess"));
Person_.deleteWhere(p -> p.name.eq("Moa"));
```

**Who asks.** A context is filled in where the query runs. `user.withValue(…)` gives it a node here, or a lookup such as
`() -> session.user()`; a query `forId(user)` is then for that node.

```java
Context user = Context.named("user").withValue(ref("https://acme.example/moa"));
Person_.select(p -> p.name).where(p -> p.bestFriend().eq(user).or(p.name.eq(user.as(Person_.SHAPE).name)));
```

A property of a context can only be read when the context has a value here. **Compare ids where you can**,
`p.bestFriend().eq(user)`: the server now looks `name` up on the shape that is queried, not on that of the context. When
the two differ, it may refuse the query or read another property.

**Shapes known at run time.** `DynamicShape` offers the same queries by label.

```java
DynamicShape.of("https://linked.cm/shape/acme-crm/Person")
        .select(p -> fields(p.string("name"), p.nodes("friends").strings("name")));
```

### Common mistakes

| Instead of | Write | Why |
| --- | --- | --- |
| `p.friends.name`, `p.name()` | `p.friends().name`, `p.name` | A relation is a method, a literal or a list a field. |
| `p.name == "Moa"`, `p.name.equals("Moa")` | `p.name.eq("Moa")` | Java compares the path itself; the first two give a `boolean`, which is no condition. |
| `a && b`, `!a` | `a.and(b)`, `a.not()` or `not(a)` | The same. |
| `.where(p -> val(true))`, `p.active.and(p.friends().some(…))` | `p.active.eq(true).and(…)` | A boolean alone has no form in the JSON there. |
| `p.name.eq("Dr. " + p.hobby)` | `p.name.eq(concat("Dr. ", p.hobby))` | A query cannot read a value while it is built. |
| `p.friends().name.eq("Moa")` | `p.friends().some(f -> f.name.eq("Moa"))`, `p.friends().name.eq("Moa")` | Of several, say how many must match. |
| `p.friends().where(…).size().gt(2)` | `some`, `every` or `none` with the condition | Only what is selected or sorted by keeps a filter. |
| `Person_.select().where(p -> p.eq(ref))` | `Person_.select().forId(ref)` | `forId` gives one node, `forIds` several. |
| `forId("moa")` | `forId("https://acme.example/moa")` | An id is an IRI, or a prefixed name of a registered prefix. |
| `p.friends().some(f -> f.name.eq(p.name))` | no form | **Inside `some`, `every`, `none` and `where` every path starts at the member**: this compares the friend's name with itself. A select sends it like that, as the TypeScript library does; an update or delete refuses it. |

**Patterns** mean what they mean in JavaScript, with one difference to know: a reference to a group that took no part
matches nothing here, and the empty text there. So data for `^(a)?b\1$` may not be `"b"`, which JavaScript accepts.

[FEATURES.md](FEATURES.md) has every feature: triples, named graphs, property paths, lists, field sets and more.

## Run a query

Tell the library where the data is, once, when the application starts. `exec()` then waits for the answer and
`execAsync()` does not.

```java
LinkedStorage.setDefaultDataset(new RemoteDataset("https://data.acme.example", System.getenv("DATA_TOKEN")));
List<Person> people = Person_.select(p -> p.name).exec();
```

Queries, field sets and descriptions of nodes never change: each method gives a new one, so they can be shared and built
upon.

## Shapes as data

`ShapeRegistry` knows every shape on the class path.

```java
ShapeRegistry shapes = ShapeRegistry.global();
shapes.all().forEach(shape -> System.out.println(shape.id() + " " + shape.labels()));
shapes.shapesForClass("https://acme.example/Person");
shapes.subShapes(Person_.SHAPE);
```

`ShapeTurtle` writes shapes as SHACL; the same shapes always give the same text.

```java
String turtle = new ShapeTurtle().prefix("ex", "https://acme.example/").write(Person_.SHAPE, Employee_.SHAPE);
```

`ShapeSync` stores them in a dataset, each with a hash, so that the next sync only writes what changed. It gives a task
for each shape to write. Run them in turn, or side by side with `CompletableFuture`.

```java
ShapeSync sync = ShapeSync.to(dataset);
sync.all().forEach(Runnable::run);
sync.one(Person_.SHAPE).run();
CompletableFuture.allOf(sync.all().stream().map(CompletableFuture::runAsync).toArray(CompletableFuture[]::new)).join();
```

Stored shapes that are not registered stay. `sync.orphans(ShapeSync.OrphanScope.OWNED_NAMESPACES)` deletes those in
the namespaces of your packages, and `ALL` every one. **Both delete data**: "not registered" only means that this
application did not load the shape. Use the first when every shape of your packages is on the class path, the second
only for the one application that writes to the dataset, with all shapes loaded. `ALL` is refused when no shapes but
those of the library are registered, as it would delete every other one.

To see what a sync covers before it runs, look at the shapes and at the tasks. `all()` only reads; a task writes when it
runs.

```java
ShapeRegistry.global().all().forEach(shape -> System.out.println(shape.id()));
ShapeSync owned = ShapeSync.to(dataset).orphans(ShapeSync.OrphanScope.OWNED_NAMESPACES);
owned.all().forEach(task -> System.out.println(task.shape()));
```

A sync reads rows from the dataset, so its answer to a select must be
JSON: `[{"id": "…", "shapeHash": "…"}]`.

## Work on the library

```bash
./mvnw verify            # compile, test, check the format
./mvnw spotless:apply    # format
./mvnw -pl core,processor package javadoc:javadoc -DskipTests
```

| Module | Holds |
| --- | --- |
| `core` | shapes, the query model, the JSON encoder |
| `processor` | reads `@LinkedShape` and writes the models |
| `conformance` | the tests; never published |

The tests write every case of the [wire contract](../contract) as a query and compare the bytes. `contract.lock.json`
pins the contract. `LINKED_CONTRACT_DIR` points the tests at another copy. After a change to what the processor writes,
run the tests once with `LINKED_UPDATE_MODELS=1` to renew the models inside `core`.
