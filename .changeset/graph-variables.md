---
'@_linked/core': minor
---

Two options for a SPARQL store that does not infer types, such as a stock Apache Jena Fuseki. `graphVariables: 'named-graphs'` says that `GRAPH ?g` never binds the default graph, though it can be read and written by its name: a query over several graphs then reads the default graph too. `hierarchyGraphs` names the graphs that hold the `rdfs:subClassOf` triples, for a store where a pattern outside `GRAPH` does not read them all. They count as one hierarchy: a chain of subclasses may begin in one of them and go on in another, for every class check (selects, updates, deletes and what they own, and the graphs a shapeless delete leaves alone). They need not name every class: instances of a class without subclasses are found too.

```ts
super({
  defaultGraphName: 'urn:x-arq:DefaultGraph',
  graphVariables: 'named-graphs',
  typeChecks: 'hierarchy',
  hierarchyGraphs: ['urn:x-arq:DefaultGraph', 'urn:x-arq:UnionGraph'],
});
```
