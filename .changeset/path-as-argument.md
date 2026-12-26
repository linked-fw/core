---
"@_linked/core": patch
---

A path given directly to `Expr.concat`, `Expr.firstDefined`, `Expr.ifThen` or `Expr.not`, or to `.and`/`.or` after a quantifier, reads the query's own node again. Since 5.1.0 it read every node that has the property, so a select could answer, and an update write, values of other nodes: check what `Person.update((p) => ({name: Expr.concat(p.name, p.hobby)}))` wrote with 5.1.0 to 5.3.0.
