# Java

## PR

**Linked for Java: the DSL of the core on Java interfaces, with ontologies, routing over data servers and typed answers.**

**1. The words of your data**, in one class. They are plain constants, so annotations can use them.

```java
/** The words that the data of the shop is written with. */
@LinkedOntology(name = "shop", suggestedPrefix = "shop", data = "shop.ttl")
public final class Shop {

    public static final String NAMESPACE = "https://acme.example/shop/";

    public static final String Customer = NAMESPACE + "Customer";
    public static final String Address = NAMESPACE + "Address";
    public static final String Bike = NAMESPACE + "Bike";
    public static final String Brand = NAMESPACE + "Brand";
    public static final String Repair = NAMESPACE + "Repair";

    public static final String name = NAMESPACE + "name";
    public static final String email = NAMESPACE + "email";
    public static final String address = NAMESPACE + "address";
    public static final String street = NAMESPACE + "street";
    public static final String postcode = NAMESPACE + "postcode";
    public static final String owns = NAMESPACE + "owns";
    public static final String kind = NAMESPACE + "kind";
    public static final String brand = NAMESPACE + "brand";
    public static final String bike = NAMESPACE + "bike";
    public static final String minutes = NAMESPACE + "minutes";
    public static final String finishedOn = NAMESPACE + "finishedOn";

    /** A term, or anything else in this namespace, as a node. */
    public static Ref ns(String term) {
        return Ref.of(NAMESPACE + term);
    }

    private Shop() {}
}
```

**2. The shapes**, one interface for each, with what their values must be.

```java
/** Someone who brings bikes. */
@LinkedShape(targetClass = Shop.Customer)
public interface Customer extends Shape {

    @LiteralProperty(path = Shop.name, required = true, minLength = 2, maxLength = 80)
    String name();

    @LiteralProperty(path = Shop.email, pattern = "^[^@\\s]+@[^@\\s]+$")
    String email();

    /** Part of the customer, and deleted with it. */
    @ObjectProperty(path = Shop.address, contains = true)
    Address address();

    @ObjectProperty(path = Shop.owns)
    Set<Bike> bikes();
}
```

```java
/** Where a customer lives. */
@LinkedShape(targetClass = Shop.Address)
public interface Address extends Shape {

    @LiteralProperty(path = Shop.street, required = true)
    String street();

    @LiteralProperty(path = Shop.postcode, required = true, pattern = "^\\d{4} [A-Z]{2}$")
    String postcode();
}
```

[Bike](../examples/src/main/java/com/acme/bikes/Bike.java) allows a `kind` from a list and a `brand` that is an IRI, and
[Repair](../examples/src/main/java/com/acme/bikes/Repair.java) between 5 and 480 `minutes`.

**3. Where the data is**, said once. Here repairs are in the workshop, and everything else is in the main database.

```java
static void connect(String config, Map<String, String> variables) {
    Map<String, Dataset> datasets = DatasetsConfig.parse(config, variables).loadStores();
    LinkedStorage.setDefaultDataset(datasets.get("main"));
    LinkedStorage.setDatasetForShapes(datasets.get("workshop"), Repair_.SHAPE);
}
```

**4. Ask.** `Customer_` is generated from `Customer`. The rows are customers with what you selected.

```java
void listCargoBikers() {
    List<Customer> customers = Customer_.select(c -> fields(c.name, c.address().postcode, c.bikes().name))
            .where(c -> c.bikes().some(b -> b.kind.eq("cargo")))
            .orderBy(c -> c.name)
            .exec();

    for (Customer customer : customers) {
        out.println(customer.name() + " in " + customer.address().postcode());
        customer.bikes().forEach(bike -> out.println("  " + bike.name()));
    }
}
```

A row can also be a record of your own:

```java
record Workload(LocalDate day, long repairs, int longest) {}

void showWorkload() {
    List<Workload> days = Repair_.select(r -> fields(
                    r.finishedOn.as("day"),
                    count().as("repairs"),
                    r.minutes.max().as("longest")))
            .where(r -> r.finishedOn.gte(LocalDate.of(2026, 3, 1)))
            .groupBy("day")
            .orderBy("day", DESC)
            .as(Workload.class)
            .exec();

    days.forEach(day ->
            out.println(day.day() + ": " + day.repairs() + " done, the longest in " + day.longest() + " minutes"));
}
```

**5. Write.** `exec()` checks the data before it sends anything, and the exception lists every problem.

```java
Ref register() {
    Customer moa = Customer_.create(c -> c.name("Moa")
                    .email("moa@acme.example")
                    .address(a -> a.street("Kade 1").postcode("1011 AB"))
                    .bikes(ref("https://acme.example/bikes/7")))
            .exec();
    return Ref.of(moa.id());
}

void changeAndDelete(Ref customer) {
    Customer_.update((c, old) -> c.name(old.name.concat(" Berg")).unsetEmail())
            .forId(customer)
            .exec();
    Customer_.delete(customer).exec();
}

void refuseAWrongPostcode() {
    try {
        Customer_.create(c -> c.name("J").address(a -> a.street("Kade 2").postcode("1011")))
                .exec();
    } catch (InvalidDataException e) {
        out.println(e.getMessage());
    }
}
```

**What is sent.** The first query is this DSL-JSON 1.11, byte for byte what `@_linked/core` writes:

```json
{"v":"1.11","shape":"https://linked.cm/shape/bikes/Customer","fields":["name","address.postcode","bikes.name"],"where":{"bikes.some":{"kind":"cargo"}},"sortBy":[{"name":"ASC"}]}
```

**Try it** from `translations/java`. The example brings two small servers that stand in for yours:

```bash
./mvnw verify
java -jar examples/target/linked-examples-0.1.0-SNAPSHOT.jar
```

What is in it:

- **The whole DSL**, with the names of the core. Every case of contract 1.11.0 gives the same bytes, or is refused as the
  case says. The README has the query examples of the core in the same order.
- **Conditions over more than one node**: a callback uses the nodes around it, `p.knows().some(f -> f.hobby.eq(p.hobby))`;
  `Person_.match(…)` finds nodes that no relation reaches; `sharedAs` makes two paths end at the same node.
- **Query extensions**: a package adds the functions of its store as static methods, `Geo.distance(p.location, home)`, and
  its own types of values, all checked by the compiler.
- **Ontologies** as classes of constants, registered with their Turtle files, and one prefix map for each application.
- **Routing.** `LinkedStorage` sends a query to the dataset of its shape. `RemoteDataset` speaks with a data server, and
  the datasets can come from `linked.backend.datasets.json`. Any class that implements `Dataset` is one too.
- **Typed answers**: your own interface or a record. A property that was not selected throws, and an answer that does not
  fit names the field.
- **Transactions.** Code can tell a write or a commit that failed from one that may have been carried out all the same,
  also when the code of the transaction hides the exception.
- **Shapes as data**: a registry, SHACL in Turtle, hashes, a sync of shape graphs that also works through a data server,
  and catalogs of shapes that are read at run time.
- **A sync of ontologies**: `new OntologyGraphSync().runRouted()` writes the Turtle files of each package to the datasets
  that use its terms, and nothing when they did not change.
- **Safe by default.** One request for one write, no redirects, no token in a message, limits on what is read, and no
  class loaded by a name in a file.
- No dependencies at run time. Only the sync of ontologies needs one, to read Turtle, in an artifact of its own. Tested on
  JDK 17 and 21 with every warning an error.

Start reading at `README.md`, then `FEATURES.md`.

## Details

### Parts

- `core`: `cm.linked.shape` (definitions, registry, catalogs, Turtle, hash, sync), `ontology`, `query` (the DSL and the
  reading of answers), `storage` (routing, `RemoteDataset`, transactions, the file) and `wire` (the encoder and the reader
  of JSON, which know nothing of the DSL and are not exported).
- `processor`: reads the annotations, applies the rules of `core` and writes `Customer_` for `Customer`.
- `turtle`, optional: reads Turtle with RDF4J for `OntologyGraphSync`, which finds it through `ServiceLoader`.
- `examples`: the bike shop. `conformance`: the tests.

### Where it differs from the core, and why

| In the core | Here | Why |
| --- | --- | --- |
| `Person.select(…)` | `Person_.select(…)` | An interface of the user cannot be given static methods. |
| `equals` | `eq` | Every object has `equals(Object)`; an overload would compile and compare the wrong thing. |
| `.for(id)` | `.forId(id)`, `.forIds(…)` | `for` is a keyword. |
| `$type()` | `rdfType()` | A `$` in a name is for generated code. |
| `p.name`, `p.knows` | `p.name`, `p.knows()` | A relation can lead back to its own shape, so its model is made when asked for. |
| an array or object in `select` | `fields(…)`, with `.as("name")` | Java has no literals for either. |
| `await` | `exec()`, and `execAsync()` for a `CompletableFuture` | Java 17 code waits; web frameworks bring their own threads. |
| `null` for no node | `Optional` | The compiler makes the caller look. |
| the type of the row follows the select | your interface, a record or a `Row` | An interface is there already. An unselected property throws, as `null` would lie. |
| decorators on a class | `@LiteralProperty` and `@ObjectProperty` on an interface | Two annotations, so that each has only options that make sense for it. |
| `Shape.exists(id)`, `Shape.delete(id)` | `Ask.forNode(id)`, `Shape_.delete(id)` | A shape type has no static methods of its own here. |
| `path.as('x')`, `path.matches(other)` | `sharedAs("x")`, `sharedWith(other)` | `as` is the cast and `matches` the regular expression. |
| `Shape.match(…)` | `Person_.match(…)` | Generated beside `select`. It gives nodes, so it cannot be sent by itself. |
| `p.location.distance(home)` of an extension | `Geo.distance(p.location, home)` | Java has no extension methods. With `import static` it is `distance(p.location, home)`. |
| labels as an object, `{path, as}` | `.as("name")` on what is selected | As for every field. |
| ontology modules are generated | constants written by hand | An annotation needs a constant of the compiler. |
| `import` registers | `ServiceLoader` registers | It works across jars and needs no list. |
| `loadStores` imports a module by name | names are registered in code | Whoever writes the file could run code. |
| `forwardUserToken` | `headers(address -> …)` | There is no sign-in package here to take the token from. |
| `withShapeCatalog` | the same, and `catalog.shape(iri)` | A scope is for one thread; a value has no such trap. |

### Decisions

| Question | Choice |
| --- | --- |
| A value of the core that Java cannot tell from another | refused, with what to write instead |
| A row read back or made | is a node wherever an id goes |
| A write of many | an update gives nothing, a delete a `DeleteResult` |
| A wrong write | throws when it is executed or written as JSON, not where it is made, so that a transaction hears of it: caught or not, the transaction rolls back. A read or a graph query that is wrong throws where it is made |
| Numbers of Java without a counterpart elsewhere | `long` is `xsd:integer` and `float` is `xsd:double`, so that programs in several languages agree on a shape; `datatype` says another |
| A 5xx without an error in the words of the server | unknown whether it was done, as for a gateway |
| A computed value in an answer to a write | `null` |
| A set changed by adding | read as `Changed(added, removed)` |
| The answer to a write | must have the ids that were asked for |
| `execAsync` | the hook for headers and the contexts run on the thread of the caller; `RemoteDataset` holds no thread |
| A row in JSON | `Row.of(person).toMap()`, or a record |
| A node of another shape as a value or in `eq` | refused when it is known: a row, or data made for a shape |
| A header value outside ASCII | refused, as it would arrive changed |
| Turtle files given to the sync of shape graphs (`turtleFor` in the core) | left out: the text is always made from the shapes |
| `xsd:date` | `LocalDate`, that day in every zone. A date-time with a zone given to `set` is the day it is there |
| Transactions | `transaction(tx -> …)`, or `begin()` in `try (…)`; `query.exec(tx)`. One inside another is a transaction of its own, and the log warns |
| A rollback where a write stayed | state `FAILED`, as nothing is rolled back there |
| A commit without an answer of the server itself, or such a write in a dataset without transactions | state `UNKNOWN`, or `FAILED` when another write stayed. A later `rollback()` does nothing |
| A query that got lost inside a transaction of a dataset | rolled back, so its outcome is known. When the exception of a dataset of your own says otherwise, it becomes the cause of a `TransactionEndedException` |
| Code of a transaction that throws an exception of its own after an unknown outcome | that is the cause of a `TransactionEndedException` which says so. An `Error` is passed on as it is |
| A 501 | always a refusal |
| A write or commit with an unknown outcome | `mayHaveBeenDone()` of `WriteFailure`, an interface that the exceptions of a data server, of a commit and of an ended transaction share, and that a dataset of your own can use. False for reads, and for a write in a transaction of the server, which needs a commit to stay |
| `forIds` with no ids | reads nobody and sends nothing. Without any argument it does not compile |
| Functions of an extension | declared with their IRIs, called by name with `call` and `aggregate`; an undeclared name is refused. The author of the extension says the type of the result |
| Several values as the first argument of such a function | do not compile with `TypedExpression`, as the function has one answer |
| An extension that is registered again | takes the place of the one before |
| How extensions are found | with `ServiceLoader`, as shapes and ontologies, or when their class is used |
| A value that the type of an extension cannot parse | is read as a plain `TypedLiteral`; asking for it as that type is an `AnswerException` |
| A computed value in a create that calls an extension | refused, as the contract says. The core writes it |
| Features of a dataset | `QueryFeature` is a record with constants, so that a dataset can list extensions |
| The order of `requires` in a select with both | the extension before `sharedNodes`, as the core writes it |
| An empty body | an error, also for a write; only `null` is no match |
| Grouping, `min` and `max` through `RemoteDataset` | always sent; the server refuses what its store cannot do |
| Limits | 256 MiB for an answer, 250 levels, 1000 digits; each says that it is one |
| Two datasets that are `equal` | are still two |
| JSON of a catalog | an unknown key or a missing parent is an error; nothing is half read. The core takes the shape without what it inherits |
| A shape of a catalog | goes to the dataset of the shape with its IRI, as in the core |
| `forAll()` and `deleteAll()` | can be narrowed with `where(…)`; a target and a condition together do not compile |
| Flags of a pattern | `d` and `g` are taken and make no difference, `v` and `y` are refused |
| A prefixed name in a property path | kept in the definition, written out in Turtle, hash and stored shape; an unknown prefix is refused there |
| A forgotten `exec()` | `@CheckReturnValue`, which Error Prone, SpotBugs and IntelliJ IDEA know |
| Sets without an order (`HashSet`) | written in the order of their texts, so that the JSON is the same every time |
| Patterns | those of JavaScript, rewritten for Java |
| Reading Turtle | RDF4J Rio 5.3.3, which passes every case. Version 6 needs Java 25. It brings about 8 MB of libraries, so it is an artifact of its own. Jena was not tried after it. The N-Triples are written here, so that the same files give the same text |
| Ontologies without something that reads Turtle | an error before anything is sent, which names the artifact |
| Ontologies in the default graph | refused: no query of the contract replaces only the terms of an ontology there |
| `packages(…)` with a name nobody registered | nothing to do for ontologies, as the case says; refused for shapes |
| Half a character (a lone surrogate) or a triple about a triple in a Turtle file | the package is unreadable, as N-Triples cannot hold it |
| The class hierarchy in memory, which the core keeps after a sync | left out: nothing here reads it |
| A sync of shapes one by one through a data server | refused there with 400; the message says so |

### Refused, where the core loses something silently

- A name of `sharedAs` where the core drops it: on a path of a node around in a sub-select.
- A condition on the members of a set of a context, `user.friends().some(…)`, and a property more than one step from the
  context.
- Two fields of a result with one name.
- `null` as a value to compare with, or inside a collection.
- A context without a value among the nodes to remove or to read.
- `orderBy` with nothing to sort by.
- A step after `inTransaction`: put it before. The core takes it and writes the same.
- A path, expression, context or shape joined into a text, `"Dr. " + p.name`: Java calls `toString()`, which marks what
  it gives. Values, names, ids, graphs and transaction ids with that mark are refused.
- A date outside what JavaScript has (after +275760-09-13), and nesting so deep that the core runs out of stack.

### Beyond core

The core cannot build these, but its `fromJSON` reads them and writes the same bytes again (checked for each):

- A literal compared with a property that holds nodes and literals: `a.sources().some(s -> s.asValue().eq("x"))`. The
  core refuses it in `equals`, but writes it in `oneOf`.
- An IRI with `?` or parentheses between `<` and `>` in a property path, `<https://example.org/q?r=1>`. The core refuses
  the characters there; in the stored shape it is an IRI like any other.
- A condition before a quantifier, `p.name.eq("Moa").and(p.friends().some(…))`, written in the order of the core.
- In `having`: `oneOf`, and arithmetic on the aggregate, `n.asNumber().plus(1)`.
- String functions in the filter of a literal: `p.name.where(n -> n.ucase().eq("X"))`.
- A label on `countDistinct()` of a node.
- Two casts in one path, `p.contacts().as(Child_.SHAPE).guardians().as(Child_.SHAPE)`.
- A property of a context in `concat`.
- `fields` inside `fields`, which is one flat list, and a label that is a number in a path given as text, `"next.10"`.

### What a program written for the version before must change

- `.forIds(ids)` with an empty collection read everybody and reads nobody now; use `forAll()` for everybody.
- Sub-selects with a name are read under it, and no longer under the relation.
- Overrides that promise less than a shape above, in `minCount` or `maxCount`, are compile errors.
- A literal with a datatype outside XSD and RDF is read as a `TypedLiteral`, and no longer as a `String`.
- `QueryFeature` is a record and no longer an enum, and arguments that were a `NumberOperand` are an `Operand`.
- The server must be upgraded before its clients.

### Problems of the core

The cases record these, or they turned up on the way:

- The contract says that `requires` names extensions last. In a select that is not grouped the core writes them before
  `sharedNodes`: `["min","span","sharedNodes"]`. No case shows both. Java writes what the core writes.
- `p.friends.select(f => [p.hobby.as('h')])` loses the name without a word. Java refuses it.
- `Booking.create(b => ({during: b.during.widen(1)}))` is written, without `requires`. Java refuses it.
- A preload is lost when the same relation is also selected with fields. Java refuses it.
- `[p, p.name]` writes the node itself as `""`, which `fromJSON` refuses too.
- Half a surrogate pair in a description goes into the Turtle as it is. Java does the same, so that the text and the hash
  stay equal; in JSON both escape it.
- The name given to a relation is lost when another path goes through the same relation, and for sub-selects and filtered
  relations always. Java reads those under the label.
- Two sub-selects of one relation with names of their own make SPARQL that a store refuses ("Duplicated variable name").
- When the update in the trial of the ontology sync is refused, the core leaves the two graphs of the trial behind. Java
  removes them.
