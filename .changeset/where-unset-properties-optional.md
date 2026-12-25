---
'@_linked/core': patch
---

An update-where or delete-where guarded by `isNotDefined()` now matches the nodes without that property. Every filter block (the where of an update or delete, and the filter of `.some()`, `.every()` and `.minus()`) reads a property `OPTIONAL` unless the filter rejects every row without it, as a select's where already did. Before, the property was a required triple, so `FILTER(!(BOUND(…)))` never held: `Shape.update(data).where((x) => x.p.isNotDefined())` changed nothing, `.some((f) => f.p.isNotDefined())` matched nothing and `.every((f) => f.p.isDefined())` held for every node.
