---
'@_linked/core': major
---

A property decorator's `languageIn` and `uniqueLang` are now kept on the property shape and written: `shapesToTurtle` and shape sync state `sh:languageIn` (an `rdf:List` of the language tags) and `sh:uniqueLang`.

- Breaking: `PropertyShape.languageIn` is a list property, like `in`: a select reads it as its tags in order (`string[]`) instead of a `List`.
