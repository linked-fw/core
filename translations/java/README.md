# Linked for Java

Declare the shapes of your data as interfaces, and write queries that the compiler checks. A query goes to the data
server that keeps its shape, and the answer comes back as your own types. What is sent is DSL-JSON 1.11, byte for byte
what the TypeScript library `@_linked/core` writes.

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

[Bike](examples/src/main/java/com/acme/bikes/Bike.java) allows a `kind` from a list and a `brand` that is an IRI, and
[Repair](examples/src/main/java/com/acme/bikes/Repair.java) between 5 and 480 `minutes`.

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

This is the app in [`examples`](examples). It runs without a data server, as two small servers in it stand in for them:

```bash
./mvnw -q package -DskipTests && java -jar examples/target/linked-examples-0.1.0-SNAPSHOT.jar
```

```text
Jinx in 1012 CD
  Big Blue
  Night Train
Jinx: 1 more at the same postcode
Semmy: 1 more at the same postcode
2026-03-04: 3 done, the longest in 95 minutes
2026-03-02: 1 done, the longest in 40 minutes
Registered https://acme.example/data/customer-1
'name' must have at least 2 character(s); got 1.
'postcode' must match ^\d{4} [A-Z]{2}$; got "1011".
```

Java 17 or later, no dependencies at run time.

## Install

Not published yet: run `./mvnw install -DskipTests` here first. A whole program is then four files. **`pom.xml`** has the
library, and its annotation processor for the compiler (in Gradle: `implementation` and `annotationProcessor`):

```xml
<project xmlns="http://maven.apache.org/POM/4.0.0">
  <modelVersion>4.0.0</modelVersion>
  <groupId>com.acme</groupId>
  <artifactId>notes</artifactId>
  <version>1.0</version>
  <properties>
    <maven.compiler.release>17</maven.compiler.release>
    <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
  </properties>
  <dependencies>
    <dependency>
      <groupId>cm.linked</groupId>
      <artifactId>linked-core</artifactId>
      <version>0.1.0-SNAPSHOT</version>
    </dependency>
  </dependencies>
  <build>
    <plugins>
      <plugin>
        <artifactId>maven-compiler-plugin</artifactId>
        <version>3.13.0</version>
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
    </plugins>
  </build>
</project>
```

**`src/main/java/com/acme/notes/package-info.java`** names your package, once. The name decides the IRIs of its shapes, so
use the one that other programs on the same data use.

```java
@LinkedPackage(name = "@acme/notes")
package com.acme.notes;

import cm.linked.shape.LinkedPackage;
```

**`Note.java`** beside it is a shape:

```java
package com.acme.notes;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;

@LinkedShape(targetClass = "https://acme.example/notes/Note")
public interface Note extends Shape {

    @LiteralProperty(path = "https://acme.example/notes/text", required = true)
    String text();

    @LiteralProperty(path = "https://acme.example/notes/stars")
    Integer stars();
}
```

**`Main.java`** uses `Note_`, which the compiler makes from it:

```java
package com.acme.notes;

import static cm.linked.query.Linked.fields;

import cm.linked.storage.LinkedStorage;
import cm.linked.storage.RemoteDataset;
import java.util.List;

public class Main {

    public static void main(String[] args) {
        LinkedStorage.setDefaultDataset(new RemoteDataset(System.getenv("DATA_URL"), System.getenv("DATA_TOKEN")));

        Note_.create(n -> n.text("Call the bank").stars(3)).exec();
        List<Note> notes = Note_.select(n -> fields(n.text, n.stars))
                .where(n -> n.stars.gt(2))
                .exec();
        notes.forEach(note -> System.out.println(note.text() + ": " + note.stars()));
    }
}
```

`mvn compile` builds it. The server that `DATA_URL` names must know the shapes:
[Shapes and ontologies as data](#shapes-and-ontologies-as-data). All other code on this page needs these imports, which an editor finds: `cm.linked.*`, `cm.linked.query.*`,
`cm.linked.shape.*`, `cm.linked.storage.*`, `cm.linked.ontology.*`, and as `import static` `cm.linked.query.Linked.*`,
`cm.linked.query.Expr.*` and `cm.linked.query.Order.*`. A build with `-Xlint:all -Werror` also needs `-Xlint:-processing`:
the compiler warns there about every annotation that no processor claims.

## Ontologies

An ontology is a final class with a `String` constant for each term, as `Shop` above. Its name in the data is the text;
the constant is named after the term, with `_` behind a word that Java reserves (`Shacl.class_`). `ns("…")` gives a node
to use in a query:

```java
Person_.select(p -> p.name).where(p -> p.rdfType().eq(ref(Schema.Person)));
Person_.select(p -> p.name).where(p -> p.rdfType().eq(Schema.ns("Person")));
```

`@LinkedOntology` registers the class, so that `Ontologies.registered()` lists it, with its terms and its Turtle files.
`Rdf`, `Rdfs`, `Xsd`, `Shacl`, `Owl`, `Prov`, `Sd` and `LinkedCore` come with the library. `OntologyGraphSync` writes the files to
your datasets: see [Shapes and ontologies as data](#shapes-and-ontologies-as-data).

**Prefixes** are one map for each application, and it starts empty. A `suggestedPrefix` is only a suggestion: nothing
uses it until you load it.

```java
Prefix.load(Map.of("schema", Schema.NAMESPACE, "acme", "https://acme.example/"));
Person_.select(p -> p.name).forId("acme:moa");
```

An id given as a text, `forId("acme:moa")`, may use a prefix. Ids inside data may not: `ref(…)` takes a full IRI, and
`iri(…)` also a prefixed name. A prefixed name in the `path` of a property is written out when the shape is stored or
printed, so load the prefixes before that: one that is not known is refused.

## Shapes

Name the package once, in `package-info.java`, as under [Install](#install). The examples below are in `@acme/crm`.

A shape is an interface, and a property is a method. The Java type gives the datatype and how many values there can be;
`Set` and `List` say many, and a `List` keeps its order. As in `@_linked/core` there are two annotations,
`@LiteralProperty` and `@ObjectProperty`, each with the options that make sense for it, so your editor suggests no
`maxLength` for a relation. The examples below use this shape:

```java
@LinkedShape(targetClass = Schema.Person)
public interface Person extends Shape {

    @LiteralProperty(path = Schema.name, required = true, maxLength = 80)
    String name();

    @LiteralProperty(path = Schema.hobby)
    String hobby();

    @LiteralProperty(path = Schema.nickName)
    Set<String> nickNames();

    @LiteralProperty(path = Schema.age, minInclusive = 0)
    Integer age();

    @LiteralProperty(path = Schema.status, in = {"active", "inactive", "archived"})
    String status();

    @LiteralProperty(path = Schema.isRealPerson)
    Boolean isRealPerson();

    @LiteralProperty(path = Schema.birthDate)
    LocalDate birthDate();

    @LiteralProperty(path = Schema.lastSeen)
    Instant lastSeen();

    @ObjectProperty(path = Schema.bestFriend)
    Person bestFriend();

    @ObjectProperty(path = Schema.knows)
    Set<Person> knows();

    @ObjectProperty(path = Schema.pet)
    Set<Pet> pets();

    @LiteralProperty(path = Schema.favourite)
    List<String> favourites();
}
```

| Java type | Datatype |
| --- | --- |
| `String` | none, or the one that `datatype` gives |
| `int`, `long`, `short`, `byte`, their classes, `BigInteger` | `xsd:integer` |
| `double`, `float`, their classes | `xsd:double` |
| `BigDecimal` | `xsd:decimal` |
| `boolean`, `Boolean` | `xsd:boolean` |
| `Instant`, `OffsetDateTime`, `ZonedDateTime` | `xsd:dateTime` |
| `LocalDate` | `xsd:date` |

These are the ones that shapes in other languages have too, so that programs in several can keep one shape between them. Another
one is said with `datatype`: `@LiteralProperty(path = Schema.views, datatype = Xsd.long_)`.

A shape can extend another one, and narrow what it inherits:

```java
@LinkedShape(targetClass = Schema.Employee)
public interface Employee extends Person {

    @LiteralProperty(path = Schema.department)
    String department();

    // Repeat pattern, lengths, ranges and in when you override: those are not inherited.
    @ObjectProperty(path = Schema.bestFriend)
    @Override
    Employee bestFriend();
}
```

A narrower shape cannot promise less than any shape above it: a `minCount` below theirs, or a `maxCount` above, is a
compile error, and so are two that together leave no number of values.

The interfaces only declare; you do not implement them. For each, the processor generates a model, `Person_`, and
lists the shape in `META-INF/services`, where the library finds it. A declaration that makes no sense is a compile error
at the line that causes it. `contains = true` marks a part that is deleted with its owner. The documentation of the two
annotations lists what each Java type means and all other options.

A shape that is not found is an error at its first query, in two setups:

- **A `module-info.java`** needs `requires cm.linked.core;` and, for each shape, `provides
  cm.linked.shape.ShapeProvider with com.acme.crm.Person_.Provider;`. A package with records for rows needs `opens
  com.acme.crm to cm.linked.core;` too.
- **Jars merged into one** must merge the services files too: the `ServicesResourceTransformer` of the Shade plugin.

## Where the data is

`LinkedStorage` sends each query to the dataset of its shape: the one set for the nearest shape it extends, itself
included, and else the default one.

```java
LinkedStorage.setDefaultDataset(new RemoteDataset("https://data.acme.example", System.getenv("DATA_TOKEN")));
LinkedStorage.setDatasetForShapes(new RemoteDataset("https://hr.acme.example"), Employee_.SHAPE);

List<Person> people = Person_.select(p -> p.name).exec();                             // waits for the answer
CompletableFuture<List<Person>> later = Person_.select(p -> p.name).execAsync();      // does not
List<Person> here = Person_.select(p -> p.name).exec(dataset);                        // this dataset, whatever is set
```

**Nothing is sent before `exec`.** A query is a value; printing it shows its JSON. Generated models and queries carry
`@CheckReturnValue`, so Error Prone, SpotBugs and IntelliJ IDEA warn about one that is made and dropped.

**A relation can lead into another dataset.** Each dataset knows its own nodes only, so there the other node has an id and
nothing else: a property of it reads as `null`, also a required one. Read the ids, and ask the other dataset for the rest:

```java
List<Employee> staff = Employee_.select(e -> fields(e.name, e.knows())).exec();             // asks hr.acme.example
List<Person> known = staff.stream().flatMap(one -> one.knows().stream()).toList();
List<Person> people = Person_.select(p -> p.name).forIds(known).exec();                     // asks data.acme.example
```

**From a file.** What changes per deployment can be in `linked.backend.datasets.json`, the file that the TypeScript
library reads too:

```json
{
  "_": "Where the data is. Which shapes are kept where is said in BikeShop.",
  "datasets": {
    "main": {
      "store": "@_linked/server/shapes/quadstores/RemoteDataset",
      "config": {"url": "${MAIN_URL}", "token": "${MAIN_TOKEN:-}"}
    },
    "workshop": {
      "store": "@_linked/server/shapes/quadstores/RemoteDataset",
      "config": {"url": "${WORKSHOP_URL}", "token": "${WORKSHOP_TOKEN:-}"}
    }
  }
}
```

```java
DatasetsConfig config = DatasetsConfig.parse(Files.readString(Path.of("linked.backend.datasets.json")), System.getenv());
Map<String, Dataset> datasets = config.loadStores();
LinkedStorage.setDefaultDataset(datasets.get("main"));
```

`${NAME}` is a variable, `${NAME:-text}` has a default, and a key that starts with `_` is a comment. The `store` above
means `RemoteDataset`; give other ones to `loadStores(Map.of("acme/Archive", entry -> …))`. No class is ever loaded by a
name in the file.

**Headers for each request**, such as a token of the user who asks:

```java
RemoteDataset forUsers = RemoteDataset.builder("https://data.acme.example")
        .token(System.getenv("DATA_TOKEN"))
        .timeout(Duration.ofSeconds(10))
        .headers(address -> Map.of("X-User", "moa"))
        .build();
```

`headers` runs for every request on the thread that called `exec` or `execAsync`, so it can read a `ThreadLocal` with the
user of the request. A `RemoteDataset` sends a request once and follows no redirect. Neither the token nor what `headers`
gave is in a message or a log. Make one for a server and keep it; `close()` ends it.

**`execAsync` holds no thread** while a `RemoteDataset` waits. Another dataset gets one of at most 64 threads, which know no
`ThreadLocal` of yours. On virtual threads, call `exec()`.

**Another store** implements `Dataset`: `readQuery`, `createQuery`, `updateQuery` and `deleteQuery` get the query, whose
`toJson()` is what to run, and answer with what `Dataset.parse(json)` gives. One that only wraps another should pass on
`withoutWaiting()` as well, or its `execAsync` takes a thread. An exception for a write whose outcome is
unknown can implement `WriteFailure`.

### When it goes wrong

| Exception | Means |
| --- | --- |
| `RemoteDatasetUnreachableException` | No answer, or half of one. |
| `RemoteDatasetUnauthorizedException` | The server does not know you (401) or does not allow it (403). |
| `RemoteDatasetException` | The server refuses the query. `status()`, `code()` and `detail()` say why. |
| `CommitException` | A transaction was committed in some datasets and not in all, or nobody knows whether it was committed. |
| `AnswerException` | The answer does not fit the query. `field()` names what is wrong. An answer that is missing is never read as an empty one, and one to a write must be about the nodes that you asked for. After a write it does not mean that nothing was written. |

**A write that failed may have been carried out**, when its request was sent and no answer of the server itself came back:
nothing, half of it, or an error page of something in between. Read it back before you repeat it. Code can tell, for a
write, a commit and a whole `transaction(…)`:

```java
try {
    LinkedStorage.transaction(tx -> Person_.create(p -> p.name("Moa")).exec(tx));
} catch (RuntimeException e) {
    if (e instanceof WriteFailure failure && failure.mayHaveBeenDone()) {
        // Look whether Moa is there.
    }
}
```

**What a data server does differently** from a store you own:

- A create with an id of your choice, `p.withId(…)`, is answered with 403, as an application may not choose ids there.
- `update(…).forId(id)` of a node that does not exist answers with a row all the same.
- `deleteWhere` and `deleteAll` do not know how many nodes they deleted: the `count()` of their result is 0, whatever they did.
- A query with `sharedAs` or an extension is refused before it is sent, unless the server lists it in `supports`.
- Grouped queries and `min` and `max` depend on the store behind the server, which answers 501 when it has none of it.
- `ShapeSync` cannot store shapes one by one through it (400). `ShapeGraphSync` can: see [Shapes and ontologies as data](#shapes-and-ontologies-as-data).

### Transactions

```java
LinkedStorage.transaction(tx -> {
    Person_.delete("https://acme.example/moa").exec(tx);
    Person_.create(p -> p.name("Moa")).exec(tx);
});
```

It commits when the code returns and rolls back when it throws. `LinkedStorage.begin()` gives one to `commit()` yourself;
it can be used in `try (…)`, and rolls back when it was not committed. The queries go to the datasets of their shapes, each
with a transaction of its own.

- **Do not forget `tx`.** `exec()` inside the block is not part of the transaction. The log warns about it when it is on the
  same thread.
- **A write that fails or is refused ends the transaction**, also when your code catches the exception: `commit()` then throws,
  and nothing is kept. That is why wrong data, or a wrong condition of an update or delete, is an error in `exec`, and not
  where you describe it.
- **A mistake in a read does not**, such as `null` in the condition of a select: it is refused while the query is built,
  before the transaction has it. When your code catches that exception, the transaction goes on and can commit.
- **In a dataset without transactions the queries run at once** and stay, also when a later one fails. A warning says so
  the first time, and after a rollback `state()` is `FAILED`, not `ROLLED_BACK`, when a write stayed. Whether a server has
  them is what its `ping` says.
- **A transaction inside another is one of its own**: it stays when the outer one rolls back. The log warns about it. Pass
  `tx` along instead.
- When a commit gets no answer of the server itself, `state()` is `UNKNOWN` and the `CommitException` says
  `mayHaveBeenDone()`: all of it was written, or nothing. A `rollback()` after it changes nothing and does not throw. The
  state is the same when a write got no answer in a dataset without transactions, and `FAILED` when another one stayed.
- **`transaction(…)` always tells of an unknown outcome**: when your code catches the exception and throws one of its own,
  yours is the cause of a `TransactionEndedException` with `mayHaveBeenDone()`.
- **A thread that is interrupted** rolls back: its query, or its commit, fails and the rollback is still sent. A query that
  you run on another thread is part of the transaction only when you wait for it inside the block.

## Results

`exec()` gives a `List` for a select, an `Optional` for `forId` and `one()`, a `long` for `count()`, a `boolean` for
`exists()`, what was written for a create or an update of one node, and a `DeleteResult` for a delete.

```java
for (Person person : Person_.select(p -> fields(p.name, p.birthDate, p.knows().name)).exec()) {
    LocalDate born = person.birthDate();          // null when there is none
    for (Person friend : person.knows()) {
        System.out.println(person.name() + " (" + born + ") knows " + friend.name());
    }
}
```

A row implements your interface. **A property that was not selected throws** and says so; it is never `null`. A row can be
used as a node in the next query: `where(p -> p.bestFriend().eq(person))`.

For fields with names of your own, or fewer than a shape has, give a record. Its components are the names of the fields,
and it is checked before anything is sent. Without one, a grouped select gives rows to read by name.

```java
record Card(String id, String name, int friends) {}
List<Card> cards = Person_.select(p -> fields(p.name, p.knows().size().as("friends"))).as(Card.class).exec();
```

**For JSON**, such as the answer of a web controller, use a record, or `Row.of(person).toMap()`, which has what was selected.
A row itself is a proxy, which Jackson and Gson cannot write.

A record component can be `Optional<String>` where a value can be missing. Dates are `LocalDate`, `Instant`,
`OffsetDateTime` or `ZonedDateTime`, as the shape says. **A `LocalDate` is that day in every time zone.** A number that
does not fit its type is an error, and a decimal stays exact. The types of a record are checked before the query is sent too: an
`int` for a value that can be missing is refused.

## Query examples

In the order of the [README of `@_linked/core`](https://github.com/linked-fw/core#query-examples). In a model, literals are fields
and relations are methods, so that a shape can refer to itself: `p.name`, `p.bestFriend().name`,
`p.knows().knows().name`. The examples import `cm.linked.query.Linked.*`, `cm.linked.query.Expr.*` and
`cm.linked.query.Order.*` statically, and need `.exec()` to run.

#### Basic selection

```java
Person_.select(p -> p.name);
Person_.select(p -> p.knows());
Person_.select(p -> fields(p.birthDate, p.name));
Person_.select(p -> p.isRealPerson);
```

#### Target a specific subject

```java
Optional<Person> moa = Person_.select(p -> p.name).forId("https://acme.example/moa").exec();
Person_.select(p -> p.name).forIds(ref("https://acme.example/moa"), ref("https://acme.example/jinx"));
Person_.exists("https://acme.example/moa");
```

**`forIds` with an empty collection reads nobody**, and nothing is sent. `forAll()` reads every node, which a select does
by itself too. An update takes no list: it has `forId`, `where` and `forAll()`.

#### Multiple paths and nested paths

```java
Person_.select(p -> fields(p.name, p.knows(), p.bestFriend().name));
Person_.select(p -> p.knows().bestFriend().name);
```

#### Sub-queries

```java
Person_.select(p -> p.knows().select(f -> f.name));
Person_.selectAll();
Person_.select(p -> p.knows().selectAll());
Person_.select(p -> p.knows().where(f -> f.hobby.eq("Chess")).select(f -> f.name).orderBy(f -> f.name, DESC).limit(5));
```

#### Where

```java
Person_.select().where(p -> p.name.eq("Semmy"));
Person_.select().where(p -> p.bestFriend().eq(ref("https://acme.example/moa")));
Person_.select().where(p -> p.hobby.oneOf("Chess", "Go"));
Person_.select().where(p -> p.isRealPerson);                                       // a boolean is a condition
```

`equals` is `eq` here, as every Java object has an `equals` that compares the objects themselves.

#### And / Or

```java
Person_.select(p -> p.knows().where(f -> f.name.eq("Moa").and(f.hobby.eq("Jogging"))));
Person_.select(p -> p.knows().where(f -> f.name.eq("Jinx").or(f.hobby.eq("Jogging"))));
Person_.select().where(p -> not(p.hobby.eq("Chess")));
```

#### Set filtering

```java
Person_.select().where(p -> p.knows().name.eq("Moa"));                            // some friend, without saying it
Person_.select().where(p -> p.knows().some(f -> f.name.eq("Moa")));
Person_.select().where(p -> p.knows().every(f -> f.name.eq("Moa").or(f.name.eq("Jinx"))));
Person_.select().where(p -> p.knows().none(f -> f.hobby.eq("Chess")));
Person_.select().where(p -> p.knows().none());                                     // knows nobody at all
```

A `where` right before them counts too: the members it keeps are those that are looked at.

```java
Person_.select().where(p -> p.knows().where(f -> f.hobby.eq("Chess")).every(f -> f.name.eq("Moa")));
Person_.select().where(p -> p.knows().size().gt(p.nickNames.size()));
```

**A callback can use the nodes around it.** Use the parameter of the callback outside, at any depth:

```java
Person_.select().where(p -> p.knows().some(f -> f.hobby.eq(p.hobby)));             // knows somebody with the same hobby
Person_.select().where(p -> p.knows().every(f -> f.knows().some(g -> g.eq(p))));   // whoever they know knows them
Person_.select(p -> p.knows().select(f -> fields(f.name, p.hobby.as("mine"))));
```

**A comparison of a path with several values holds when one of them fits, and its negation when none does.** That some
value is another is a question for `some`.

```java
Person_.select().where(p -> p.knows().name.eq("Moa").not());                     // knows nobody called Moa, or nobody at all
Person_.select().where(p -> p.knows().some(f -> f.name.neq("Moa")));             // knows somebody with another name
```

#### Nodes that no relation reaches

`Person_.match(…)` inside another query stands for all people that fit the row, as a relation would. It has what several
nodes have: `select`, `size`, `some`, `every`, `none` and their properties.

```java
Person_.select(p -> fields(p.name, Person_.match(o -> o.hobby.eq(p.hobby)).select(o -> o.name).as("sameHobby")));
Person_.select(p -> fields(p.name, Employee_.match(e -> e.bestFriend().eq(p)).size().as("fans")));
Person_.select().where(p -> Person_.match(o -> o.birthDate.eq(p.birthDate).and(o.name.neq(p.name))).some());
```

By itself it is no query: `Person_.match(…).exec()` does not compile. Use `select` and `where` for that.

#### Paths that end at the same node

Paths that share a name must end at the same node or value. `sharedAs` gives the name, and `sharedWith` takes the one of
another path. It is `as` and `matches` in the TypeScript library, which are a cast and a regular expression here.

```java
Person_.select(p -> fields(p.name, p.knows().hobby.sharedAs("hobby"), p.hobby.sharedAs("hobby")));
Person_.select(p -> {
    var hobby = p.bestFriend().hobby.sharedAs("hobby");
    return fields(p.name, hobby, p.hobby.sharedWith(hobby));
});
```

The name stands on the last step of a path: `p.knows().sharedAs("mate").name` is refused. In a condition, compare the two
paths instead. The dataset must know `QueryFeature.SHARED_NODES`, or nothing is sent.

#### Missing values in a condition

A comparison with a value that the node does not have is false, and its negation is true. So `not` keeps the nodes
without the value, `every` fails for a member without it, and an `or` holds when one of its sides does.

```java
// Everybody but the chess players called Moa, also a person without a hobby.
Person_.select(p -> p.name).where(p -> p.name.eq("Moa").and(p.hobby.eq("Chess")).not());
```

`p.hobby.neq("Chess")` is a comparison too: it is false for a person without a hobby. A computed value in a select,
`p.hobby.strlen()`, stays `null` there.

A `null` that you compare with, or search for, is an error when the query is made, so it can never match every node. An
empty text does occur in every text.

#### Outer where

```java
Person_.select(p -> p.knows()).where(p -> p.name.eq("Semmy")).where(p -> p.age.gt(18));   // both must hold
```

#### Counting

```java
long total = Person_.count().exec();                                       // how many people
Person_.select().where(p -> p.name.eq("Semmy")).count();
boolean known = Person_.exists("https://acme.example/moa").exec();         // is it a person?
boolean any = Ask.forNode(ref("https://acme.example/moa")).exec();         // is there anything about it?
Person_.select().where(p -> p.age.oneOf(p.knows().size(), val(7)));        // a list can hold a count or a path
Person_.select(p -> fields(p.name, p.knows().size().as("friends")));       // how many each of them knows
```

#### Grouping and aggregates

```java
Person_.select(p -> fields(p.hobby.as("hobby"), count().as("people")))
        .where(p -> p.name.isDefined())
        .groupBy("hobby")
        .having("people", n -> n.gt(1))
        .orderBy("people", DESC);
Person_.select(p -> fields(p.bestFriend().as("friend"), p.birthDate.max().as("youngest"), p.hobby.countDistinct().as("hobbies")))
        .groupBy("friend");
```

What is no key needs an aggregate: `count()`, `min()`, `max()`, `size()` or `countDistinct()`. There is no sum or average:
the query language of Linked has none.

#### Node types

`$type()` is `rdfType()` here.

```java
Person_.select(p -> fields(p.name, p.rdfType()));
Person_.select(p -> fields(p.rdfType().as("kind"), count().as("people"))).groupBy("kind");
Person_.select().where(p -> p.rdfType().eq(ref(Schema.Employee))).exists();
```

#### Triples reads (no shape)

```java
List<Triple> said = Triples.forNode(ref("https://acme.example/moa")).limit(100).exec();
Triples.toNode(ref("https://acme.example/moa")).from(Graphs.allOntologies);
Triples.ofPredicate(ref(Schema.knows)).from("https://acme.example/graph/people");
TripleTerms.predicates(ref(Schema.name), ref(Schema.hobby)).from("https://acme.example/graph/people");
```

#### Custom result formats

```java
record Friendly(boolean isMoa, int friends) {}
Person_.select(p -> fields(p.name.eq("Moa").as("isMoa"), p.knows().size().as("friends"))).as(Friendly.class);
```

#### Computed expressions

```java
Person_.select(p -> fields(p.name, p.name.strlen().as("length")));
Person_.select(p -> fields(p.age.times(12).as("months"), p.age.plus(10).times(2).as("double")));   // (age + 10) * 2
Person_.select(p -> fields(p.name.ucase().as("shout"), p.name.concat(" says hello").as("greeting")));
Person_.select(p -> p.birthDate.year().as("born"));
```

| Type | Methods |
| --- | --- |
| Number | `plus`, `minus`, `times`, `divide`, `abs`, `round`, `ceil`, `floor`, `power` |
| Text | `concat`, `contains`, `startsWith`, `endsWith`, `substr`, `before`, `after`, `replace`, `ucase`, `lcase`, `strlen`, `encodeForUri`, `matches` |
| Date | `year`, `month`, `day`, `hours`, `minutes`, `seconds`, `timezone`, `tz` |
| Condition | `and`, `or`, `not` |
| Every value | `eq`, `neq`, `oneOf`, `notOneOf`, `isDefined`, `isNotDefined`, `defaultTo` |
| Number, text and date | `gt`, `gte`, `lt`, `lte`, `min`, `max`, `countDistinct` |
| Kind of value | `str`, `iri`, `isIri`, `isLiteral`, `isBlank`, `isNumeric`, `lang`, `datatype` |
| Hash | `md5`, `sha256`, `sha512` |
| One node | `eq`, `oneOf`, `notOneOf`, `isDefined`, `isNotDefined`, `str`, `isIri`, `isBlank`, `rdfType`, `as`, `select`, `selectAll`, `preloadFor` |
| Several nodes | `some`, `every`, `none`, `eq`, `size`, `where`, `rdfType`, `as`, `select`, `selectAll`, `preloadFor` |

#### Functions and values of your own

A **`TypedLiteral`** is a literal of any datatype: a text and the IRI of the datatype. A property can have it as its type,
with the `datatype` in its annotation, and so can a value: `val(TypedLiteral.of("POINT(4.9 52.4)", Geo.WKT))`. A type of
your own is one when it implements the interface:

```java
/** Longitude and latitude. */
public record Point(double longitude, double latitude) implements TypedLiteral {

    /** Reads {@code POINT(4.9 52.4)}. */
    static Point parse(String text) {
        String[] numbers = text.replaceAll("[^-0-9. ]", "").strip().split(" ");
        return new Point(Double.parseDouble(numbers[0]), Double.parseDouble(numbers[1]));
    }

    @Override
    public String text() {
        return "POINT(" + longitude + " " + latitude + ")";
    }

    @Override
    public String datatype() {
        return Geo.WKT;
    }
}
```

**`neq` finds nobody for a datatype that the store does not know**: `p.code.neq(TypedLiteral.of("A-1", iri))` compares two
literals of an unknown datatype, and in SPARQL `!=` between those is an error, which counts as false.

**A `QueryExtension`** adds the functions that your store has. Offer them as static methods, which the compiler checks:
`TypedExpression<Point>` is a property or a result of that type, `Operand` either that or several.

```java
/** Distances and areas. */
public final class Geo implements QueryExtensionProvider {

    static final String WKT = "http://www.opengis.net/ont/geosparql#wktLiteral";

    private static final String NS = "http://www.opengis.net/def/function/geosparql/";
    private static final QueryExtension GEO = QueryExtension.named("geo")
            .function("distance", NS + "distance", "http://www.opengis.net/def/uom/OGC/1.0/metre")
            .aggregate("hull", NS + "aggConvexHull")
            .value(Point.class, WKT, Point::parse)
            .register();

    /** In metres. */
    public static NumberExpression distance(TypedExpression<Point> from, Point to) {
        return GEO.call("distance", from, to).asNumber();
    }

    public static AnyExpression hull(Operand<TypedExpression<Point>> points) {
        return GEO.aggregate("hull", points);
    }

    @Override
    public QueryExtension extension() {
        return GEO;
    }
}
```

```java
@LinkedShape(targetClass = Schema.Place)
public interface Place extends Shape {

    @LiteralProperty(path = Schema.name)
    String name();

    @LiteralProperty(path = Schema.location, datatype = Geo.WKT)
    Point location();
}
```

```java
Point dam = new Point(4.8932, 52.3731);
Place_.select(p -> fields(p.name, distance(p.location, dam).round().as("metres")))
        .where(p -> distance(p.location, dam).lt(1000))
        .orderBy(p -> distance(p.location, dam));
List<Place> places = Place_.select(p -> p.location).exec();                        // place.location() is a Point
```

An answer has a `Point` once the library knows the extension. Name the provider in
`META-INF/services/cm.linked.query.QueryExtensionProvider`, or in `provides` of a module; else it is known as soon as
`Geo` is used. A text that `parse` refuses is read as a plain `TypedLiteral`, so that one wrong value does not fail the
answer. The dataset must have the name in `supports()`, as `new QueryFeature("geo")`, or nothing is sent; what a function
is called in the store is in `functions()` of the extension.

#### Expressions in where

```java
Person_.select(p -> p.name).where(p -> p.name.strlen().gt(5));
Person_.select(p -> p.name).where(p -> p.age.plus(10).lt(100).and(p.bestFriend().name.strlen().gt(3)));
Person_.update(p -> p.status("archived")).where(p -> p.age.plus(10).gt(65));
```

#### `Expr`

```java
Person_.update(p -> p.lastSeen(now())).forId("https://acme.example/moa");
Person_.select(p -> ifThen(p.age.gt(18), "adult", "minor").as("label"));
Person_.select(p -> firstDefined(p.name, p.hobby, val("Unknown")).as("display"));
```

#### Cast to a sub shape

```java
Person_.select(p -> p.pets().as(Dog_.SHAPE).guardDogLevel);
```

#### Minus

```java
Person_.select(p -> p.name).minus(Employee_.SHAPE);                      // no employees
Person_.select(p -> p.name).minus(p -> p.hobby);                         // no hobby
Person_.select(p -> p.name).minus(p -> fields(p.hobby, p.nickNames));    // not both of these
Person_.select(p -> p.name).minus(p -> p.bestFriend().name);
Person_.select(p -> p.name).minus(p -> p.hobby.eq("Chess"));
Person_.select(p -> p.name).minus(p -> p.isBlank());
```

#### Sorting, limiting, one

```java
Person_.select(p -> p.name).orderBy(p -> p.name).limit(20).offset(40);
Person_.select(p -> p.name).orderBy(p -> fields(p.age, p.name), DESC);
Optional<Person> first = Person_.select(p -> p.name).one().exec();
```

#### Ordered lists

A `List` in a shape is written and read as a whole, in its order.

```java
Person_.create(p -> p.name("Moa").favourites("tea", "chess"));
Person_.select(p -> p.favourites);
```

#### Query context

A context stands for a node that is known when the query runs, such as the user who asks. Give it a node, or a lookup that is
asked each time, such as `() -> session.user()`.

```java
Context user = Context.named("user").withValue(ref("https://acme.example/moa"));
Person_.select(p -> p.name).where(p -> p.bestFriend().eq(user));
Person_.select(p -> p.name).where(p -> p.name.eq(user.as(Person_.SHAPE).name));
```

A `RemoteDataset` sends the node in place of the context, as a server does not know your user; the JSON of the query keeps the
name. The lookup is done on the thread that calls `exec` or `execAsync`. **Without a value nothing is sent.** The query is
not ready then: a select of a list gives `null`, not an empty list, one of a node gives an empty `Optional`, and a write fails with an
`UnresolvedContextException`, as does a `count` or `exists` with the context in its condition.

A property of a context can be compared with, be an argument, or be selected when it has one value. It needs no value to be
written, only the shape. Its values can be counted, `user.as(Person_.SHAPE).knows().size()`, in a condition. It is no sort key, and
it is one step away: `user.as(Person_.SHAPE).bestFriend().name` is refused. **A data server does
not read it**, so a `RemoteDataset` refuses such a query. Read the value first, and compare with that.

#### Preload

```java
var card = Person_.select(p -> fields(p.name, p.hobby));
Person_.select(p -> fields(p.hobby, p.bestFriend().preloadFor(card)));
```

#### Field sets

What to select, as a value. The names can come from elsewhere, such as the columns that a user chose.

```java
FieldSet shown = FieldSet.of(Person_.SHAPE, "name", "bestFriend.name");
Person_.select(shown.add("hobby").remove("name"));
Person_.select(FieldSet.merge(shown, FieldSet.of(Person_.SHAPE, "age")));
```

#### Create

```java
Person made = Person_.create(p -> p.name("Moa").bestFriend(f -> f.name("Jinx")).knows(ref("https://acme.example/semmy"))).exec();
```

#### Update

```java
Person_.update(p -> p.hobby("Chess").unsetStatus()).forId("https://acme.example/moa");
Person_.update((p, old) -> p.age(old.age.plus(1)).hobby(old.bestFriend().name.ucase())).forId("https://acme.example/moa");
Person_.update(p -> p.status("archived")).where(p -> p.status.eq("inactive"));
Person_.update(p -> p.isRealPerson(true)).forAll();
Person_.update(p -> p.knows(ref("https://acme.example/jinx"))).forId("https://acme.example/moa");      // only these
Person_.update(p -> p.addKnows(ref("https://acme.example/jinx")).removeKnows(ref("https://acme.example/semmy")))
        .forId("https://acme.example/moa");
Person_.upsert(p -> p.name("Moa")).forId("https://acme.example/moa");
```

`old` reads the present values. **A computation without a result keeps the old value**: `old.age.plus(1)` changes nothing
for a person without an age. **An `upsert` takes plain values only**: one with a computed value is sent, and the server refuses
it, as a node that is still to be made has nothing to compute with. `unsetHobby()` clears a property, and so does a variable that is `null`; a literal `null`
does not compile where a value and an expression would both fit. A required one is cleared only with `forceUnset("name")`.

What was added and removed comes back too, from `exec()`: `(Changed) Row.of(row).get("knows")` has the lists `added()` and
`removed()`.

#### Delete

```java
Person_.delete("https://acme.example/moa");
Person_.delete(ref("https://acme.example/moa"), ref("https://acme.example/jinx"));
Person_.deleteWhere(p -> p.status.eq("inactive"));
Person_.deleteAll();
Shape_.delete(ref("https://acme.example/moa"));                          // whatever its types are
```

### Common mistakes

| Instead of | Write | Why |
| --- | --- | --- |
| `p.knows.name`, `p.name()` | `p.knows().name`, `p.name` | A relation is a method, a literal or a list a field. |
| `p.name == "Moa"`, `p.name.equals("Moa")` | `p.name.eq("Moa")` | Java compares the path itself; the first two give a `boolean`, which is no condition. |
| `a && b`, `!a` | `a.and(b)`, `a.not()` or `not(a)` | The same. |
| `p.name.eq("Dr. " + p.hobby)` | `p.name.eq(concat("Dr. ", p.hobby))` | A query cannot read a value while it is built. |
| `p.knows().where(…).size().gt(2)` | `p.knows().some(…)`, or select the size | A filtered size can be selected, and has no form in a condition. |
| `Person_.select().where(p -> p.eq(ref))` | `Person_.select().forId(ref)` | `forId` gives one node, `forIds` several. |
| `forId("moa")` | `forId("https://acme.example/moa")` | An id is an IRI, or a prefixed name of a loaded prefix. |

**Patterns** mean what they mean in JavaScript, with one difference to know: a reference to a group that took no part
matches nothing here, and the empty text there. So data for `^(a)?b\1$` may not be `"b"`, which JavaScript accepts. As a shape can come from
data, a pattern has at most 5,000 characters, 100 groups in each other and a million repetitions, and a value that takes too long to
compare is refused.

Queries, field sets and descriptions of nodes never change: each method gives a new one, so they can be shared and built
upon. [FEATURES.md](FEATURES.md) has every feature.

## Shapes known at run time

`DynamicShape` offers the same queries by label, for a shape that is registered.

```java
DynamicShape.of("https://linked.cm/shape/crm/Person")
        .select(p -> fields(p.string("name"), p.nodes("knows").strings("name")));
```

**A catalog** holds shapes that are read as data, for a host of several projects whose shapes share an IRI and differ.
A query keeps the catalog it was made in, and the JSON never has it.

```java
static List<Row> names(String shapes) {
    ShapeCatalog branch = ShapeCatalog.fromJson("project-1#main", shapes);
    return branch.shape("https://acme.example/shape/Person").select("name").exec();
}
```

`ShapeCatalog.withShapeCatalog(branch, () -> …)` makes `DynamicShape.of` look in the catalog too. That holds for the
code inside and its thread only: what you start on another thread does not see it, so pass the catalog along. Generated
models always mean their own shape, the built-in shapes always come from the library, and a shape that the catalog
should have and does not is an error.

## Shapes and ontologies as data

`ShapeRegistry` knows every shape on the class path.

```java
ShapeRegistry shapes = ShapeRegistry.global();
shapes.all().forEach(shape -> System.out.println(shape.id() + " " + shape.labels()));
shapes.shapesForClass(Schema.Person);
shapes.subShapes(Person_.SHAPE);
```

`ShapeTurtle` writes shapes as SHACL; the same shapes always give the same text.

```java
String turtle = new ShapeTurtle().prefix("schema", Schema.NAMESPACE).write(Person_.SHAPE, Employee_.SHAPE);
```

**`ShapeGraphSync` tells your datasets which shapes there are**, also through a data server. Each package has a graph of its
own, which is replaced as a whole when one of its shapes changed. Run it when the application starts; a second run writes
nothing.

```java
ShapeGraphSync sync = new ShapeGraphSync();
sync.runRouted().orThrow();                               // each package where LinkedStorage keeps its shapes
sync.packages("@acme/crm").run(dataset);                  // one package in one dataset
sync.routes().packages().forEach((name, datasets) -> System.out.println(name + " goes to " + datasets));
```

- **Have every shape of a package on the class path.** One that is not loaded is gone from the graph after the sync, also
  when another application uses it.
- `runRouted()` goes on after a dataset that fails; `orThrow()` throws at the end, and `failed()` names each. A package
  whose shapes moved to another dataset is dropped from the default one, unless you say `keepMoved()`.
- `appGraph("https://acme.example/graph/shapes")` also writes the rules that a part has one owner. They depend on all
  shapes together, so they go into a graph of the application.
- `dropUnregistered()` drops the graphs of packages that are not registered here. **This deletes data**: it is for the one
  application that writes to the dataset.
- The variable `LINKED_SHAPE_GRAPH` says which graphs: `package` for one each, `default` for the default graph, or the IRI
  of one graph for all. In code: `GraphTargets.set(…)`.

**`OntologyGraphSync` does the same for the Turtle files of your ontologies** (`@LinkedOntology(data = "shop.ttl")`), so that
your datasets know which class is a subclass of which: a query on `Pet` then finds every `Dog`.

```java
OntologyGraphSync ontologies = new OntologyGraphSync();
ontologies.runRouted().orThrow();                         // each ontology where shapes use its terms
OntologyGraphSync.Result done = ontologies.packages("@acme/crm").run(dataset);
System.out.println(done.written() + " written, " + done.unchanged() + " unchanged, " + done.unreadable() + " unreadable");
```

- **It needs one more dependency**, `cm.linked:linked-turtle`, which reads Turtle with
  [Eclipse RDF4J](https://rdf4j.org) and brings its libraries. SLF4J is one of them, and says so on the console when your
  application has no logger for it. On the module path, start Java with
  `--add-modules cm.linked.turtle,org.apache.commons.io`: RDF4J does not name what it needs there. With a library for RDF
  of your own, implement `TurtleReader` and give it to `readBy(…)`.
- A file that is missing or is no Turtle is no reason to stop: the log names it, what is stored of its package stays, and the
  package is in `unreadable()`.
- **Before its first write the sync tries the dataset**: it writes a class and an instance in two graphs of their own, asks
  for them, and removes them. The log warns when the dataset does not find instances through these graphs. This is done once
  for each dataset in the life of the program; `withoutTrial()` leaves it out.
- `forced()`, `dropUnregistered()`, `keepMoved()` and `routes()` are as above. The variable is `LINKED_ONTOLOGY_GRAPH`:
  `package`, or the IRI of one graph for all. `default` is refused, as no query replaces only the terms of an ontology in the
  default graph.
- The library writes its own ontology, `@_linked/core`, too. Two applications with different versions of the library on one
  dataset each write their own at every start.

**One by one.** `ShapeSync` stores the shapes in the default graph of a dataset that your application owns. It gives a task
for each shape that changed. **It cannot write through a data server**, which lets no client replace a stored shape.
`ShapeGraphSync` does the same in a dataset without graph queries.

```java
ShapeSync one = ShapeSync.to(dataset);
one.all().forEach(task -> System.out.println(task.shape()));     // only reads
one.all().forEach(Runnable::run);
one.one(Person_.SHAPE).run();
```

Stored shapes that are not registered stay. `orphans(ShapeSync.OrphanScope.OWNED_NAMESPACES)` deletes those in the
namespaces of your packages, and `ALL` every one. **Both delete data**: use the first when every shape of your packages is
on the class path, the second only for the one application that writes to the dataset.

## Work on the library

```bash
./mvnw verify            # compile, test, check the format
./mvnw spotless:apply    # format
./mvnw -pl core,processor,turtle package javadoc:javadoc -DskipTests
```

| Module | Holds |
| --- | --- |
| `core` | shapes, the query model, the JSON encoder |
| `processor` | reads `@LinkedShape` and writes the models |
| `turtle` | reads Turtle, for the sync of ontologies; optional |
| `examples` | the bike shop; never published |
| `conformance` | the tests; never published |

The tests write every case of the [wire contract](../contract) as a query and compare the bytes. `contract.lock.json`
pins the contract. `LINKED_CONTRACT_DIR` points the tests at another copy. After a change to what the processor writes,
run the tests once with `LINKED_UPDATE_MODELS=1` to renew the models inside `core`.
