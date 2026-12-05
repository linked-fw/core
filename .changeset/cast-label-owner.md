---
"@_linked/core": patch
---

A cast in a DSL-JSON path (`as(<Shape>)`) is labelled by the node shape its property shape belongs to. Before, the label was cut from the property shape's IRI, which gave a wrong label for shapes read as data whose property shape IRIs are not `{shape}.{accessor}` (imported SHACL, older `/` IRIs).
