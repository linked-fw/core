---
'@_linked/core': patch
---

A literal property's `pattern` flags are written as `sh:flags`: `shapesToTurtle` and shape sync stated `sh:pattern` without the flags that validation already applied.

```ts
@literalProperty({path: {id: 'https://example.org/ns#slug'}, pattern: /^[a-z]+$/i})
get slug(): string { return null; }
```

```turtle
sh:pattern "^[a-z]+$" ;
sh:flags "i" ;
```
