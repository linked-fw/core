---
'@_linked/core': minor
---

A property decorator takes `deactivated: true` (`sh:deactivated`): the property stays declared, with its accessor and its constraints, and the shape's Turtle and synced shapes state `sh:deactivated true`.

- `validate` checks none of a deactivated property's constraints (no `minCount`, `maxCount`, datatype, length, pattern, range or `sh:in` results for it), and its values are not reported as undeclared.
- A property's `defaultValue` is now written as `sh:defaultValue` by `shapesToTurtle` and shape sync.
