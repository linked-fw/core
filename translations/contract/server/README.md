# The reference server

A data server for tests: core's `InMemoryDataset` behind the protocol the store of `@_linked/server` speaks (SPEC section 28). It exists so that the libraries of all languages can run their stores against one and the same server. Use it for nothing else: it keeps its data in memory, knows one token, and has no users and no access rules.

It needs Node 22 or later and `@_linked/core`. In core's repository that is the repository itself, compiled:

```bash
npm ci && npm run compile
node translations/contract/server/server.mjs --port 0 --token secret --seed
```

Elsewhere, install `@_linked/core` where Node finds it from this folder.

| Option | Meaning |
| --- | --- |
| `--port <n>` | The port. `0`, the default, takes a free one |
| `--token <text>` | Every request must have `Authorization: Bearer <text>`. Without the option none is asked for |
| `--seed` | Start with the data of `../results-data.json`, which the cases of the layer `results` ask about |
| `--until-stdin-closes` | Stop when the standard input ends, so that the server does not outlive the test run that started it |

The first line it prints is its address, `http://127.0.0.1:<port>`: that is the `url` of a store. It listens on this machine only. It knows the shapes of `../shapes.json`, as data, and loads the prefixes there. (The fixture `PathNode` is not among them: it has the IRI of a shape of core, which keeps its own.)

`POST /reset` (with the token) ends all transactions and brings back the data it started with. It is not part of the protocol; call it before each test that writes, or start a server for each.

From JavaScript, `createReferenceServer({token, seed})` and `listen(server, port)` do the same without a process.

## What it answers

`ping`, `beginTransaction`, `commit`, `rollback`, `readQuery`, `createQuery`, `updateQuery` and `deleteQuery`. The cases of the layer `results` with `"reference": true` get the same answer from it as from a SPARQL store, but for the order of rows and values that nobody sorted, and of the keys.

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

It refuses what the real data server refuses: reads of triples and terms, a context reference (`@ctx`), and a delete with `keepIncoming` (400).

## Where it differs from the real server

- The real server checks access by the rules of its application, and the token of the signed-in user. This one ignores that token.
- The real server refuses a create or update that chooses the id of a new node (403). This one takes it, so that tests can make the data they ask for.
- The real server hides the message of an unexpected error (`internal server error`, 500). This one shows it. A commit after another write, which undoes neither, is such an error: 500 on both.
- A transaction belongs to the token here, to the user there (403 `transaction-not-yours`).
- An idle transaction ends after 30 seconds.
