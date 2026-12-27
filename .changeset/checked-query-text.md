---
"@_linked/core": patch
---

Security: every value of a query is checked before it is written into SPARQL. Upgrade servers that take queries from clients.

- A sort direction is `ASC` or `DESC`. Anything else is refused, where a query is read, built and written.
- The SPARQL writer also checks operators, limits and offsets, language tags, property paths and the prefix map itself, so a query that did not come through a builder is held to the same rules.
