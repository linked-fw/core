---
"@_linked/core": minor
---

`@literalProperty({multiLine: true})` says a text value may span several lines, so a form edits it in a text area. It is written to SHACL as `dash:singleLine false` (`multiLine: false` writes `dash:singleLine true`) and read back from it: the property shape holds it as `singleLine`, the metamodel declares `PropertyShape.singleLine`, and the term is `dash.singleLine` from `@_linked/core/ontologies/dash`.
