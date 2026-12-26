# linked-core for Python

Declare SHACL shapes as Python classes, query linked data with typed functions, and get typed results
back. It is `@_linked/core` for Python: a query becomes the same JSON as in TypeScript, and any data
server of `@_linked/server` answers it.

Python 3.11 or later, no dependencies. Not published yet; install it from a checkout:

```bash
pip install -e translations/python
```

Only [writing ontologies to a store](#ontologies-in-a-store) needs more, a parser of Turtle:
`pip install -e "translations/python[ontologies]"`.

A whole program, which needs only a data server to run its query:

```python
from linked import One, RemoteDataset, Shape, create_name_space, literal_property

ns = create_name_space("https://example.org/")


class Task(Shape, target_class=ns("Task")):
    title: One[str] = literal_property(path=ns("title"), required=True)


open_tasks = Task.select(lambda t: t.title).order_by(lambda t: t.title)
print(open_tasks)  # the JSON it is sent as


def main() -> None:
    for task in open_tasks.exec(RemoteDataset("http://localhost:4000", "t0ken")):
        print(task.title)
```

## An app

This is [`examples/office`](examples/office): people in one store, invoices in another. It runs from a
checkout, with two small servers of its own that print what they are sent:

```bash
python examples/demo.py
```

**Terms** are in a module for each ontology:

```python
# examples/office/ontologies/schema.py
NAMESPACE = "https://schema.org/"
ns = create_name_space(NAMESPACE)

Person = ns("Person")
```

**Shapes** are classes, and say what their data must be like:

```python
# examples/office/shapes.py
class Person(Shape, target_class=schema.Person):
    """Someone the office knows."""

    name: One[str] = literal_property(path=schema.name, required=True, max_length=80)
    email: One[str] = literal_property(path=schema.email, pattern=r"^[^@\s]+@[^@\s]+$")
    birth_date: One[date] = literal_property(path=schema.birthDate)
    homepage: One[Node] = object_property(path=schema.url, node_kind=shacl.IRI)
    nationality: One[Node] = object_property(path=schema.nationality, class_=schema.Country)
    knows: Many[Person] = object_property(path=schema.knows)


class InvoiceLine(Shape, target_class=billing.InvoiceLine, dependent=True):
    """What an invoice asks money for. It is deleted with its invoice."""

    description: One[str] = literal_property(path=billing.description, min_length=3, max_length=200)
    quantity: One[int] = literal_property(path=billing.quantity, min_inclusive=1, max_inclusive=999)
    price: One[Decimal] = literal_property(path=billing.price, required=True, min_exclusive=0)


class Invoice(Shape, target_class=billing.Invoice):
    """An invoice to one person."""

    number: One[str] = literal_property(path=billing.number, required=True, pattern=r"^INV-\d{4}$")
    status: One[Literal["draft", "sent", "paid"]] = literal_property(path=billing.status)
    customer: One[Person] = object_property(path=billing.customer, required=True)
    lines: Many[InvoiceLine] = object_property(path=billing.line, contains=True, min_count=1)
```

**Stores** come from `linked.datasets.json`; which shape is where is code:

```python
# examples/office/stores.py
def connect() -> None:
    stores = load_stores(CONFIG)
    LinkedStorage.set_default_dataset(stores["people"])
    LinkedStorage.set_dataset_for_shapes(stores["billing"], [Invoice, InvoiceLine])
```

**Queries** go to the store of their shape. The result is a list of `Person`:

```python
# examples/office/__main__.py
    people = (
        Person.select(lambda p: [p.name, p.birth_date, p.knows.name])
        .where(lambda p: p.knows.some(lambda k: k.name.equals("Semmy")))
        .order_by(lambda p: p.name)
        .exec()  # goes to the store of people
    )
    for person in people:
        # A `Person`: `birth_date` is a date or None, `knows` a list of `Person`.
        names = [friend.name for friend in person.knows]
        print(person.name, person.birth_date, names)
```

The examples below use these shapes:

```python
from datetime import date, datetime

from office.ontologies import schema
from office.shapes import Invoice, InvoiceLine, Person
```

## Terms and ontologies

The library has the terms it uses itself: `from linked.ontologies import rdf, rdfs, xsd, shacl, owl`.
Write the terms of your own ontologies as above. A term is a `Node`, and `schema.ns("Thing")` is a
term the module does not name.

A package can register its ontologies, with their data. That records them and loads nothing:

```python
# examples/office/__init__.py
__linked_package__ = Package("acme.office", base_uri="https://acme.example.org/")
__linked_package__.register_ontologies(
    [
        OntologyDeclaration(
            name="billing",
            namespace=billing.NAMESPACE,
            terms=billing,
            data=["ontologies/billing.ttl"],
            suggested_prefix="billing",
        )
    ],
    __file__,
)
```

`get_registered_ontologies()` lists them. Prefixes belong to the program: there are none until
the program loads one map. After that `"schema:name"` works wherever a text can be an IRI, and a name
with another prefix is an error. A prefix that a package suggests is not loaded by itself:

```python
from linked import Prefix, suggested_prefixes

suggested = {one.prefix: one.namespace for one in suggested_prefixes()}
Prefix.load({**suggested, "schema": schema.NAMESPACE})
Prefix.to_full("billing:Invoice")
```

## Shapes

An annotation says how many values a property has and of which type: `One`, `Many`, or `Ordered` for
one list whose order counts. The type gives the datatype (`int`, `Decimal`, `float`, `bool`, `date`,
`datetime`), the shape of the nodes (`Person`), or neither (`Node`, `Any`). `str` states no datatype,
as in core; `datatype=xsd.string` adds it.

`literal_property()`, `object_property()` and `linked_property()` (literals or nodes) give the path
and the constraints. Those are core's: `required`, `min_count`, `max_count`, `datatype`, `node_kind`,
`class_`, `in_`, `pattern` and `pattern_flags`, `language_in`, `unique_lang`, `min_length`, `max_length`, `min_inclusive` and the
like, `equals`, `disjoint`, `less_than`, `has_value`, `contains`, `default_value`, `sort_by`, `order`,
`group` and others. An editor lists them.

Attributes are `snake_case` and their labels in JSON `camelCase` (`birth_date` → `birthDate`);
`label=` picks another. Every shape has `id`, `label` and `type`. An underscore comes only after a
word that Python reserves, or that shapes use themselves (`select_`).

A path can be more than one step: `[schema.knows, schema.name]`, `paths.inverse(schema.knows)` or
`paths.one_or_more(schema.knows)`. A text such as `"^schema:knows"` works too. Its prefix must be loaded
when the shape is stored or written as Turtle, which have the full IRI.

A subclass has all properties. It may narrow them, or forbid one with `email = disallowed()`, which
takes no value any more:

```python
from linked import One, create_name_space, literal_property

staff = create_name_space("https://acme.example.org/ont/staff/")


class Colleague(Person, package="acme.office", target_class=staff("Colleague")):
    name: One[str] = literal_property(required=True, max_length=40)
    level: One[int] = literal_property(path=staff("level"), min_inclusive=1)
```

A property that is declared again keeps its counts, type and path, but not its `pattern`, lengths,
ranges and `in_`: repeat those. What no node could meet is an error: to forbid what a shape above
requires, to require what one forbids, or a `max_count` below the `min_count` of one. So is a type that
does not fit the one above: `Many[str]` over `One[str]`, or `One[int]` over a text.

`__linked_package__` in a module, or in the `__init__.py` of its package, says the package that the
IRIs of the shapes have. Without it that is the top-level Python package. A script started by its
file name (`python things.py`) has none, which is an error.

A `pattern` is a JavaScript regular expression, since every library reads the same shapes. The few
that Python cannot run, such as `\p{L}` and a lookbehind of varying length, are stored but not
checked, with a warning. A reference to a group inside a repeated group, as in `^(?:(a)|b)*\1$`, can
find another text than in JavaScript, so a value that core accepts may be refused.

## Query examples

In the order of the [examples of core](../../README.md#query-examples), so the two can be read side by
side. They use these shapes:

```python
from linked import Expr, Many, Node, One, Ordered, Shape, create_name_space
from linked import literal_property, object_property

club = create_name_space("https://club.example.org/ont/")
semmy = Node("https://club.example.org/semmy")
moa = Node("https://club.example.org/moa")


class Pet(Shape, package="club", target_class=club("Pet")):
    name: One[str] = literal_property(path=club("name"))


class Dog(Pet, package="club", target_class=club("Dog")):
    guard_level: One[int] = literal_property(path=club("guardLevel"), max_inclusive=5)


class Member(Shape, package="club", target_class=club("Member")):
    name: One[str] = literal_property(path=club("name"), required=True)
    hobby: One[str] = literal_property(path=club("hobby"))
    nick_names: Many[str] = literal_property(path=club("nickName"))
    birth_date: One[date] = literal_property(path=club("birthDate"))
    age: One[int] = literal_property(path=club("age"), min_inclusive=0)
    active: One[bool] = literal_property(path=club("active"))
    last_seen: One[datetime] = literal_property(path=club("lastSeen"))
    best_friend: One["Member"] = object_property(path=club("bestFriend"))
    knows: Many["Member"] = object_property(path=club("knows"))
    pets: Many[Pet] = object_property(path=club("pet"))
    todos: Ordered[str] = literal_property(path=club("todos"))


class Trainer(Member, package="club", target_class=club("Trainer")):
    pass
```

A query does nothing until `.exec()` or `await` runs it. A query never changes: each method gives a new
one.

### Basic selection

The parameter of the function is the node that is read, in `select`, `where`, `order_by` and everywhere
else.

```python
Member.select(lambda p: p.name)  # list[Member], each with an id and a name
Member.select(lambda p: p.knows)
Member.select(lambda p: [p.birth_date, p.name])
Member.select(lambda p: p.active)
Member.select(lambda p: p.todos)  # an ordered list keeps its order and its repeats
```

### One subject

```python
Member.select(lambda p: p.name).for_(semmy)  # a Member, or None when it is not there
Member.select(lambda p: p.name).for_all([semmy, moa])
Member.exists(semmy)


def friends_of(member: Member) -> Member | None:
    return Member.select(lambda p: p.knows.name).for_(member).exec()
```

A node that was read or created goes wherever its `Node` goes: in `for_()`, `exists()`, `delete()`,
`equals()` and as a value.

`for_all([])` is nobody: nothing is sent, and the result is `[]`. Only `for_all()` without a list is
every node. A write to every node, `Person.update(...).for_all()` or `Person.delete_all()`, takes no
list at all.

### Several paths, and paths of several steps

```python
Member.select(lambda p: [p.name, p.knows, p.best_friend.name])
Member.select(lambda p: p.knows.best_friend.name)
```

### Sub-queries

```python
Member.select(lambda p: p.knows.select(lambda k: [k.name, k.hobby]))
Member.select_all()
Member.select(lambda p: p.knows.select_all())
Member.select(lambda p: p.knows.select(lambda k: k.name).order_by(lambda k: k.name).limit(3)).for_(
    semmy
)
```

### Conditions

```python
Member.select().where(lambda p: p.name.equals("Semmy"))
Member.select().where(lambda p: p.name == "Semmy")  # the same
Member.select().where(lambda p: p.best_friend.equals(moa))
Member.select().where(lambda p: p.hobby.one_of(["Chess", "Go"]))
Member.select().where(lambda p: p.birth_date.lt(date(2000, 1, 1)))
```

A type checker finds a value of the wrong type in `equals()`, but not in `==`.

### And, or, not

```python
Member.select(
    lambda p: p.knows.where(lambda k: k.name.equals("Moa").and_(k.hobby.equals("Jogging")))
)
Member.select(lambda p: p.knows.where(lambda k: (k.name == "Jinx") | (k.hobby == "Jogging")))
Member.select().where(lambda p: ~(p.name == "Moa"))  # or .not_()
```

Python's own `and`, `or`, `not` and `1 < x < 5` cannot work, and raise an error that says so.

### Members of a relation

```python
Member.select().where(lambda p: p.knows.name.equals("Moa"))  # one of them is
Member.select().where(lambda p: p.knows.some(lambda k: k.name.equals("Moa")))
Member.select().where(lambda p: p.knows.every(lambda k: k.name.one_of(["Moa", "Jinx"])))
Member.select().where(lambda p: p.knows.none(lambda k: k.hobby.is_defined()))
```

Without a function, `some()` is that there is one, and `none()` that there is none, also after a filter:

```python
Member.select().where(lambda p: p.pets.none())
Member.select().where(lambda p: p.knows.where(lambda k: k.hobby.equals("Chess")).some())
Member.select().where(lambda p: p.knows.where(lambda k: k.age.gt(60)).pets.some())
```

A property that is a `bool` is a condition as it is: `p.active`, or `p.active & (p.name == "Moa")`. A
member without a value is not active.

### The nodes around

A function can use the parameters of the functions it is in. So a member is compared with the node it
belongs to:

```python
Member.select().where(lambda p: p.knows.some(lambda k: k.hobby.equals(p.hobby)))
Member.select().where(lambda p: p.knows.some(lambda k: k.best_friend.equals(p)))
Member.select(lambda p: p.knows.where(lambda k: k.age.gt(p.age)).name)
Member.select(lambda p: p.knows.select(lambda k: {"friend": k.name, "of": p.name}))
```

As a field only a single value of a node around can be read, such as `p.name`. A node that was kept from
another query, or from a function that has ended, is an error.

### Nodes that no relation reaches

`match()` is all nodes of a shape that a condition holds for. It is used in the function of another query,
and then does what a relation does:

```python
Member.select(
    lambda p: {
        "name": p.name,
        "trainers": Trainer.match(lambda t: t.hobby.equals(p.hobby)).select(lambda t: t.name),
        "of_age": Trainer.match(lambda t: t.age.equals(p.age)).size(),
    }
)
Member.select().where(lambda p: Trainer.match(lambda t: t.knows.equals(p)).none())
Member.select(lambda p: [p.name, Trainer.match()])  # without a function every trainer
```

### Paths that end at the same node

Paths with one name must end at a common node or value. `shared_as()` gives the name; `shared_with()`
takes that of another path:

```python
Member.select(lambda p: [p.name, p.knows.hobby.shared_as("hobby"), p.hobby.shared_as("hobby")])


def common_pets(p: type[Member]) -> list[object]:
    pet = p.pets.shared_as("pet")
    return [pet.select(lambda t: t.name), p.best_friend.pets.shared_with(pet)]


Member.select(common_pets)
```

It goes only to a store that lists `"sharedNodes"` in `supports`, which that of a data server does not
do yet. Such a query cannot be counted.

### Missing values in a condition

A comparison over several values holds when one of them fits, and its negation when none does:
`p.knows.name.equals("Moa").not_()` finds everybody who knows no Moa, also who knows nobody. That one is
called something else is `p.knows.some(lambda k: k.name.not_equals("Moa"))`.

A comparison with a value the node does not have is false, and its negation is true. So `~` keeps the
nodes without the value, `every` fails for a member without it, and an `|` holds when one of its sides
does, also for a node that lacks what the other side reads:

```python
# Everybody but the chess players called Moa, also a member without a hobby.
Member.select(lambda p: p.name).where(
    lambda p: p.name.equals("Moa").and_(p.hobby.equals("Chess")).not_()
)
```

`p.hobby.not_equals("Chess")` is a comparison too: it is false for a member without a hobby. A count is
never missing: it is 0. A computed value in a select (`p.hobby.strlen()`) stays `None` there.

`None` as an argument is an error when the query is made, so a value that is missing by accident never
matches everything. An empty text does: every text contains `""`.

### Several conditions

A second `where` adds to the first, also on updates and deletes. A second `order_by` or `select`
replaces.

```python
Member.select(lambda p: p.knows).where(lambda p: p.name.equals("Semmy"))
Member.select().where(lambda p: p.active.equals(True)).where(lambda p: p.age.gte(18))
```

### Counting

`count()` is how many nodes match, `size()` how many values a property has:

```python
Member.select().count()  # an int
Member.select().where(lambda p: p.name.equals("Semmy")).count()
Member.select(lambda p: p.knows.size())
```

`p.knows.where(...).size()` counts those members only. In a condition, a computed value or an order it is
an error, as core loses the filter there.

### Grouping

Select the keys and the aggregates by name, then group by the keys. Rows are dicts:

```python
Member.select(lambda p: {"hobby": p.hobby, "n": Expr.count()}).where(
    lambda p: p.name.is_defined()
).group_by("hobby")

(
    Member.select(lambda p: {"friend": p.best_friend, "last": p.birth_date.max()})
    .group_by("friend")
    .having("last", lambda last: last.gt(date(2000, 1, 1)))
    .order_by("last", "DESC")
    .limit(10)
)
```

Aggregates are `Expr.count()`, `count_distinct()`, `size()`, `min()` and `max()`.

### Types of a node

```python
Member.select(lambda p: [p.name, p.types()])
Member.select(lambda p: p.name).where(lambda p: p.types().equals(club("Trainer")))
```

Of a member that was read, `member["$type"]` has the types.

### Triples, without a shape

```python
from linked import TriplesBuilder
from linked.ontologies import rdf

TriplesBuilder.for_node(semmy).limit(100)
TriplesBuilder.to_node(semmy).from_("https://club.example.org/graph/draft")
TriplesBuilder.for_node(semmy).with_predicate(rdf.type)
```

A `RemoteDataset` refuses reads of triples before they are sent; a store of your own can have them.

### Fields with a name of your own

```python
Member.select(lambda p: {"is_moa": p.name.equals("Moa"), "friends": p.knows.size()})
```

### Computed values

```python
Member.select(lambda p: {"name": p.name, "length": p.name.strlen()})
Member.select(lambda p: {"months": p.age.times(12), "later": p.age.plus(10).times(2)})
Member.select(lambda p: {"shout": p.name.ucase(), "greeting": p.name.concat(" says hello")})
Member.select(lambda p: {"year": p.birth_date.year()})
```

| Type | Methods |
| --- | --- |
| Numbers | `plus`, `minus`, `times`, `divide`, `power`, `abs`, `round`, `ceil`, `floor`; `+ - * / **` |
| Texts | `concat`, `contains`, `starts_with`, `ends_with`, `matches`, `substr`, `before`, `after`, `replace`, `ucase`, `lcase`, `strlen`, `encode_for_uri`; `+` |
| Dates | `year`, `month`, `day`, `hours`, `minutes`, `seconds`, `timezone`, `tz` |
| Conditions | `and_`, `or_`, `not_`; `& \| ~` |
| Comparing | `equals`, `not_equals`, `lt`, `lte`, `gt`, `gte`, `one_of`, `not_one_of`; `== != < <= > >=` |
| No value | `is_defined`, `is_not_defined`, `default_to` |
| Kind of value | `str`, `iri`, `is_iri`, `is_literal`, `is_blank`, `is_numeric`, `lang`, `datatype` |
| Hashes | `md5`, `sha256`, `sha512` |
| Aggregates | `min`, `max`, `count_distinct`; `size` of several values |
| Nodes | `equals`, `one_of`, `is_defined`, `str`, `is_iri`, `is_blank`; `id` is the node itself |

### Computed values in a condition

```python
Member.select(lambda p: p.name).where(lambda p: p.name.strlen().gt(5))
Member.select(lambda p: p.name).where(lambda p: (p.age + 10 < 100) & (p.age > 18))
Member.select(lambda p: p.name).where(lambda p: p.best_friend.name.strlen().gt(3))
Member.update(hobby="Rest").where(lambda p: p.age.plus(10).gt(75))
```

### `Expr`

```python
Member.update(lambda p: {"last_seen": Expr.now()}).for_(semmy)
Member.select(lambda p: {"group": Expr.if_then(p.age.gt(17), "adult", "minor")})
Member.select(lambda p: {"shown": Expr.first_defined(p.hobby, p.best_friend.hobby, "nothing")})
```

### As another shape

```python
Member.select(lambda p: p.pets.as_(Dog).guard_level)
```

### Minus

```python
Member.select(lambda p: p.name).minus(Trainer)  # those that are no Trainer
Member.select(lambda p: p.name).minus(lambda p: p.hobby)  # without a hobby
Member.select(lambda p: p.name).minus(lambda p: [p.hobby, p.nick_names])  # without both
Member.select(lambda p: p.name).minus(lambda p: p.hobby.equals("Chess"))
Member.select(lambda p: p.name).minus(lambda p: p.id.is_blank())
```

### Order, pages, one

```python
Member.select(lambda p: p.name).order_by(lambda p: p.name)
Member.select(lambda p: p.name).order_by(lambda p: [p.hobby, p.name], "DESC")
Member.select(lambda p: p.name).order_by(lambda p: p.name).limit(20).offset(40)
Member.select(lambda p: p.name).order_by(lambda p: p.age, "DESC").one()  # a Member or None
Member.select(lambda p: p.name).from_("https://club.example.org/graph/draft")  # one graph
```

### Context

`get_query_context("user")` stands for a node that is known when the query runs. It is set for a block,
and belongs to the thread or task:

```python
from linked import get_query_context, use_query_context

friends = Member.select(lambda p: p.name).where(
    lambda p: p.best_friend.equals(get_query_context("user"))
)
with use_query_context(user=semmy):
    friends.to_json()  # .exec() here
```

`get_query_context("user", Member).name` is a property of that node, for a store that knows the contexts.
It is one property: `me.best_friend.name` is an error. Of several values it can be how many there are:
`p.knows.size().gt(me.knows.size())`.

### Preload, and fields to use again

```python
from linked import FieldSet

card = FieldSet.for_(Member, lambda p: [p.name, p.hobby])
Member.select(card.add(lambda p: p.age))
Member.select(lambda p: [p.hobby, p.best_friend.preload_for(card)])
```

`FieldSet.merge([card, other])` has every field of both once. Two that select from one relation become one
selection with the fields of both; when their pages differ, that is an error.

### Create

Values are checked against the shape when the query runs, before anything is sent. A
`ValidationError` lists every problem at once.

```python
Member.create(name="Alice", knows=[semmy, Member(name="Jinx")], todos=["call Moa"])
```

### Update

```python
from linked import UNSET, change

Member.update(name="Alicia").for_(semmy)
Member.update(hobby=None).for_(semmy)  # None or UNSET clears; what is left out stays
Member.update(lambda p: {"age": p.age.plus(1), "hobby": p.best_friend.name.ucase()}).for_(semmy)
Member.update(active=False).where(lambda p: p.hobby.equals("Rest"))
Member.update(active=True).for_all()
Member.update(knows=[moa]).for_(semmy)  # replaces all
Member.update(knows=change(add=[moa], remove=[club("jinx")])).for_(semmy)
Member.upsert(name="Semmy").for_(semmy)
```

An update is told once which nodes to write to: `for_()`, `for_all()` or `where()`.

An `upsert` takes values only. A function in it can be written as JSON, but a data server refuses to run
it, as core does: a node that is made has no values to compute from. Type checkers find it.

A computed value that has no result, such as `p.age.plus(1)` of a member without an age, keeps the value
that was there.

A `date` stays that day whatever the time zone of the computer. A `datetime` needs a time zone. Give several
values as a list: a `set` has no fixed order and is refused.

Numbers travel as doubles. One with more digits is refused rather than rounded, so round what you
compute with `Decimal`: `Decimal(1) / 3` has 28 digits, and `round(Decimal(1) / 3, 2)` can be sent.

### Delete

```python
Member.delete(semmy)
Member.delete([semmy, moa])
Member.delete_all()
Member.delete_where(lambda p: p.active.equals(False))
Shape.delete([semmy, moa])  # nodes of any shape
```

A `RemoteDataset` refuses the last one before it is sent: a data server deletes through a shape only.

### Named graphs

```python
from linked import DraftGraph, turtle

DraftGraph.create(id="https://club.example.org/graph/draft").with_content(
    turtle("<urn:a> <urn:b> 1 .")
)
```

### A shape that is known by its IRI

```python
from linked import shape_by_iri

shape_by_iri("https://linked.cm/shape/club/Member").select(["name", "knows.name"])
```

### The JSON

`to_json()` gives what is sent, the same as core for the same query:

```python
query = (
    Person.select(lambda p: [p.name, p.knows.name])
    .where(lambda p: p.name.equals("Semmy").and_(p.birth_date.lt(date(2000, 1, 1))))
    .order_by(lambda p: p.birth_date, "DESC")
    .limit(10)
)
query.to_json()
```

```json
{
  "v": "1.11",
  "shape": "https://acme.example.org/shape/acme-office/Person",
  "fields": ["name", "knows.name"],
  "limit": 10,
  "where": {"name": "Semmy", "birthDate": {"<": {"@date": "2000-01-01T00:00:00.000Z"}}},
  "sortBy": [{"birthDate": "DESC"}]
}
```

## Values of other datatypes

`TypedLiteral(text, datatype)` is a literal of any datatype. A property that is annotated with it states
the datatype, and is read as one:

```python
from linked import TypedLiteral

cards = create_name_space("https://club.example.org/ont/cards/")


class Card(Shape, package="club", target_class=cards("Card")):
    code: One[TypedLiteral] = literal_property(path=cards("code"), datatype=cards("Code"))


Card.create(code=TypedLiteral("A-1", cards("Code")))
Card.select(lambda c: c.code).where(lambda c: c.code.equals(TypedLiteral("A-1", cards("Code"))))
```

Ask for other values with care: `c.code.not_equals(...)`, `!=` and `not_one_of()` find nobody in a SPARQL
store, since comparing two different literals of a datatype it does not know is an error there. The negation
of `equals()` finds them, and also the cards without a code:

```python
Card.select(lambda c: c.code).where(
    lambda c: c.code.is_defined() & ~c.code.equals(TypedLiteral("A-1", cards("Code")))
)
```

**An extension** gives a datatype a class of its own, and queries the functions of a store. The class of
the values names two others: what a property is in a query with one value, and with several.

```python
from linked import QueryExtension, ValueType
from linked.expressions import Condition, LiteralExpr, LiteralSet, NumExpr

geo = create_name_space("https://club.example.org/ont/geo/")


class AreaExpr(LiteralExpr):
    def size_in_km2(self) -> NumExpr:
        return NumExpr(geometry.call("size", self))

    def overlaps(self, other: "Area | AreaExpr") -> Condition:
        return Condition(geometry.call("overlaps", self, other))


class AreaSet(LiteralSet[AreaExpr]):
    def union(self) -> AreaExpr:
        return AreaExpr(geometry.call("union", self))


class Area(ValueType[AreaExpr, AreaSet], datatype=geo("Area")):
    """`Area("0,0 4,3")`"""


geometry = QueryExtension(
    "geometry",
    functions={"size": geo("size"), "overlaps": geo("overlaps")},
    aggregates={"union": geo("union")},
    values=[Area],
)


class Field(Shape, package="club", target_class=club("Field")):
    name: One[str] = literal_property(path=club("name"), required=True)
    area: One[Area] = literal_property(path=club("area"), required=True)
    parts: Many[Area] = literal_property(path=club("part"), max_count=20)


Field.select(lambda f: {"name": f.name, "km2": f.area.size_in_km2()}).where(
    lambda f: f.area.overlaps(Area("0,0 4,3")).and_(f.parts.union().size_in_km2().gt(5))
)
Field.create(name="North", area=Area("0,0 4,3"))
```

`Field(...).area` is an `Area`, and a type checker knows `f.area.overlaps`. A query that calls a function
goes only to a store with `"geometry"` in its `supports`; the value alone goes to every store. A class can
refuse a text with `check(cls, text)`; one that a store has all the same is read as a `TypedLiteral`.

## Running a query

`query.exec()` runs it and gives its result. `await query` does the same without holding up the event
loop: the query runs in a thread, with the context variables of the code that made the call.
`query.exec_async(tx)` is the
same with a transaction or a dataset, and gives a coroutine, which `asyncio.create_task()` needs:

```python
import asyncio


async def pay_and_look(invoice: Invoice) -> list[Person]:
    people = asyncio.create_task(Person.select(lambda p: p.name).exec_async())
    async with LinkedStorage.transaction() as tx:
        await Invoice.update(status="paid").for_(invoice).exec_async(tx)
    return await people
```

A task that is cancelled, or runs out of time, stops waiting for the query, not the query: a write that
was sent is done. In a transaction it is undone: the transaction fails and is rolled back. So it is when
a query of it was not awaited at the end of the block.

| Query | Result |
| --- | --- |
| `Person.select(...)` | `list[Person]`; with a dict of fields a list of `Row`, which is a `dict` |
| `.for_(node)`, `.one()` | `Person` or `None` |
| `.count()`, `.exists()` | `int`, `bool` |
| `Person.create(...)`, `.update(...)`, `.upsert(...)` | the `Person` that was written |
| `Person.update(...).where(...)`, `.for_all()` | `None`: it is told of no node |
| `Person.delete(...)` | `DeleteResult(deleted, count, failed)` |

A result has the types of the shape: a `Decimal`, a `date`, a `Person` with what was read of it. One
value that is not there is `None`, several are `[]`. Reading a property that was not asked for is an
error, not `None`. Computed fields without a name are under their name in the answer: `person["knows"]`
for `p.knows.size()`. Named fields are under the name you gave, so one relation can be read twice:
`{"old": p.knows.where(...), "young": p.knows.where(...)}`. An answer that does not fit is an `AnswerError` that names the field.

A query that is made and never run does nothing. Used as if it was its result, it raises an error that
says so; one that is only written down is found by mypy with
`enable_error_code = ["unused-awaitable"]`.

What a write gives is an echo of what was asked, not a new read. An update of a node that is not there
gives the same answer as one that is, a computed value is `None`, and `count` of `delete_where()` and
`delete_all()` is 0 whatever they deleted. After a `change()` the relation itself is not known:
`member.knows` is an error, and `member["knows"]` is a `Changed` with what was `added` and `removed`. Only a
read says what is in the store.

A context without a node is an `UnresolvedContextError` for a write through a `RemoteDataset`. A read
waits for its node: `None`, or `[]` for a list, which also is what no match looks like.
`get_query_context("user").node` is `None` while there is no node.

`print(query)` shows the JSON, and `query.exec(dataset)` runs it in that dataset, whatever its shape.

## Stores

`LinkedStorage` knows which dataset has which shapes: the one that was set for the shape, else for the
nearest shape it extends, else the default. That is for the whole program, in every thread.

```python
from linked import LinkedStorage, RemoteDataset

people = RemoteDataset("http://localhost:4000", "t0ken")
billing = RemoteDataset("http://localhost:4001", timeout=10)
LinkedStorage.set_default_dataset(people)
LinkedStorage.set_dataset_for_shapes(billing, [Invoice, InvoiceLine])
```

Setting a dataset sends nothing. `LinkedStorage.init()` asks every server whether it is there, which a
program does when it starts.

A query goes to one store. The invoices here have a `customer`, whose name is in the other store:
`i.customer.name` is not found there, so read the person by itself.

**`RemoteDataset`** speaks to a data server of `@_linked/server`. Nothing is sent twice. A redirect is
not followed, as the token is for that server only. Failures are a `RemoteDatasetError` with `url`,
`status`, `code` and `detail`, or one of its kinds, `RemoteDatasetUnreachableError` and
`RemoteDatasetUnauthorizedError`. When its `outcome_unknown` is true a write was sent and the
server gave no answer of its own: nothing, an empty one, a 408, 502, 504 or 524 of a gateway, or
another 5xx with a page in place of the server's JSON. The write may have been carried out, and only
a read tells. A 501 is always a refusal: nothing ran. The token is in no message, nor is a header of
eight characters or more. `timeout` is for the server, and `max_answer_size` limits what is read.

`headers=` is a function that gives more headers for each request, such as the token of the signed-in
user. Keep that user in a `ContextVar`: the function sees the context variables of the code that runs the
query, also for `await query`. It does not see a `threading.local`, since an awaited query runs in a thread
of the library:

```python
from contextvars import ContextVar

user_token: ContextVar[str] = ContextVar("user_token")


def of_the_user(url: str) -> dict[str, str]:
    return {"x-linked-user-token": user_token.get()}


tasks = RemoteDataset("http://localhost:4000", "t0ken", headers=of_the_user)
```

A data server does not know the contexts of this program, so a `RemoteDataset` sends the node each one
stands for at that moment, in that thread or task. A property of a context, `me.name`, cannot be sent:
read the value first.

A grouped query is sent too, and names what it needs. When the store behind the server cannot group,
the server refuses it, and the error has its reason. A server chooses the IRIs of new nodes itself: it
refuses `create(...).with_id(node)` (403). Deletes without a shape are refused before they are sent.

**`linked.datasets.json`** has what differs each time the program is deployed. It is core's file, so one
serves an app in several languages:

```json
{
  "datasets": {
    "people": {
      "store": "@_linked/server/shapes/quadstores/RemoteDataset",
      "config": {"url": "${PEOPLE_URL:-http://localhost:4000}", "token": "${PEOPLE_TOKEN}"}
    }
  }
}
```

`load_stores("linked.datasets.json")` gives the datasets by name. `${PEOPLE_TOKEN}` is read from the
environment and must be set; `${PEOPLE_URL:-...}` has a default. Keys that start with `_` are comments.
The name in `store` is only looked up. For a kind of store of your own say what makes it:
`load_stores(file, {"acme/Store": lambda config: AcmeStore(config["path"])})`.

**A store of your own** extends `Dataset`. It lists in `supports` what it can do beside plain reads and
writes; a query that needs something else is refused before it is sent:

```python
from typing import Any

from linked import Dataset, Query


class Printer(Dataset):
    supports = ("ask", "groupBy")

    def read_query(self, query: Query[Any]) -> Any:
        print(query.to_json())
        return []


Person.select(lambda p: p.name).exec(Printer())
```

## Transactions

```python
def pay(invoice: Node, customer: Node) -> None:
    with LinkedStorage.transaction() as tx:
        Invoice.update(status="paid").for_(invoice).exec(tx)
        Person.update(email="moa@example.org").for_(customer).exec(tx)
```

The queries that get `tx` belong to it. The end of the block commits, an error rolls back, and
`async with` works too. A query that fails, or that is refused because it is not valid, ends the
transaction and undoes it, also when your code catches the error. Only a query that waits for a
context without a value does not. When a server gives no answer of its own to the commit, nobody
knows whether it was carried out: that is a `DatasetError` with `outcome_unknown`, and `tx.state` is
`"unknown"`. Each store has a transaction of its own, begun by its first query: with several stores a
warning says that they are not one whole. A store without transactions runs the queries at once, with
a warning. What it wrote stays, so after an error the state is `"failed"`: only a part was kept.
`"rolled_back"` says that nothing was. When such a store gives no clear answer to a write, the state is
`"unknown"`, or `"failed"` when it had kept another one; then `tx.outcome_unknown` is true, and so it is
on the error that leaves the block, also on one of your own. A write that gets lost in a store with
transactions is rolled back, and nothing is unknown.

When the task is cancelled during the commit the state is `"unknown"` until the server has answered.

A query in the block that is not given `tx` runs outside the transaction, at once. A warning says so.
Another transaction inside the block has nothing to do with it either: what it commits stays when the outer
one is rolled back. That gives a warning too.

`LinkedStorage.begin()` gives a transaction to `commit()` or `rollback()` by hand.

## Shapes in a store

A store can hold the shapes themselves, as SHACL: those of each package in a named graph of their own.
Import every module with shapes first: only what is imported is declared.

```python
from linked import AppShapes, sync_shape_graphs_routed


def write_shapes() -> None:
    app = AppShapes("https://acme.example.org/graph/shapes", package="acme.office")
    done = sync_shape_graphs_routed(app_shapes=app)
    for dataset, result in done.targets:
        print(dataset, "wrote", result.written, "had", result.skipped)
```

Each store gets the packages of the shapes that `LinkedStorage` sends to it, and the store of
`NodeShape` gets all. A graph is replaced as a whole, and only when its shapes changed. `AppShapes`
names the graph for the shapes that say that an owned node (`contains`) has one owner. When a store
fails the others are still done, and a `RoutedSyncError` has the errors and, in `result`, what was
done. `sync_shape_graphs(dataset)` does it for one store.

**Other graphs.** `LINKED_SHAPE_GRAPH` can be `package`, `default`, or the IRI of one graph for all
packages. Nothing reads it by itself, so a program sets it when it starts, as every program that uses
the store must:

```python
from linked import graph_targets_from_env, set_graph_targets

set_graph_targets(graph_targets_from_env())
```

A sync warns about shapes that another target left in the store, and does not move them.

**`orphans=` deletes data.** `orphans="all"` removes the graphs of packages that this program has not
declared, and a package that was not imported counts as one of them.

**One by one, in the default graph.** `sync_shapes(store)` writes each shape by itself, `sync_shape()`
only one, and `plan_sync()` says what would be done. A data server of `@_linked/server` refuses these
writes, and the error says so: they are for a dataset that reaches the store itself. For the same
reason a data server cannot remove the shapes that such a sync once left in the default graph:
`sync_shape_graphs()` writes the graphs, then says which shape it could not delete there.

```python
from linked import SyncTask, plan_sync, sync_shapes


def look_first(store: Dataset) -> list[SyncTask]:
    return plan_sync(store, orphans="owned_namespaces")  # reads only; task.run() writes


def write_each(store: Dataset) -> list[str]:
    return sync_shapes(store)  # gives the IRIs of what it wrote
```

**As Turtle**, the same text every time for the same shapes:

```python
from linked import package_to_turtle, shapes_to_turtle

shapes_to_turtle([Person, Invoice], prefixes={"schema": schema.NAMESPACE})
package_to_turtle("acme.office")  # None for a package without shapes
```

**Which shapes there are:**

```python
import linked

list(linked.shapes())  # every shape class, those of the library first
linked.shapes_of("acme.office")  # and linked.packages()
linked.shapes_for_class(schema.Person)
linked.sub_shapes(Person)  # and super_shapes()
Person.__shape__.properties  # what a shape says, as data
linked.shape_hash(Person)  # changes when the shape does
```

## Ontologies in a store

A store that has the ontologies knows what is a subclass of what. A select of a shape then also finds
the nodes of the subclasses of its target class. A package says which files it has with
`register_ontologies()`, [as above](#terms-and-ontologies); the sync writes those of each package to a
named graph of their own:

```python
from linked import sync_ontologies_routed


def write_ontologies() -> None:
    done = sync_ontologies_routed()
    for dataset, result in done.targets:
        print(dataset, "wrote", result.written, "had", result.skipped)
```

Import the packages first: only what is imported is registered. The ontologies of a package go to the
stores of its shapes, to those of the shapes with a target class from its namespaces, and to the
default store. A graph is replaced as a whole, and only when a file changed. A package with a file that
is missing or that is no Turtle is skipped, with a warning. `sync_ontologies(dataset)` does it for one
store. Errors, `packages=`, `force=` and `orphans=` are as for shapes, and so is
`LINKED_ONTOLOGY_GRAPH`, except that `default` is refused: only a server can write ontologies there.

Before the first write to a store the sync tries whether it uses such graphs, with two small ones that
it deletes again. If not, there is a warning, and the ontologies are written all the same. A store that
has no queries of whole graphs is refused.

## Shape catalogs

There is one declared shape for an IRI. A server for several projects, or several versions of one, has
other properties under the same IRI. It makes a catalog of each, from the shapes as data (the JSON of
core's `toWire()`; what `to_data()` gives works too, which has the name in `name` and not in `label`). A
shape that extends one the catalog does not have gives a warning:

```python
from linked import ShapeCatalog

TASK = "https://example.org/shape/Task"
draft = ShapeCatalog.from_(
    [
        {
            "id": TASK,
            "label": "Task",
            "propertyShapes": [
                {
                    "label": "title",
                    "path": {"id": "https://example.org/title"},
                    "maxCount": 1,
                    "nodeKind": {"id": "http://www.w3.org/ns/shacl#Literal"},
                }
            ],
        }
    ],
    name="project-1#draft",
)
draft[TASK].select(["title"])
draft[TASK].select(lambda t: t.title).where(lambda t: t.title.contains("piano"))
draft[TASK].create(title="Tune the piano")
```

`draft[TASK]` is a shape class like any other. Its attributes are the labels of its properties, with a
`_` after a name that Python or shapes use. A query keeps to its catalog wherever it goes, and the JSON
has only IRIs. A catalog never changes. It has core's own shapes, and no other declared shape. Its query
goes to the dataset that was set for the IRI, or for the nearest shape it extends in the catalog:
`LinkedStorage.set_dataset_for_shapes(store, [TASK])`.

A shape can come from outside, and with it a `pattern`. One that is too long, too deep, or repeats a
repeat, such as `(a+)+`, gives a warning and is not checked. Others can still be slow, which Python cannot
stop: do not take shapes from just anyone.

For code that finds shapes by itself, `with shape_catalog(draft):` makes `shape_by_iri()`, `shapes()`
and the like look in the catalog, in that block of that thread or task only.

## What there is

[`FEATURES.md`](FEATURES.md) lists every feature with how it reads here. Not here: queries are
not read back from JSON.

## Types

The package is typed. In `lambda p: ...` an editor knows that `p` is a `Person`, that `p.knows.name` is
text and that `p.name.plus(1)` does not exist, and it knows which keywords `Person.create()` takes.
`mypy --strict` and pyright both work without a plugin.

## Development

```bash
pip install -e ".[ontologies]" pytest mypy pyright ruff
pytest && mypy && pyright && ruff check . && ruff format --check .
```

`tests/corpus/` has the cases of the wire contract in [`../contract`](../contract), or wherever
`LINKED_CONTRACT_DIR` points. A case of the contract that is not written there fails the tests, and
so does a contract that differs from the one in `contract.lock.json`. To move to a newer contract:
write what is new, then update the lock.
