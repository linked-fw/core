---
'@_linked/core': minor
---

A SPARQL store can declare how it reads graphs and types, for a quad store whose default graph is all graphs together, or that does not infer types inside `GRAPH` or in an update. All options are optional; without them the generated SPARQL is unchanged.

```ts
class MyStore extends SparqlDataset {
  constructor() {
    super({
      defaultGraphName: 'urn:store:default', // the default graph is written as GRAPH <…>, never as WITH
      typeChecks: 'hierarchy', // class checks follow stored rdfs:subClassOf triples
      unionGraph: 'default-dataset', // graphs.union is read without GRAPH
      derivedGraphs: ['urn:store:derived'], // never matched by an open GRAPH ?g, never written
      reservedGraphPrefixes: ['urn:store:'], // refused as graph targets, like urn:x-arq:
    });
  }
}
```

With `typeChecks: 'hierarchy'`, a node with several matching types is still one row, so counts and pages stay right. A read of the `type` property itself, or a triples read of `rdf:type`, returns the stored types. A plan you build yourself marks its class checks with `SparqlTriple.instanceOf: [classIri]`; an unmarked triple is matched as written. See "What a store may declare" in `documentation/sparql-algebra.md`.
