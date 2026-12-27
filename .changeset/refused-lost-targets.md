---
"@_linked/core": patch
---

A write whose JSON has a member core does not know is refused. A misspelled filter was dropped before, and the write went to every instance. `.for()` with a list is refused too, on a select, an update and an upsert: use `.forAll([a, b])` to read several nodes.
