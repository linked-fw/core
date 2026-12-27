# The reference server

A data server for tests: core's SPARQL store, on the engine `oxigraph` in the same process, behind the protocol the store of `@_linked/server` speaks (SPEC section 28). It exists so that the libraries of all languages, and their example apps, can run against one and the same server. Use it for nothing else: it keeps its data in memory, knows one token, and has no users and no access rules.

It needs Node 22 or later, `@_linked/core` and `oxigraph`. In core's repository that is the repository itself, compiled:

```bash
npm ci && npm run compile
node translations/contract/server/server.mjs --port 0 --token secret --seed
```

Elsewhere, install `@_linked/core` and `oxigraph` where Node finds them from this folder.

| Option | Meaning |
| --- | --- |
| `--port <n>` | The port. `0`, the default, takes a free one |
| `--token <text>` | Every request must have `Authorization: Bearer <text>`. Without the option none is asked for |
| `--seed` | Start with the data of `../results-data.json`, which the cases of the layer `results` ask about |
| `--shapes <file>` | The shapes of an app, beside those of the contract: a JSON list of node shapes in the form described below |
| `--data <file>` | Start with this Turtle. A relation to the class above, `rdfs:subClassOf`, belongs in it |
| `--store memory` | Core's `InMemoryDataset` instead: it has transactions, and answers fewer queries. The default is `sparql` |
| `--until-stdin-closes` | Stop when the standard input ends, so that the server does not outlive the test run that started it |

The file of `--shapes` has the form core's `toWire` (`@_linked/core/shapes/nodeShapeWire`) gives, not the data of a shape sync (SPEC section 21) and not Turtle. That is the form of `../shapes.json`, but the name of the shape is under `label`; `name`, `package`, `ts`, `labels` and `builtIn` are only in that file. References are `{"id": "<full IRI>"}`, `pattern` is the source text, and a date is `{"@date": "<ISO text>"}`:

```json
[{
  "id": "https://app.example.org/shape/Book",
  "label": "Book",
  "targetClass": {"id": "https://app.example.org/Book"},
  "propertyShapes": [{
    "id": "https://app.example.org/shape/Book.title",
    "label": "title",
    "path": {"id": "https://app.example.org/title"},
    "nodeKind": {"id": "http://www.w3.org/ns/shacl#Literal"},
    "datatype": {"id": "http://www.w3.org/2001/XMLSchema#string"},
    "maxCount": 1
  }]
}]
```

The first line it prints is its address, `http://127.0.0.1:<port>`: that is the `url` of a store. It listens on this machine only, and refuses a request with an `Origin` header (403), so that no web page can use it. It knows the shapes of `../shapes.json`, as data, and loads the prefixes there. (The fixture `PathNode` is not among them: it has the IRI of a shape of core, which keeps its own.)

`POST /reset` (with the token) ends all transactions and brings back the data it started with. It is not part of the protocol; call it before each test that writes, or start a server for each.

From JavaScript, `createReferenceServer({token, seed, store, shapes, data})` (the shapes as a list, the data as text) and `listen(server, port)` do the same without a process. Core has one prefix map for a process, and creating a server loads that of `../shapes.json` into it: load your own again after that, or run the server as a process.

## What it answers

`ping`, `readQuery`, `createQuery`, `updateQuery`, `deleteQuery`, `graphQuery`, and with `--store memory` `beginTransaction`, `commit` and `rollback`. The cases of the layer `results`, all but the made up ones, get the same answer from it (`"reference": true`), but for the order of rows and values that nobody sorted, and of the keys.

It runs every query of the layer `dsl` but those core cannot turn into SPARQL. The largest group is `limit` in a sub-select of several subjects; others are a computed value in a create or upsert, and two computed fields without a name. Such a query is answered with 500 and core's message.

An instance of a class is found through the classes above it, as in the stores core expects: after each write a node gets the classes that `rdfs:subClassOf` puts above its own, in the graph that holds the node. They stay when the statement about the class goes. Shapes say nothing of classes here, so put `rdfs:subClassOf` in `--data`. The trial of an ontology sync (SPEC section 31) works too, with its updates of the shape `ClassAxioms`; since the hierarchy of every graph counts here, its first question is already answered yes.

The store has no name for its default graph: a query that reads it together with others is refused with 501. It has no transactions either (501, `transactions-unsupported`).

### With `--store memory`

`InMemoryDataset` answers a part of what can be asked, and refuses the rest with status 501 rather than answer a part of it: grouping, `min` and `max` with the code `unsupported-query-feature`, as the real server does for a store that lacks them, the others without a code. Refused are:

- fields of another node: paths of more than one step, sub-selects, `preloadFor`; and properties with a complex path;
- `.size()`, computed fields, and `min` and `max`;
- filters on a field, and casts in one;
- sorting;
- `groupBy`;
- conditions other than `=`, `!=`, `and`, `or` and `not` on the node's own properties: no comparison of size, no functions, no quantifiers, no contexts;
- `minus`;
- graphs other than the default graph, and whole-graph queries (501 with the code `unsupported-query-kind`);
- updates of all nodes or with a condition, computed values in a write, deletes with a condition;
- a delete of a shape with a property that owns its values (`contains`).

### With both

The server refuses what the real data server refuses: reads of triples and terms, a context reference (`@ctx`; it has no server contexts), and a delete with `keepIncoming` (400).

## Where it differs from the real server

- The real server checks access by the rules of its application, and the token of the signed-in user. This one ignores that token.
- The real server refuses a create or update that chooses the id of a new node (403). This one takes it, so that tests can make the data they ask for.
- The real server hides the message of an unexpected error (`internal server error`, 500). This one shows it. A commit after another write, which undoes neither, is such an error: 500 on both.
- A transaction belongs to the token here, to the user there (403 `transaction-not-yours`).
- An idle transaction ends after 30 seconds.
